# JobPilot · 智能求职助手

面向中国大陆求职者的求职管理 PWA。移动端优先，iPhone Safari 与「添加到主屏幕」后可作为独立 App 长期使用，同时提供桌面端高信息密度的编辑体验。

- **在线体验**：<https://x13502239474-oss.github.io/jobpilot/>（GitHub Pages，仅前端；AI 需另部署 `server/`，未部署时自动走本地规则）
- **仓库**：<https://github.com/x13502239474-oss/jobpilot>

> 不是简历模板站，也不是自动投递机器人：它管理你的求职全过程——档案、简历版本、岗位、匹配分析、批量定制、投递与面试。

![移动端首页](screenshots/01-dashboard-empty.png)

---

## 1. 功能

| 模块 | 能力 |
| --- | --- |
| 首页 | 求职目标、待处理事项、投递/回复/面试/录用计数、最近简历与收藏岗位、动态时间线、6 个快捷操作 |
| 个人档案 | 基本信息、教育、工作、项目、技能证书语言；一次填写，所有简历与匹配复用；完整度提示 |
| 简历管理 | 新建 / 上传 PDF·DOCX·TXT / 粘贴文本 / 手动编辑 / 复制 / 重命名 / 删除 / 三套中文模板 / 模块排序 / 实时预览 / A4 打印导出 PDF |
| 简历解析 | 文本提取 → 结构化（AI 或本地规则）→ 逐项核对 → 确认后保存为独立简历；可选择写入档案（不覆盖未确认内容） |
| 岗位管理 | 手动录入、粘贴 JD 自动识别字段、批量粘贴拆分、去重检测、搜索/筛选/排序、收藏、来源与链接 |
| 批量筛选 | 匹配度阈值 + 城市 + 最低薪资 + 排除词 + 「只投够得着」（学历/年限硬条件）+ 多选，一键送入定制或投递队列 |
| JD 剪藏 | 书签脚本：招聘网站详情页点一下，字段自动识别后确认入库；手机端用复制粘贴 |
| AI 匹配 | 综合 / 技能 / 经验 / 学历 / 职责五维评分 + 优势 / 缺口 / 缺失技能 / 修改建议 / 投递建议；AI 不可用时自动降级本地规则并标注 |
| 批量处理 | 10–30+ 岗位，自动去重 → 逐个匹配 → 生成**独立**定制简历 → 修改点对比 → 逐份审核 → 批量导出；支持暂停/续跑/单条重试/失败原因 |
| 投递管理 | 求职 CRM：状态机 9 种状态、状态历史、渠道、联系人、所用简历、备注、搜索筛选 |
| 投递工作台 | 按匹配度排队，逐个「打开原页面 → 复制打招呼语/求职信 → 标记已投递」，30 秒一个岗位 |
| 面试管理 | 日程、方式、面试官、地址/会议链接、结果；AI 面试题 + 自我介绍 + 模拟问答评估；面试笔记 |
| 数据统计 | 投递/回复/面试/录用、回复率、面试率、转化漏斗、匹配度分布、渠道效果、近 8 周趋势——全部来自真实记录 |
| 数据与安全 | 本地 IndexedDB 持久化、JSON 导出/导入、可选服务端同步、清空数据、AI 数据流向说明 |

明确**不做**：社交社区、积分、签到、排行榜；自动抓取招聘网站、代登录平台账号、自动批量投递。

> 为什么不做这三件事（以及合规的替代路径），见 [docs/COMPLIANCE.md](docs/COMPLIANCE.md)。简单说：平台协议禁止 + 封号风险 + 可能触及《刑法》285 条，而「剪藏 + 工作台」能把耗时压到纯手工的 1/4，且账号安全、记录真实。

---

## 2. 技术栈

- 前端：React 18 + TypeScript + Vite 6 + Tailwind CSS 4 + React Router 6 + Zustand 5
- 本地存储：IndexedDB（自研轻量封装，带 schema 版本迁移）
- 文件解析：pdfjs-dist（PDF）、mammoth（DOCX）
- PWA：vite-plugin-pwa（Workbox），手动更新提示，离线可用
- 后端：Node.js + Express 5 + `node:sqlite`（Node 22 内置，无需编译原生模块）
- AI：统一 Provider Adapter（OpenAI 兼容协议 / Anthropic），密钥仅在服务端

---

## 3. 快速开始

环境要求：**Node.js ≥ 22.5**（使用内置 `node:sqlite`）、npm ≥ 10。

