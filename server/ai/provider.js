/**
 * 统一 AI Provider Adapter
 * 支持 OpenAI 兼容协议（DeepSeek / 通义千问 / Moonshot / OpenAI / 自建网关）与 Anthropic。
 * 所有密钥仅从服务端环境变量读取，绝不下发前端。
 */

const PRESETS = {
  openai: { base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  deepseek: { base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  qwen: { base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  moonshot: { base: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  zhipu: { base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  anthropic: { base: 'https://api.anthropic.com', model: 'claude-3-5-sonnet-latest' },
  custom: { base: '', model: '' },
};

export class AIError extends Error {
  constructor(message, { status = 0, code = 'AI_ERROR' } = {}) {
    super(message);
    this.name = 'AIError';
    this.status = status;
    this.code = code;
  }
}

export function getConfig() {
  const provider = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const apiKey = (process.env.AI_API_KEY || '').trim();
  const preset = PRESETS[provider] || null;
  const baseUrl = (process.env.AI_BASE_URL || preset?.base || '').replace(/\/$/, '');
  const model = (process.env.AI_MODEL || preset?.model || '').trim();
  const timeoutMs = Number(process.env.AI_TIMEOUT_MS || 60000);
  const maxRetries = Number(process.env.AI_MAX_RETRIES || 2);
  return { provider, apiKey, baseUrl, model, timeoutMs, maxRetries };
}

export function aiStatus() {
  const cfg = getConfig();
  const configured = Boolean(cfg.provider && cfg.apiKey && cfg.baseUrl && cfg.model);
  return {
    configured,
    provider: configured ? cfg.provider : cfg.provider || null,
    model: configured ? cfg.model : null,
    message: configured
      ? 'AI 已配置'
      : '未配置 AI：请设置 AI_PROVIDER / AI_API_KEY / AI_MODEL 后重启服务端',
  };
}

function extractJson(text) {
  if (!text || typeof text !== 'string') throw new AIError('模型返回为空');
  let t = text.trim();
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start >= 0 && end > start) t = t.slice(start, end + 1);
  try {
    return JSON.parse(t);
  } catch {
    const repaired = t
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2018\u2019]/g, "'");
    try {
      return JSON.parse(repaired);
    } catch (e) {
      throw new AIError(`模型返回的不是合法 JSON：${e.message}`);
    }
  }
}

async function callOpenAICompatible(cfg, system, user, signal, withJsonMode = true) {
  const body = {
    model: cfg.model,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    temperature: 0.2,
    max_tokens: 4096,
  };
  if (withJsonMode) body.response_format = { type: 'json_object' };

  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    // 部分网关不支持 response_format，去掉后重试一次
    if (withJsonMode && (res.status === 400 || res.status === 422)) {
      return callOpenAICompatible(cfg, system, user, signal, false);
    }
    throw new AIError(`上游模型错误 ${res.status}: ${text.slice(0, 300)}`, { status: res.status });
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content ?? '';
  return { text: content, usage: json?.usage ?? null };
}

async function callAnthropic(cfg, system, user, signal) {
  const res = await fetch(`${cfg.baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: 4096,
      temperature: 0.2,
      system,
      messages: [{ role: 'user', content: user }],
    }),
    signal,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new AIError(`上游模型错误 ${res.status}: ${text.slice(0, 300)}`, { status: res.status });
  }
  const json = await res.json();
  const text = (json?.content ?? []).map((c) => c.text ?? '').join('');
  return { text, usage: json?.usage ?? null };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * 调用模型并返回解析后的 JSON 对象。
 * @returns {Promise<{data:any, model:string, usage:any, ms:number}>}
 */
export async function completeJSON({ system, user }) {
  const cfg = getConfig();
  const status = aiStatus();
  if (!status.configured) {
    throw new AIError(status.message, { status: 501, code: 'AI_NOT_CONFIGURED' });
  }
  if (typeof system !== 'string' || typeof user !== 'string') {
    throw new AIError('参数错误：system / user 必须是字符串', { status: 400, code: 'BAD_REQUEST' });
  }
  if (system.length > 20000 || user.length > 60000) {
    throw new AIError('输入过长，请缩短简历或 JD 文本后重试', { status: 413, code: 'PAYLOAD_TOO_LARGE' });
  }

  const started = Date.now();
  let lastError = null;

  for (let attempt = 0; attempt <= cfg.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
    try {
      const raw =
        cfg.provider === 'anthropic'
          ? await callAnthropic(cfg, system, user, controller.signal)
          : await callOpenAICompatible(cfg, system, user, controller.signal);
      clearTimeout(timer);
      const data = extractJson(raw.text);
      return { data, model: cfg.model, usage: raw.usage, ms: Date.now() - started };
    } catch (e) {
      clearTimeout(timer);
      lastError = e;
      const status = e?.status ?? 0;
      const retryable = e?.name === 'AbortError' || status === 429 || status >= 500 || status === 0;
      if (!retryable || attempt === cfg.maxRetries) break;
      await sleep(700 * Math.pow(2, attempt));
    }
  }

  if (lastError?.name === 'AbortError') {
    throw new AIError(`模型响应超时（${cfg.timeoutMs}ms），请稍后重试`, { status: 504, code: 'TIMEOUT' });
  }
  if (lastError instanceof AIError) throw lastError;
  throw new AIError(lastError?.message || '模型调用失败', { code: 'UPSTREAM_ERROR' });
}
