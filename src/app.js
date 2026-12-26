/**
 * Focus Tomato — 界面与交互入口。
 * 用 src/timer.js 的纯 reducer 驱动状态，负责 DOM、键盘、计时与 localStorage 持久化。
 */
import {
  MODES,
  LONG_BREAK_EVERY,
  createTimerState,
  formatTime,
  timerReducer,
} from './timer.js'

const STORAGE_KEY = 'focus-tomato:v1'
const TICK_INTERVAL_MS = 250
const STATUS_DURATION_MS = 4000
const RING_RADIUS = 100
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

const $ = (selector, root = document) => root.querySelector(selector)

const els = {
  app: $('[data-testid="app"]'),
  time: $('[data-testid="timer-display"]'),
  modeLabel: $('[data-testid="mode-label"]'),
  startPause: $('[data-testid="start-pause"]'),
  startLabel: $('[data-testid="start-pause"] .btn-label'),
  reset: $('[data-testid="reset-button"]'),
  modes: {
    focus: $('[data-testid="mode-focus"]'),
    short: $('[data-testid="mode-short"]'),
    long: $('[data-testid="mode-long"]'),
  },
  completed: $('[data-testid="completed-count"]'),
  status: $('[data-testid="status-message"]'),
  empty: $('[data-testid="empty-state"]'),
  storageNotice: $('[data-testid="storage-notice"]'),
  ring: $('[data-testid="progress-ring"]'),
  ringBar: $('.ring-bar'),
  cycle: $('[data-testid="cycle"]'),
}

let state = createTimerState()
let endAt = null
let storageAvailable = true
let statusTimer = null

function render() {
  const mode = MODES[state.mode]
  const time = formatTime(state.remaining)

  els.time.textContent = time
  els.time.setAttribute('value', String(state.remaining))
  els.modeLabel.textContent = mode.label
  els.app.dataset.mode = state.mode

  for (const [key, btn] of Object.entries(els.modes)) {
    const active = key === state.mode
    btn.classList.toggle('is-active', active)
    btn.setAttribute('aria-pressed', String(active))
  }

  const running = state.running
  els.startPause.classList.toggle('is-running', running)
  els.startPause.setAttribute('aria-pressed', String(running))
  els.startPause.setAttribute('aria-label', running ? '暂停计时' : '开始计时')
  els.startLabel.textContent = running ? '暂停' : '开始'

  els.completed.textContent = String(state.completedFocus)
  els.empty.hidden = state.completedFocus !== 0
  els.storageNotice.hidden = storageAvailable

  const total = mode.seconds
  const elapsed = Math.min(total, Math.max(0, total - state.remaining))
  const progress = total > 0 ? elapsed / total : 0
  els.ringBar.style.strokeDasharray = String(RING_CIRCUMFERENCE)
  els.ringBar.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress))
  els.ring.setAttribute('aria-valuemin', '0')
  els.ring.setAttribute('aria-valuemax', String(total))
  els.ring.setAttribute('aria-valuenow', String(state.remaining))
  els.ring.setAttribute('aria-label', `${mode.label}剩余时间`)

  renderCycle()
  document.title = `${time} · ${mode.label} · 专注番茄钟`
}

function renderCycle() {
  const position = state.completedFocus % LONG_BREAK_EVERY
  els.cycle.querySelectorAll('.cycle-dot').forEach((dot, index) => {
    dot.classList.toggle('is-active', index === position)
  })
  els.cycle.setAttribute('aria-label', `当前处于第 ${position + 1} 个专注`)
}

function persist() {
  if (!storageAvailable) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      mode: state.mode,
      remaining: state.remaining,
      running: state.running,
      completedFocus: state.completedFocus,
      lastCompleted: state.lastCompleted,
      endAt,
    }))
  } catch {
    storageAvailable = false
  }
}

function announceCompletion(completedMode) {
  const message = completedMode === 'focus'
    ? `专注完成，进入${MODES[state.mode].label}，${Math.round(MODES[state.mode].seconds / 60)} 分钟`
    : '休息结束，开始专注'
  showStatus(message)
}

