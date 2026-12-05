import express from 'express';
import { existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { loadEnv } from './security/env.js';

loadEnv();

const { initDb, saveSnapshot, readSnapshot, logAiJob } = await import('./database/db.js');
const { aiStatus, completeJSON, AIError } = await import('./ai/provider.js');

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8787);
const DIST = resolve(__dirname, '../dist');
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

initDb();
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '8mb' }));

/* ------------------------------ 安全中间件 ------------------------------ */

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const buckets = new Map();
function rateLimit({ windowMs, max }) {
  return (req, res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const b = buckets.get(key) ?? { count: 0, reset: now + windowMs };
    if (now > b.reset) {
      b.count = 0;
      b.reset = now + windowMs;
    }
    b.count += 1;
    buckets.set(key, b);
    if (b.count > max) {
      return res.status(429).json({ ok: false, error: '请求过于频繁，请稍后再试' });
    }
    next();
  };
}

/* --------------------------------- 路由 --------------------------------- */

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'jobpilot', version: '1.0.0', time: new Date().toISOString() });
});

app.get('/api/ai/status', (_req, res) => {
  const s = aiStatus();
  res.json({ configured: s.configured, provider: s.provider, model: s.model, message: s.message });
});

const ALLOWED_KINDS = new Set([
  'resume_parse',
  'jd_parse',
  'resume_optimize',
  'job_match',
  'batch_resume',
  'cover_letter',
  'interview_questions',
  'interview_review',
]);

app.post('/api/ai/complete', rateLimit({ windowMs: 10 * 60 * 1000, max: 60 }), async (req, res) => {
  const { kind, system, user, promptVersion } = req.body ?? {};
  if (!ALLOWED_KINDS.has(kind)) {
    return res.status(400).json({ ok: false, error: `未知任务类型：${kind}` });
  }
  if (typeof system !== 'string' || typeof user !== 'string') {
    return res.status(400).json({ ok: false, error: 'system / user 必须是字符串' });
  }

  const id = randomUUID();
  const started = Date.now();
  logAiJob({ id, kind, status: 'running', promptVersion, attempts: 0 });

  try {
    const { data, model, usage, ms } = await completeJSON({ system, user });
    logAiJob({
      id,
      kind,
      status: 'success',
      model,
      promptVersion,
      attempts: 0,
      ms,
      inputChars: system.length + user.length,
      outputChars: JSON.stringify(data).length,
    });
    res.json({ ok: true, data, model, usage, ms, requestId: id });
  } catch (e) {
    const err = e instanceof AIError ? e : new AIError(e?.message || 'AI 调用失败');
    logAiJob({
      id,
      kind,
      status: 'failed',
      model: aiStatus().model,
      promptVersion,
      attempts: 1,
      error: err.message,
      ms: Date.now() - started,
      inputChars: system.length + user.length,
    });
    const status = err.code === 'AI_NOT_CONFIGURED' ? 501 : err.status || 502;
    res.status(status).json({ ok: false, code: err.code, error: err.message, requestId: id });
  }
});

/* --------------------------------- 同步 --------------------------------- */

const validToken = (t) => typeof t === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(t);

app.put('/api/sync/:token', rateLimit({ windowMs: 60 * 1000, max: 20 }), (req, res) => {
  const { token } = req.params;
  if (!validToken(token)) {
    return res.status(400).json({ ok: false, error: '同步码需为 6-64 位字母、数字、下划线或短横线' });
  }
  if (!req.body || req.body.app !== 'jobpilot') {
    return res.status(400).json({ ok: false, error: '不是合法的简历狂人数据快照' });
  }
  const size = Buffer.byteLength(JSON.stringify(req.body));
  if (size > 6 * 1024 * 1024) {
    return res.status(413).json({ ok: false, error: '数据超过 6MB，请先清理上传的简历文件' });
  }
  const result = saveSnapshot(token, req.body);
  res.json({ ok: true, ...result });
});

app.get('/api/sync/:token', rateLimit({ windowMs: 60 * 1000, max: 30 }), (req, res) => {
  const { token } = req.params;
  if (!validToken(token)) return res.status(400).json({ ok: false, error: '同步码格式不正确' });
  const row = readSnapshot(token);
  if (!row) return res.status(404).json({ ok: false, error: '没有找到该同步码的备份' });
  res.setHeader('Cache-Control', 'no-store');
  res.json(row.payload);
});

app.use('/api', (_req, res) => res.status(404).json({ ok: false, error: '接口不存在' }));

/* ------------------------------- 静态资源 ------------------------------- */

if (existsSync(DIST)) {
  app.use(
    express.static(DIST, {
      index: false,
      setHeaders(res, path) {
        if (path.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else if (path.endsWith('sw.js') || path.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }),
  );
  // SPA fallback（Express 5 不再支持 app.get('*')）
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(join(DIST, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res
      .type('text/plain; charset=utf-8')
      .send('简历狂人 API 正在运行。前端尚未构建：请先执行 npm run build，或用 npm run dev 启动开发服务器。');
  });
}

app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  if (res.headersSent) return;
  res.status(500).json({ ok: false, error: '服务器内部错误' });
});

const server = app.listen(PORT, () => {
  console.log(`[jianli-kuangren] server listening on http://localhost:${PORT}`);
  console.log(`[jianli-kuangren] ai configured: ${aiStatus().configured ? aiStatus().model : 'no'}`);
  console.log(`[jianli-kuangren] static dist: ${existsSync(DIST) ? DIST : 'not built'}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.log(`\n[jobpilot] ${sig} received, shutting down`);
    server.close(() => process.exit(0));
  });
}