```bash
npm install                 # 安装依赖
cp .env.example .env        # 配置（AI 可留空，留空则使用本地规则）
npm run build               # 类型检查 + 生产构建（含 PWA）
npm start                   # 启动服务：http://localhost:8787
```

开发模式（前后端分离，前端热更新 + /api 代理到 8787）：

```bash
npm run server              # 终端 1：后端 8787
npm run dev                 # 终端 2：前端 5173
```

其他命令：

```bash
npm run typecheck           # TypeScript 检查
npm test                    # 单元测试（vitest，33 个用例）
node scripts/e2e.mjs        # 端到端验收（iPhone 视口，需先 build + 启动服务）
node scripts/gen-icons.mjs  # 重新生成 PWA 图标
```

> E2E 使用本机已安装的 Microsoft Edge（`channel: 'msedge'`），无需额外下载浏览器。

---

## 4. 环境变量

见 `.env.example`：

| 变量 | 说明 |
| --- | --- |
| `PORT` | 服务端口，默认 8787 |
| `CORS_ORIGIN` | 允许的前端来源，同域部署可保持 `*` |
| `DB_FILE` | SQLite 文件路径，默认 `./data/jobpilot.db` |
| `AI_PROVIDER` | `openai` / `deepseek` / `qwen` / `moonshot` / `zhipu` / `anthropic` / `custom` |
| `AI_API_KEY` | 模型密钥，**只存在于服务端** |
| `AI_MODEL` | 模型名，缺省用 provider 默认值 |
| `AI_BASE_URL` | 自定义网关地址 |
| `AI_TIMEOUT_MS` / `AI_MAX_RETRIES` | 超时与重试 |

AI 未配置时，全部 AI 能力自动降级为**本地规则**，并在界面上明确标注「本地规则分析 / 本地规则生成」，不会假装调用过大模型。

---

## 5. 目录结构

```
src/
  app/                     # 预留：应用级装配
  components/              # 通用 UI（Sheet / TopBar / Toast / 表单原子组件）
  layouts/                 # RootLayout（全局守卫、离线提示、SW 更新）、AppShell（侧边栏 / 底部导航）
  pages/                   # 预留：跨域页面
  features/
    dashboard/ profile/ resume/ jobs/ matching/ batch/
    applications/ interviews/ analytics/ settings/
  # /apply 投递工作台、/clip 剪藏落地页 分别位于 applications/ 与 jobs/
  services/                # 领域服务：JD 解析、简历解析、本地匹配、AI 适配、定制、面试、导出
  hooks/                   # useSmartBack / useAutosave / useAfterClose / useMediaQuery
  stores/                  # Zustand：data（实体 + 持久化）、ui（弹层栈 / toast / 网络）
  db/                      # IndexedDB 封装与 schema
  router/                  # 路由表
  styles/                  # Tailwind 主题、安全区、打印样式
server/
  api/                     # 预留：拆分路由
  ai/provider.js           # Provider Adapter（OpenAI 兼容 / Anthropic），JSON 修复、超时、重试
  database/db.js           # node:sqlite 连接、迁移执行、快照与 AI 日志
  database/migrations/     # 001_init.sql（完整领域模型）
  security/env.js          # .env 加载
  index.js                 # Express 服务：AI 代理、同步、静态托管
scripts/                   # 图标生成、E2E、桌面截图
docs/                      # 部署、AI、测试报告、能力边界
```

---

## 6. 数据与持久化

**本地优先**：所有业务实体写入 IndexedDB（`src/db/idb.ts`，14 个 object store，`DB_VERSION` 控制迁移），刷新、关闭浏览器、离线都不丢；上传的 PDF/DOCX 以 Blob 形式保存，可删除。

**服务端**（可选）：
- `sync_snapshots`：整包 JSON 快照，按同步码存取，用于多设备迁移；
- `ai_jobs` / `ai_usage_logs`：AI 调用审计（模型、提示词版本、耗时、成败）；
- `001_init.sql` 同时提供了与前端 `types.ts` 一一对应的完整规范化表结构（profiles / educations / resumes / jobs / match_analyses / batch_jobs / applications / interviews / …），供后续做增量同步。

迁移在服务启动时自动执行，`_migrations` 表记录已应用版本，失败回滚。

> 说明：v1.0 的服务端同步是**整包覆盖**（上传覆盖服务端、拉取覆盖本机同名记录），不是实时增量合并，界面上已明确提示。

