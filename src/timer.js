/**
 * Focus Tomato — 纯逻辑计时核心。
 *
 * 本模块不接触 DOM、不碰 localStorage、不产生副作用；
 * 每个 reducer 动作都返回一个全新的状态对象（不可变），
 * 便于独立测试与复用。
 */

export const LONG_BREAK_EVERY = 4

export const MODES = Object.freeze({
  focus: Object.freeze({ seconds: 1500, label: '专注' }),
  short: Object.freeze({ seconds: 300, label: '短休息' }),
  long: Object.freeze({ seconds: 900, label: '长休息' }),
})

export function createTimerState(mode = 'focus') {
  const key = MODES[mode] ? mode : 'focus'
  return {
    mode: key,
    remaining: MODES[key].seconds,
    running: false,
    completedFocus: 0,
    lastCompleted: null,
  }
}

export function formatTime(totalSeconds) {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '00:00'
  const total = Math.floor(totalSeconds)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function nextModeAfterCompletion(mode, completedFocus) {
  if (mode === 'focus') {
    return completedFocus % LONG_BREAK_EVERY === 0 ? 'long' : 'short'
  }
  if (mode === 'short' || mode === 'long') return 'focus'
  return mode
}

export function timerReducer(state, action) {
  const type = action && action.type
  switch (type) {
    case 'START':
      return state.running ? state : { ...state, running: true }
    case 'PAUSE':
      return state.running ? { ...state, running: false } : state
    case 'TOGGLE':
      return { ...state, running: !state.running }
    case 'RESET':
      return {
        ...state,
        running: false,
        remaining: MODES[state.mode].seconds,
        lastCompleted: null,
      }
    case 'SWITCH': {
      const mode = action.mode
      if (!MODES[mode]) return state
      return {
        ...state,
        mode,
        running: false,
        remaining: MODES[mode].seconds,
        lastCompleted: null,
      }
    }
    case 'TICK': {
      if (!state.running) return state
      const delta = Number.isFinite(action.seconds) ? Math.max(0, action.seconds) : 1
      const remaining = state.remaining - delta
      if (remaining > 0) return { ...state, remaining }

      // 剩余归零或越过：只完成当前这一段一次，随后落入新模式且不自动开始。
      const completedMode = state.mode
      let completedFocus = state.completedFocus
      let nextMode
      if (completedMode === 'focus') {
        completedFocus += 1
        nextMode = nextModeAfterCompletion('focus', completedFocus)
      } else {
        nextMode = 'focus'
      }
      return {
        mode: nextMode,
        remaining: MODES[nextMode].seconds,
        running: false,
        completedFocus,
        lastCompleted: completedMode,
      }
    }
    default:
      return state
  }
}