function showStatus(text) {
  els.status.textContent = text
  els.status.classList.add('is-visible')
  clearTimeout(statusTimer)
  statusTimer = setTimeout(() => {
    els.status.classList.remove('is-visible')
  }, STATUS_DURATION_MS)
}

function clearStatus() {
  clearTimeout(statusTimer)
  els.status.classList.remove('is-visible')
  els.status.textContent = ''
}

function startPause() {
  clearStatus()
  if (state.running) {
    state = timerReducer(state, { type: 'PAUSE' })
    endAt = null
  } else {
    state = timerReducer(state, { type: 'START' })
    endAt = Date.now() + state.remaining * 1000
  }
  persist()
  render()
}

function reset() {
  clearStatus()
  state = timerReducer(state, { type: 'RESET' })
  endAt = null
  persist()
  render()
}

function switchMode(mode) {
  if (!MODES[mode]) return
  clearStatus()
  state = timerReducer(state, { type: 'SWITCH', mode })
  endAt = null
  persist()
  render()
}

function sync() {
  if (!state.running || endAt == null) return
  const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000))
  const delta = state.remaining - remaining
  if (delta < 1) return
  const before = state
  state = timerReducer(state, { type: 'TICK', seconds: delta })
  if (!state.running) endAt = null
  if (state.lastCompleted && state.lastCompleted !== before.lastCompleted) {
    announceCompletion(state.lastCompleted)
  }
  persist()
  render()
}

function restore() {
  let data = null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw != null) data = JSON.parse(raw)
  } catch {
    storageAvailable = false
  }

  if (!data || typeof data !== 'object') {
    state = createTimerState()
    endAt = null
    return
  }

  const mode = MODES[data.mode] ? data.mode : 'focus'
  const total = MODES[mode].seconds
  const remaining = Number.isFinite(data.remaining)
    ? Math.min(total, Math.max(0, Math.floor(data.remaining)))
    : total
  const running = data.running === true
  const completedFocus = Number.isInteger(data.completedFocus) && data.completedFocus >= 0
    ? data.completedFocus
    : 0
  const lastCompleted = ['focus', 'short', 'long'].includes(data.lastCompleted)
    ? data.lastCompleted
    : null
  const savedEndAt = Number.isFinite(data.endAt) ? data.endAt : null

  state = { mode, remaining, running, completedFocus, lastCompleted }
  endAt = savedEndAt

  if (running) {
    if (savedEndAt != null) {
      const corrected = Math.max(0, Math.ceil((savedEndAt - Date.now()) / 1000))
      if (corrected <= 0) {
        const before = state
        state = timerReducer(state, { type: 'TICK', seconds: state.remaining + 1 })
        endAt = null
        if (state.lastCompleted && state.lastCompleted !== before.lastCompleted) {
          announceCompletion(state.lastCompleted)
        }
      } else {
        state = { ...state, remaining: corrected }
      }
    } else {
      state = { ...state, running: false }
      endAt = null
    }
  }
}

els.startPause.addEventListener('click', startPause)
els.reset.addEventListener('click', reset)
els.modes.focus.addEventListener('click', () => switchMode('focus'))
els.modes.short.addEventListener('click', () => switchMode('short'))
els.modes.long.addEventListener('click', () => switchMode('long'))

document.addEventListener('keydown', (event) => {
  const target = event.target
  const editable = target
    && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  if (editable) return

  if (event.code === 'Space' || event.key === ' ') {
    if (target && target.tagName === 'BUTTON') return
    event.preventDefault()
    startPause()
    return
  }
  if (event.key === 'r' || event.key === 'R') {
    event.preventDefault()
    reset()
    return
  }
  if (event.key === '1') { event.preventDefault(); switchMode('focus'); return }
  if (event.key === '2') { event.preventDefault(); switchMode('short'); return }
  if (event.key === '3') { event.preventDefault(); switchMode('long'); return }
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    sync()
  } else {
    persist()
  }
})
window.addEventListener('pagehide', persist)

restore()
render()
setInterval(sync, TICK_INTERVAL_MS)
