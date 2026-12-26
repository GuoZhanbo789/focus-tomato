# 🍅 专注番茄钟 · Focus Tomato

一个**零依赖、纯前端、离线可用**的番茄专注计时器：打开浏览器就能用，没有账号、没有后端、没有广告，也不会上传你的任何数据。

![Focus Tomato 桌面端预览](docs/preview-desktop.png)

## 它能做什么

- **三模式番茄循环**：专注 25:00 → 短休息 05:00；每完成 4 个专注进入长休息 15:00，休息结束回到专注。
- **下一段不自动开始**：倒计时归零后自动切换模式、结算计数，但会停下来等你亲手点「开始」。
- **开始 / 暂停 / 重置 / 手动切模式**：重置和切模式都不会清空已完成计数。
- **累计专注次数**：每完成一个专注 +1，写入浏览器 `localStorage`，刷新不丢。
- **墙钟校正**：根据目标结束时间计算剩余秒数，后台标签页被节流也不容易走慢；运行中刷新会按真实经过时间校正，已经到期则自动结算。
- **坏存储也能活**：`localStorage` 不可用或数据损坏时安全回退到默认状态并提示，不白屏。
- **看得见的进度**：进度环、四段循环指示、完成次数、阶段完成提示条（`aria-live` 播报），标签页标题同步当前剩余时间和模式。

![运行时预览：专注进行中](docs/preview-running.png)

## 立即运行

需要 Node.js 20 或更新版本（仅用于启动一个本机静态文件服务器，项目没有第三方运行依赖）。

```bash
# 在项目根目录
npm start
# 打开终端打印的地址，默认 http://127.0.0.1:4173
```

换端口：`PORT=8080 npm start`。服务器只监听回环地址 `127.0.0.1`，不提供任何写入接口。

> 请通过 `npm start` 访问。应用使用原生 ES Modules，直接以 `file://` 双击打开时浏览器通常会拦截模块加载；任何静态 HTTP 服务器都可以托管本目录。

## 键盘操作

| 按键 | 行为 |
| --- | --- |
| `Tab` | 在模式按钮 → 开始/暂停 → 重置之间移动焦点 |
| `Enter` / 空格（焦点在按钮上） | 激活当前按钮 |
| 空格（焦点不在按钮/输入框） | 开始 / 暂停 |
| `R` | 重置当前段 |
| `1` / `2` / `3` | 切换到 专注 / 短休息 / 长休息 |

界面同时提供：语义化原生按钮、`aria-pressed`、进度条 `role="progressbar"`、跳转读屏的快捷键说明、触控目标 ≥44×44px、360–1440px 响应式布局，以及 `prefers-reduced-motion` 下的无过渡降级。

## 测试与质量

```bash
npm test
```

- **30 个自动化测试，全部通过**：`tests/timer.test.mjs` 的 25 个独立用例覆盖纯逻辑核心；`tests/server.test.mjs` 的 5 个用例覆盖静态服务器、404/405/重定向和路径穿越防护。
- **真实浏览器端到端走查**：用无头 Chrome 对运行中的页面验证了倒计时、暂停/继续、重置、三模式、键盘快捷键、持久化恢复、墙钟校正、过期结算、坏存储降级、触控尺寸、减少动效和移动端无横向溢出，共 14 项全部通过。
- **GitHub Actions CI**：每次 push / PR 运行语法检查和 `npm test`，配置见 [`.github/workflows/ci.yml`](.github/workflows/ci.yml)。

移动端预览：

<img src="docs/preview-mobile.png" alt="Focus Tomato 移动端预览" width="300" />

## 项目结构

```text
index.html                  单页语义化界面与全部交互钩子
styles.css                  温暖编辑感主题、响应式、无障碍与减少动效
src/timer.js                纯函数计时核心：无 DOM、无存储、不可变 reducer
src/app.js                  DOM 渲染、键盘、计时驱动、localStorage 持久化
server.mjs                  零依赖本机静态服务器（回环地址，只读）
tests/timer.test.mjs        独立编写的纯逻辑测试（25 例）
tests/server.test.mjs       静态服务器测试（5 例）
docs/SPEC.md                产品规格与 A1–A18 可测试验收标准
docs/preview-*.png          桌面 / 运行中 / 移动端真实页面截图
.github/workflows/ci.yml    GitHub Actions 持续集成
```

### 核心设计

`src/timer.js` 导出 `MODES`、`LONG_BREAK_EVERY`、`createTimerState`、`formatTime`、`nextModeAfterCompletion`、`timerReducer`。界面所有状态变化都通过 `timerReducer` 的 `START / PAUSE / TOGGLE / RESET / SWITCH / TICK` 动作驱动，状态形状为 `{ mode, remaining, running, completedFocus, lastCompleted }`，每次返回新对象，不修改输入。纯逻辑可以脱离浏览器被 Node 直接测试。

## 边界与非目标

当前 P0 只做计时、切换、计数与本地持久化。不做账号、后端接口、云同步；不引入第三方库、外链字体或网络请求。音效/桌面通知、自定义时长、统计图表、每日目标、主题切换属于规划中的 P1，这一版没有实现。

完整用户故事、状态机、色彩/字体规范与验收标准见 [`docs/SPEC.md`](docs/SPEC.md)。

## 这个软件是怎么做出来的

它是 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 插件 `dsh-orchestrator-agent-team` 的一次真实团队协作演练：主 Agent 当 Lead 拆卡、定接口契约与验收命令；**产品与体验设计**写规格；**前端工程师**实现；**测试工程师**独立写测试并执行。每张任务卡先建后领，交卡附证据，由主 Agent 独立复跑验收命令后才算完成。任务卡与过程记录只留在本地 `.team/`，不进入仓库。

## License

[MIT](LICENSE)
