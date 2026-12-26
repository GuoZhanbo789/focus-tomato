#!/usr/bin/env node
/**
 * Focus Tomato 的零依赖本机静态服务器。
 *
 * 用法：npm start   （默认 http://127.0.0.1:4173）
 *      PORT=8080 npm start
 *
 * 只监听回环地址，只读地提供本目录下的静态文件；没有后端接口与数据上传。
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)))
const HOST = process.env.HOST || '127.0.0.1'
const PORT = Number(process.env.PORT || 4173)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
}

/**
 * 把 URL pathname 映射到 ROOT 内的真实文件路径。
 * 目录、越界路径（../）、NUL 字节一律拒绝，返回 null。
 */
export function resolveRequestPath(pathname) {
  let decoded
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  if (decoded.includes('\0')) return null
  // 显式拒绝任何 .. 段：normalize 会把 /../x 静默折回根目录，虽然不越界，但属于可疑请求。
  if (decoded.split(/[\\/]+/).includes('..')) return null
  const relative = normalize(decoded).replace(/^([/\\])+/, '')
  const target = resolve(join(ROOT, relative))
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null
  return target
}

export function createStaticServer() {
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Method Not Allowed')
      return
    }

    let pathname
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Bad Request')
      return
    }

    let target = resolveRequestPath(pathname)
    if (target === null) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Forbidden')
      return
    }

    try {
      let info = await stat(target)
      if (info.isDirectory()) {
        if (!pathname.endsWith('/')) {
          res.writeHead(302, { Location: pathname + '/' })
          res.end()
          return
        }
        target = join(target, 'index.html')
        info = await stat(target)
      }
      if (!info.isFile()) throw new Error('not a file')

      const body = await readFile(target)
      res.writeHead(200, {
        'Content-Type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
        'Content-Length': body.byteLength,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      })
      res.end(req.method === 'HEAD' ? undefined : body)
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('Not Found')
    }
  })
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createStaticServer()
  server.listen(PORT, HOST, () => {
    console.log(`Focus Tomato 已启动：http://${HOST}:${PORT}`)
  })
  const stop = () => server.close(() => process.exit(0))
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}
