# AI 配置与实现说明

## 1. 设计原则

1. **密钥不出服务端**：前端只调用 `/api/ai/*`，`AI_API_KEY` 只存在于服务端环境变量。
2. **不虚构**：所有提示词都带硬性约束——只能使用输入材料中已有的信息，缺失字段返回空值。
3. **必须可降级**：未配置 / 超时 / 报错时，自动切换本地规则，并在界面上明确标注，绝不假装 AI 已完成。
4. **可追溯**：每次调用记录模型名、提示词版本、耗时、输入输出规模、成败与错误。

---

## 2. 配置

```bash
# .env
AI_PROVIDER=deepseek          # openai | deepseek | qwen | moonshot | zhipu | anthropic | custom
AI_API_KEY=sk-xxxxxxxx
AI_MODEL=deepseek-chat
# AI_BASE_URL=               # custom 必填；也可覆盖默认地址
AI_TIMEOUT_MS=60000
AI_MAX_RETRIES=2
```

内置默认地址：

| Provider | Base URL | 默认模型 |
| --- | --- | --- |
| openai | `https://api.openai.com/v1` | `gpt-4o-mini` |
| deepseek | `https://api.deepseek.com/v1` | `deepseek-chat` |
| qwen | `https://dashscope.aliyuncs.com/compatible-mode/v1` | `qwen-plus` |
| moonshot | `https://api.moonshot.cn/v1` | `moonshot-v1-8k` |
| zhipu | `https://open.bigmodel.cn/api/paas/v4` | `glm-4-flash` |
| anthropic | `https://api.anthropic.com` | `claude-3-5-sonnet-latest` |
| custom | `AI_BASE_URL` | `AI_MODEL` |

验证：

```bash
curl http://localhost:8787/api/ai/status
# {"configured":true,"provider":"deepseek","model":"deepseek-chat","message":"AI 已配置"}
```

---

## 3. 协议适配

- **OpenAI 兼容**：`POST {base}/chat/completions`，`response_format: {type:'json_object'}`；若上游返回 400/422（不支持 JSON mode），自动去掉该参数重试。
- **Anthropic**：`POST {base}/v1/messages`，`x-api-key` + `anthropic-version: 2023-06-01`，system 单独传。
- 输出解析：剥离 ```json 代码块 → 截取首个 `{` 到最后一个 `}` → `JSON.parse`；失败则修复尾逗号与中文引号后重试一次。
- 重试：网络错误 / 超时 / 429 / 5xx 才重试，指数退避（0.7s、1.4s），4xx 业务错误不重试。
- 超时：`AbortController` + `AI_TIMEOUT_MS`（默认 60s，批量定制 120s）。

---

## 4. 八类任务与提示词要点

| kind | 用途 | 关键约束 |
| --- | --- | --- |
| `resume_parse` | 简历纯文本 → 结构化 JSON | 只抽取不补写；不确定项写入 `notes` |
| `jd_parse` | 批量粘贴文本 → 多个岗位对象 | 按顺序一条一对象，不合并、不遗漏 |
| `job_match` | 简历 × JD 五维评分 | 每条优势/缺口必须引用材料具体内容；缺失技能只列「简历没写」 |
| `batch_resume` | 为单个岗位定制简历 | 禁止新增公司/项目/技能/数字；只允许调序、合并表述、改写措辞；改写条目必须与原文 company/name 一致 |
| `cover_letter` | 求职信 | 只用真实经历；不得出现未提供的公司或成果 |
| `interview_questions` | 面试题 + 答题要点 | 每题需给出简历举证点；找不到时提示「需补充真实案例」 |
| `interview_review` | 模拟回答评估 | 不替候选人编造经历；改进稿用【】标出需本人补充的数据 |
| `resume_optimize` | 简历表达优化 | 同 batch_resume 约束 |

当前提示词版本：**v1.3**（`src/services/ai.ts` 中 `PROMPT_VERSION`），随请求上报并落库，便于回溯「某次评分是哪个版本产生的」。

### 防伪造的二次校验

即使模型返回了内容，前端仍会做一次过滤：

- `applyAITailor` 只接受**原简历中已存在**的技能（大小写不敏感比对），其余丢弃；
- 改写结果按 `company` / `name` 精确匹配原条目，匹配不到就保留原文；
- 评分统一 `clamp(0,100)` 并取整；
- 本地降级路径完全不调用网络。

---

## 5. 降级矩阵

| 功能 | AI 可用 | AI 不可用（未配置 / 失败 / 超时） |
| --- | --- | --- |
| 简历解析 | 模型结构化 | 本地规则解析（章节识别 + 日期分组 + 字段拆分） |
| 岗位匹配 | 五维评分 + 具体依据 | 技能词表覆盖 + 年限 + 学历 + 职责二元组重合度加权 |
| 定制简历 | 重写措辞 + 调序 | 仅重排 + 简介重写（基于原有事实） |
| 求职信 | 模型生成 | 模板拼接，只引用简历真实字段 |
| 面试问题 | 模型生成 | 基于 JD 技能与简历条目出题 |
| 回答评估 | 模型评估 | 结构 / 量化 / 结果 / 模糊词 规则打分 |

界面上：
- 匹配结果页显示「AI 分析」或「本地规则分析」徽标，本地模式附带说明；
- 批量任务失败项保留错误原因，可单条重试；
- 降级时弹出 toast 说明原因，不静默。

---

## 6. 成本与限流

- 服务端对 `/api/ai/complete` 做 IP 级限流：60 次 / 10 分钟；`/api/sync` 20 次 / 分钟。
- 输入上限：system 20k 字符、user 60k 字符，超出直接 413。
- 批量任务串行处理，单个岗位一次调用（定制简历），失败重试由用户显式触发，避免重复烧 token。
- 前端对「同 kind + 同 refId」加锁，防止连点重复提交。

---

## 7. 隐私边界

发送给模型的内容：

- 匹配：所选简历的结构化摘要 + 该岗位 JD；
- 解析：用户主动上传/粘贴的简历全文；
- 面试：JD + 简历摘要（模拟回答时附加你的回答文本）。

**不会**发送：其他岗位、投递记录、面试笔记、联系方式（除简历解析场景，因为解析对象就是简历全文）。

服务端只持久化调用元数据（模型、耗时、字符数、错误），**不保存提示词正文与模型输出**。

若使用第三方 API，请自行确认其数据留存政策；对合规要求高的场景，可把 `AI_PROVIDER=custom` 指向私有化部署的 OpenAI 兼容网关。
