/**
 * T3 — Focus Tomato 纯逻辑核心 (src/timer.js) 独立自动化测试。
 *
 * 预期行为全部从 docs/SPEC.md 与 T2 卡面的模块接口契约推导，不照抄实现。
 * 仅使用 Node 内置能力：node:test + node:assert/strict，零第三方依赖。
 * 测试的是「可观察的状态迁移与纯函数输出」，而非实现细节。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  MODES,
  LONG_BREAK_EVERY,
  createTimerState,
  formatTime,
  nextModeAfterCompletion,
  timerReducer,
} from '../src/timer.js'

// 每次构造一个全新初始状态，避免跨用例共享可变对象。
const fresh = () => createTimerState()

// ── 三种模式与常量 ──────────────────────────────────────────────

test('三种模式的固定时长与长休间隔常量符合规格', () => {
  assert.equal(LONG_BREAK_EVERY, 4)
  assert.equal(MODES.focus.seconds, 1500)
  assert.equal(MODES.short.seconds, 300)
  assert.equal(MODES.long.seconds, 900)
  for (const key of ['focus', 'short', 'long']) {
    assert.equal(typeof MODES[key].label, 'string')
    assert.ok(MODES[key].label.length > 0)
  }
})

test('MODES 及其各模式对象被冻结，时长不可编辑', () => {
  assert.ok(Object.isFrozen(MODES))
  assert.ok(Object.isFrozen(MODES.focus))
  assert.ok(Object.isFrozen(MODES.short))
  assert.ok(Object.isFrozen(MODES.long))
})

// ── formatTime ─────────────────────────────────────────────────

test('formatTime 输出正常 MM:SS 格式', () => {
  assert.equal(formatTime(1500), '25:00')
  assert.equal(formatTime(300), '05:00')
  assert.equal(formatTime(900), '15:00')
  assert.equal(formatTime(65), '01:05')
  assert.equal(formatTime(0), '00:00')
})

test('formatTime 秒/分不足两位时补前导零，且进位正确', () => {
  assert.equal(formatTime(59), '00:59')
  assert.equal(formatTime(60), '01:00')
  assert.equal(formatTime(61), '01:01')
  assert.equal(formatTime(599), '09:59')
  assert.equal(formatTime(3599), '59:59')
})

test('formatTime 对负数与非有限值返回 00:00', () => {
  assert.equal(formatTime(-5), '00:00')
  assert.equal(formatTime(-1), '00:00')
  assert.equal(formatTime(Number.NaN), '00:00')
  assert.equal(formatTime(Number.POSITIVE_INFINITY), '00:00')
  assert.equal(formatTime(Number.NEGATIVE_INFINITY), '00:00')
})

test('formatTime 对小数向下取整', () => {
  assert.equal(formatTime(65.9), '01:05')
  assert.equal(formatTime(1499.9), '24:59')
  assert.equal(formatTime(0.9), '00:00')
  assert.equal(formatTime(59.99), '00:59')
})

// ── 初始状态 ───────────────────────────────────────────────────

test('createTimerState 默认返回专注初始状态', () => {
  assert.deepEqual(fresh(), {
    mode: 'focus',
    remaining: 1500,
    running: false,
    completedFocus: 0,
    lastCompleted: null,
  })
})

test('createTimerState 可构造短休息 / 长休息初始状态', () => {
  assert.deepEqual(createTimerState('short'), {
    mode: 'short',
    remaining: 300,
    running: false,
    completedFocus: 0,
    lastCompleted: null,
  })
  assert.deepEqual(createTimerState('long'), {
    mode: 'long',
    remaining: 900,
    running: false,
    completedFocus: 0,
    lastCompleted: null,
  })
})

// ── START / PAUSE / TOGGLE ─────────────────────────────────────

test('START 从初始/暂停进入运行，PAUSE 冻结剩余时间', () => {
  const started = timerReducer(fresh(), { type: 'START' })
  assert.equal(started.running, true)
  assert.equal(started.remaining, 1500)

  const paused = timerReducer(started, { type: 'PAUSE' })
  assert.equal(paused.running, false)
  assert.equal(paused.remaining, 1500)

  const resumed = timerReducer(paused, { type: 'START' })
  assert.equal(resumed.running, true)
})

test('START 在已运行时、PAUSE 在未运行时均保持原状态', () => {
  const started = timerReducer(fresh(), { type: 'START' })
  assert.equal(timerReducer(started, { type: 'START' }), started)

  const idle = fresh()
  assert.equal(timerReducer(idle, { type: 'PAUSE' }), idle)
})

test('TOGGLE 在运行与暂停之间二态切换', () => {
  const started = timerReducer(fresh(), { type: 'TOGGLE' })
  assert.equal(started.running, true)
  const paused = timerReducer(started, { type: 'TOGGLE' })
  assert.equal(paused.running, false)
  const again = timerReducer(paused, { type: 'TOGGLE' })
  assert.equal(again.running, true)
})

// ── RESET / SWITCH ─────────────────────────────────────────────

test('RESET 恢复整段时长、停下，且保留完成次数', () => {
  const state = { ...fresh(), remaining: 12, running: true, completedFocus: 2, lastCompleted: 'focus' }
  const reset = timerReducer(state, { type: 'RESET' })
  assert.deepEqual(reset, {
    mode: 'focus',
    remaining: 1500,
    running: false,
    completedFocus: 2,
    lastCompleted: null,
  })
})

test('SWITCH 切换模式、停表、载入整段时长且保留计数', () => {
  const state = { ...fresh(), remaining: 100, running: true, completedFocus: 3, lastCompleted: 'focus' }
  const switched = timerReducer(state, { type: 'SWITCH', mode: 'short' })
  assert.deepEqual(switched, {
    mode: 'short',
    remaining: 300,
    running: false,
    completedFocus: 3,
    lastCompleted: null,
  })
})

test('SWITCH 到非法模式不改变状态', () => {
  const state = { ...fresh(), remaining: 100, running: true }
  assert.deepEqual(timerReducer(state, { type: 'SWITCH', mode: 'nope' }), state)
})

test('未知 action 或缺 mode 的 SWITCH 不改变状态', () => {
  const state = { ...fresh(), remaining: 100, running: true }
  assert.deepEqual(timerReducer(state, { type: 'NOT_AN_ACTION' }), state)
  assert.deepEqual(timerReducer(state, { type: 'SWITCH' }), state)
})

// ── TICK ───────────────────────────────────────────────────────

test('TICK 默认每秒减 1，仅在运行时生效', () => {
  const started = timerReducer(fresh(), { type: 'START' })
  const ticked = timerReducer(started, { type: 'TICK' })
  assert.equal(ticked.remaining, 1499)
  assert.equal(ticked.running, true)

  const paused = timerReducer(ticked, { type: 'PAUSE' })
  assert.equal(timerReducer(paused, { type: 'TICK', seconds: 5 }).remaining, 1499)
  assert.equal(timerReducer(fresh(), { type: 'TICK', seconds: 5 }).remaining, 1500)
})

test('TICK 的负秒或零秒不会让剩余时间回退或归零', () => {
  const started = timerReducer(fresh(), { type: 'START' })
  const neg = timerReducer(started, { type: 'TICK', seconds: -10 })
  assert.equal(neg.remaining, 1500)
  const zero = timerReducer(started, { type: 'TICK', seconds: 0 })
  assert.equal(zero.remaining, 1500)
})

// ── 完成与切换 ─────────────────────────────────────────────────

test('专注完成后：计数 +1、进入短休息、不自动开始、记录 lastCompleted', () => {
  const state = { ...fresh(), remaining: 1, running: true }
  const done = timerReducer(state, { type: 'TICK', seconds: 1 })
  assert.equal(done.mode, 'short')
  assert.equal(done.remaining, 300)
  assert.equal(done.running, false)
  assert.equal(done.completedFocus, 1)
  assert.equal(done.lastCompleted, 'focus')
})

test('休息完成后回到专注、计数不变、不自动开始', () => {
  const shortState = { ...createTimerState('short'), remaining: 1, running: true, completedFocus: 2 }
  const afterShort = timerReducer(shortState, { type: 'TICK', seconds: 1 })
  assert.equal(afterShort.mode, 'focus')
  assert.equal(afterShort.remaining, 1500)
  assert.equal(afterShort.running, false)
  assert.equal(afterShort.completedFocus, 2)
  assert.equal(afterShort.lastCompleted, 'short')

  const longState = { ...createTimerState('long'), remaining: 1, running: true, completedFocus: 4 }
  const afterLong = timerReducer(longState, { type: 'TICK', seconds: 1 })
  assert.equal(afterLong.mode, 'focus')
  assert.equal(afterLong.completedFocus, 4)
  assert.equal(afterLong.lastCompleted, 'long')
})

test('完成后的新段不自动开始，再 TICK 也不运行', () => {
  const state = { ...fresh(), remaining: 1, running: true }
  const done = timerReducer(state, { type: 'TICK', seconds: 1 })
  assert.equal(done.running, false)
  const idle = timerReducer(done, { type: 'TICK', seconds: 60 })
  assert.deepEqual(idle, done)
})

test('超大 TICK 只完成当前一段一次，不把溢出时间带入下一段', () => {
  const state = { ...fresh(), running: true }
  const done = timerReducer(state, { type: 'TICK', seconds: 99999 })
  assert.equal(done.mode, 'short')
  assert.equal(done.remaining, 300)
  assert.equal(done.completedFocus, 1)
  assert.equal(done.running, false)
  assert.equal(done.lastCompleted, 'focus')
})

test('连续专注按 1-3 短休、第 4 长休、第 5 回短休、第 8 再长休，休息后回专注', () => {
  const expected = { 1: 'short', 2: 'short', 3: 'short', 4: 'long', 5: 'short', 6: 'short', 7: 'short', 8: 'long' }
  let state = fresh()
  for (let n = 1; n <= 8; n++) {
    assert.equal(state.mode, 'focus')
    state = timerReducer(state, { type: 'START' })
    state = timerReducer(state, { type: 'TICK', seconds: state.remaining })
    assert.equal(state.completedFocus, n)
    assert.equal(state.mode, expected[n])
    assert.equal(state.remaining, MODES[state.mode].seconds)
    assert.equal(state.running, false)
    assert.equal(state.lastCompleted, 'focus')
    if (n < 8) {
      state = timerReducer(state, { type: 'START' })
      state = timerReducer(state, { type: 'TICK', seconds: state.remaining })
      assert.equal(state.mode, 'focus')
      assert.equal(state.completedFocus, n)
      assert.equal(state.running, false)
    }
  }
})

// ── nextModeAfterCompletion / lastCompleted ────────────────────

test('nextModeAfterCompletion 边界：1/3/5 短休、4/8 长休、休息回专注', () => {
  assert.equal(nextModeAfterCompletion('focus', 1), 'short')
  assert.equal(nextModeAfterCompletion('focus', 3), 'short')
  assert.equal(nextModeAfterCompletion('focus', 4), 'long')
  assert.equal(nextModeAfterCompletion('focus', 8), 'long')
  assert.equal(nextModeAfterCompletion('focus', 5), 'short')
  assert.equal(nextModeAfterCompletion('short', 4), 'focus')
  assert.equal(nextModeAfterCompletion('long', 4), 'focus')
})

test('lastCompleted 初始为 null，RESET/SWITCH 清空，完成时记录刚完成的段', () => {
  assert.equal(fresh().lastCompleted, null)

  const done = timerReducer({ ...fresh(), remaining: 1, running: true }, { type: 'TICK', seconds: 1 })
  assert.equal(done.lastCompleted, 'focus')

  assert.equal(timerReducer(done, { type: 'RESET' }).lastCompleted, null)
  assert.equal(timerReducer(done, { type: 'SWITCH', mode: 'long' }).lastCompleted, null)
})

// ── 输入不可变 ─────────────────────────────────────────────────

test('reducer 不修改输入状态，冻结输入也不抛错', () => {
  const initial = fresh()
  const snapshot = structuredClone(initial)
  Object.freeze(initial)

  const started = timerReducer(initial, { type: 'START' })
  assert.deepEqual(initial, snapshot)
  assert.notEqual(started, initial)
  assert.equal(started.running, true)

  const ticked = timerReducer(started, { type: 'TICK', seconds: 1 })
  assert.equal(started.remaining, 1500)
  assert.equal(ticked.remaining, 1499)

  const switched = timerReducer(ticked, { type: 'SWITCH', mode: 'long' })
  assert.equal(ticked.mode, 'focus')
  assert.equal(switched.mode, 'long')
})