---

## 7. PWA 与移动端

- `viewport-fit=cover` + 全局 `--safe-top/right/bottom/left`（`env(safe-area-inset-*)`），页头、底部导航、弹层、固定操作条、Toast 全部适配刘海 / 灵动岛 / Home Indicator / 横屏。
- 移动端底部 5 个一级导航（首页/简历/岗位/投递/我的），桌面端改为左侧栏；表格在手机上转为卡片/分组列表。
- 触控目标 ≥ 44×44，输入框字号 16px（避免 iOS 聚焦缩放），不依赖 hover，弹层内可滚动。
- Service Worker 预缓存应用外壳，离线可打开并读写本地数据；顶部提示「离线模式」，恢复网络后自动同步状态。
- 更新采用「提示后更新」，不会在用户填表时强制刷新。

安装：iPhone Safari → 分享 → 添加到主屏幕；Android/桌面 Chrome/Edge → 地址栏安装图标。

---

## 8. 返回与导航

- 一级页面（首页/简历/岗位/投递/我的）作为导航根，二级、三级页面均带返回按钮。
- `useSmartBack`：有真实历史则 `navigate(-1)`，无历史（直接打开/刷新深层链接）则回到所属一级页面，不会出现空白页。
- 搜索、筛选、排序写入 URL query，返回后自动保留。
- `<ScrollRestoration />` 在 POP 时恢复滚动位置。
- 弹层打开时按浏览器返回 / iOS 边缘手势：`useBlocker` 只拦截 POP，关闭最上层弹层而不离开页面；弹层通过全局栈真正关闭。
- 表单自动保存（debounce + 卸载前 flush），顶部实时显示「保存中 / 已自动保存」，`beforeunload` 兜底提醒。

---

## 9. AI 配置与安全

- 密钥仅存服务端环境变量，前端只调用 `/api/ai/*`。
- 统一结构化输出：服务端强制 JSON 解析，带 Markdown 代码块剥离与尾逗号修复；失败重试（指数退避），超时中断。
- 防重复提交：同类型 + 同 refId 的请求在前端加锁。
- 记录模型与提示词版本（当前 `v1.3`），可在「我的 → AI 配置」查看调用记录与失败原因。
- 硬性约束写进系统提示词：**不得虚构学历、公司、职位、时间、项目、技能、证书与业绩数字**，材料缺失时返回空值。
- 详见 [docs/AI.md](docs/AI.md)。

---

## 10. 已知限制（如实说明）

1. **PDF 导出走系统打印**（`window.print()` + A4 `@page` 样式），而非在服务端生成 PDF。优点是中文字体使用系统字体，不会乱码；缺点是需要在打印面板选择「存储为 PDF」。未实现 DOCX 导出。
2. **不抓取招聘网站**：只处理用户复制/导入的文本，不登录、不控制任何平台账号，也不代投递。
3. **服务端同步为整包覆盖**，且需要自行部署；默认不开启。
4. `node:sqlite` 在 Node 22 上仍标记为实验特性（仅启动时打印警告，功能稳定）；生产环境可平滑替换为 better-sqlite3 或 PostgreSQL（schema 已提供）。
5. 图片型 / 扫描件 PDF 无法提取文字，会明确提示改用 DOCX 或手动粘贴。
6. 真机测试需要在你的设备上完成（见 [docs/TEST-REPORT.md](docs/TEST-REPORT.md) 的清单）；自动化覆盖的是 Chromium 内核 + iPhone 视口。

---

## 11. 测试

```bash
npm run typecheck   # 0 error
npm test            # 22 passed
node scripts/e2e.mjs
```

最近一次结果：单测 **33/33**、E2E **35/35 通过，无控制台错误**（iPhone 13 Pro 视口）。详见 [docs/TEST-REPORT.md](docs/TEST-REPORT.md)。

---

## 12. 部署

见 [docs/DEPLOY.md](docs/DEPLOY.md)：单机 Node 部署、Nginx 反代 + HTTPS、纯静态托管 + 独立 API，以及 GitHub Pages（已内置 Actions 工作流）。

---

## 13. 隐私

- 简历、岗位、投递、面试数据默认只存在本机浏览器。
- 仅在你主动使用 AI 功能时，才把「所选简历 + 该岗位 JD」发送到你配置的模型服务。
- 不收集任何遥测；没有第三方统计脚本。
- 可随时导出 JSON 备份或一键清空全部数据。
