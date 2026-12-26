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

## 自动 MR 协作流程（维护者指南）

这个仓库启用了 `dsh-orchestrator-agent-team` 的**自动 MR**：每张任务卡的改动不再停在本地 `done`，而是走「工作区 → 分支 → PR → 同组评审 → 主 Agent 批准 → 合并」的完整闭环。下面是给后续维护者照做的终端手册，路径与命令都按本仓库实际配置写。

### 谁在协作

项目由 3 个 bot 加 1 个主 Agent 协作：

- **产品与体验设计**、**前端工程师**、**测试工程师**三个成员同属**「番茄钟交付组」**（角色表见 `agentTeamConfig/roles.json`）。
- **主 Agent（Lead）**拆卡、定接口契约与验收命令，也是唯一有权最终批准与合并的人。

评审是硬约束：

- 每条 PR 必须由**同组、且非作者**的另一位成员评审；
- 不能审自己的 PR，不能审别的组；
- 主 Agent 在同组评审通过后用 `--lead` 做最终批准，再合并；
- **批准后再推新提交，之前的批准作废**，需重新评审。

### 一、登录与体检

```bash
gh auth login            # 首次：登录 GitHub CLI
gh auth status           # 每次开工前：确认已登录且账号有仓库写权限
node .wf/wf.mjs doctor   # 体检：配置、仓库、主干、角色表、门禁、gh 登录
```

### 二、领卡与开工

```bash
node .team/b.mjs tasks              # 看有什么活可领
node .team/b.mjs claim <卡号>        # 领卡（登记文件占用）
node .wf/wf.mjs start --task <卡号> --type <类型>
# ↑ 在项目根运行：建 .wf/worktrees/wt-<卡号> 工作区与 <类型>/T<卡号> 分支（如 docs/T4、feat/T5）
```

`start` 的输出里会给工作区路径，`cd` 进去再改代码：

```bash
cd .wf/worktrees/wt-<卡号>
```

### 三、改代码、跑门禁、提交 PR

```bash
# 只改任务卡 allowed_files 里的文件；绝不在主仓库改代码、绝不直接推 main
bash scripts/gate.sh   # 项目门禁：语法检查 + npm test，全绿才继续
```

门禁全绿后，提交/更新 PR。在项目根里是 `node .wf/wf.mjs submit --task <卡号> --type <类型> --body-file <正文>`；若在**工作区内**，则把 `node .wf/wf.mjs` 换成指回项目根的相对路径 `node ../../../.wf/wf.mjs`：

```bash
node ../../../.wf/wf.mjs submit --task <卡号> --type <类型> --body-file /tmp/正文.md
```

正文写清「改了什么 / 为什么 / 验证命令与输出摘要 / 风险」，wf 会自动生成 PR 标题与身份头。输出会给 **PR 编号与 URL**。

### 四、评审与合并

作者把 PR 号报给主 Agent，主 Agent 派**同组另一位成员**（非作者）用同一相对入口评审：

```bash
node ../../../.wf/wf.mjs peers                 # 同组名单（排除自己）
node ../../../.wf/wf.mjs pending               # 等我审的 PR
node ../../../.wf/wf.mjs show --pr <N>         # 看 diff 与已有评论
node ../../../.wf/wf.mjs review --task <卡号> --pr <N> --body-file /tmp/评审.md   # 打回
node ../../../.wf/wf.mjs approve --task <卡号> --pr <N> --body-file /tmp/理由.md  # 批准
```

评审只查三件事：业务逻辑对不对、文案措辞好不好、边界处理合不合理（类型与命名交给编译器和 lint）。

最后两步只有主 Agent 能执行：

```bash
node .wf/wf.mjs approve --pr <N> --lead   # 主 Agent 最终批准
node .wf/wf.mjs merge --pr <N>            # 主 Agent 合并
```

合并成功后工作区自动回收；有遗留时由主 Agent 用 `clean` 查看/清理：

```bash
node .wf/wf.mjs clean          # 默认 dry-run，只列清单
node .wf/wf.mjs clean --apply  # 真正回收（主 Agent 独占，慎用）
```

### 五、巡检与证据

```bash
node .wf/wf.mjs board          # 全部 PR 状态 + 该派谁评审
node .wf/wf.mjs merged         # 已合并清单
node .team/b.mjs done <卡号> -e "门禁输出最后几行 + PR 号"
```

- 每张卡的交付证据 = 门禁通过输出 + PR 链接；只说「测试通过」却不贴命令输出不算数。
- `.team/` 与 `.wf/` 是**本地运行态**（任务卡、事件、工作区、身份文件），已被 `.gitignore` 忽略、**不入库**；真正入库的只有 `README.md`、`docs/`、`src/`、`tests/` 等仓库文件。

### 常用排错

| 现象 | 处理 |
| --- | --- |
| `gh auth status` 显示未登录 / 无权限 | 跑 `gh auth login` 重新登录，再 `node .wf/wf.mjs doctor` 复查 |
| 门禁 `scripts/gate.sh` 失败 | 看输出定位：语法检查报错先修对应 `src/` 文件；`npm test` 失败对齐测试预期，全绿再 submit |
| PR 一直没人评审 | 跑 `node .wf/wf.mjs board` 看「该派谁」，把 PR 号报给主 Agent，由它指派同组另一位成员 |
| `submit` 拒绝文件 | 多半是误用 `git add -A`（会把 `.team` 软链、`.wf-identity.json` 一并提交）；只 `git add` 卡面允许的文件 |
| 批准后又推了新提交 | 之前的批准作废，需同组另一位成员重新 review + approve，再由主 Agent `--lead` 批准与合并 |

## License

[MIT](LICENSE)
