/** 主 Agent 维护：本机静态服务器的行为测试（不依赖第三方包）。 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createStaticServer, resolveRequestPath } from '../server.mjs'

async function withServer(fn) {
  const server = createStaticServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  try {
    await fn(`http://127.0.0.1:${port}`)
  } finally {
    server.close()
    await once(server, 'close')
  }
}

test('根路径返回应用入口 HTML', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/`)
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type'), /^text\/html/)
    const html = await res.text()
    assert.match(html, /data-testid="app"/)
  })
})

test('提供样式表与 ES 模块脚本', async () => {
  await withServer(async (base) => {
    const css = await fetch(`${base}/styles.css`)
    assert.equal(css.status, 200)
    assert.match(css.headers.get('content-type'), /^text\/css/)
    assert.ok((await css.text()).length > 100)

    const js = await fetch(`${base}/src/app.js`)
    assert.equal(js.status, 200)
    assert.match(js.headers.get('content-type'), /^text\/javascript/)
    assert.ok((await js.text()).length > 100)
  })
})

test('HEAD 不返回正文，未知路径 404，写方法 405', async () => {
  await withServer(async (base) => {
    const head = await fetch(`${base}/styles.css`, { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(await head.text(), '')

    const missing = await fetch(`${base}/no-such-file.js`)
    assert.equal(missing.status, 404)
    await missing.arrayBuffer()

    const post = await fetch(`${base}/`, { method: 'POST', body: 'x' })
    assert.equal(post.status, 405)
    await post.arrayBuffer()
  })
})

test('目录请求重定向到带斜杠的地址', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/src`, { redirect: 'manual' })
    assert.equal(res.status, 302)
    assert.equal(res.headers.get('location'), '/src/')
    await res.arrayBuffer()
  })
})

test('路径解析拒绝目录穿越与 NUL 字节', () => {
  assert.equal(resolveRequestPath('/%2e%2e/package.json'), null)
  assert.equal(resolveRequestPath('/../../etc/passwd'), null)
  assert.equal(resolveRequestPath('/a%00.js'), null)
  assert.equal(resolveRequestPath('/%E0%A4%A'), null)
  assert.match(resolveRequestPath('/src/timer.js') ?? '', /\/src\/timer\.js$/)
})
