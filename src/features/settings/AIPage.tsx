import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, RefreshCw, Server, Sparkles, XCircle } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, Spinner } from '@/components/ui';
import { getAIStatus, type AIStatus } from '@/services/ai';
import { fmtDateTime, relTime } from '@/services/utils';

export function AIPage() {
  const navigate = useNavigate();
  const { aiUsageLogs, aiJobs, settings } = useData();
  const [status, setStatus] = useState<AIStatus | null>(null);
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    const s = await getAIStatus();
    setStatus(s);
    setChecking(false);
  };

  useEffect(() => {
    void check();
  }, []);

  const logs = [...aiUsageLogs].sort((a, b) => b.createdAt - a.createdAt).slice(0, 8);
  const jobs = [...aiJobs].sort((a, b) => b.createdAt - a.createdAt).slice(0, 6);

  return (
    <div>
      <TopBar
        title="AI 配置"
        subtitle="Key 只保存在服务端"
        backTo="/me"
        right={
          <button type="button" className="btn btn-sm btn-secondary" onClick={check} disabled={checking}>
            {checking ? <Spinner size={13} /> : <RefreshCw size={13} />} 检测
          </button>
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] ${status?.configured ? 'bg-[var(--color-ok-50)] text-[var(--color-ok-600)]' : 'bg-[var(--color-warn-50)] text-[var(--color-warn-600)]'}`}>
              {status?.configured ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium">
                {status === null ? '检测中…' : status.configured ? 'AI 服务已连接' : 'AI 服务未配置'}
              </p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
                {status?.configured
                  ? `${status.provider} · ${status.model}`
                  : status?.reachable
                    ? '服务端已启动，但没有配置模型 Key。所有 AI 功能会自动降级为本地规则。'
                    : '没有检测到服务端（/api 不可达）。当前只能使用本地规则分析。'}
              </p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={status?.configured ? 'ok' : 'neutral'}>{status?.configured ? 'AI 可用' : '本地规则可用'}</Badge>
            <Badge tone={status?.reachable ? 'brand' : 'danger'}>
              {status?.reachable ? '服务端可达' : '服务端不可达'}
            </Badge>
            <Badge>{settings.apiBase || '同源 /api'}</Badge>
          </div>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-ink-500)]">
            <Server size={14} /> 如何在服务端配置
          </h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">
            <li>复制 <code className="rounded bg-[#f1f4f8] px-1">.env.example</code> 为 <code className="rounded bg-[#f1f4f8] px-1">.env</code>。</li>
            <li>填写 <code className="rounded bg-[#f1f4f8] px-1">AI_PROVIDER</code>（openai / deepseek / qwen / anthropic / custom）。</li>
            <li>填写 <code className="rounded bg-[#f1f4f8] px-1">AI_API_KEY</code>、<code className="rounded bg-[#f1f4f8] px-1">AI_MODEL</code>，自定义网关再填 <code className="rounded bg-[#f1f4f8] px-1">AI_BASE_URL</code>。</li>
            <li>重启服务端，回到这里点「检测」。</li>
          </ol>
          <pre className="mt-2 overflow-x-auto rounded-[8px] bg-[#0f172a] p-3 text-[11px] leading-relaxed text-[#e2e8f0]">
{`AI_PROVIDER=deepseek
AI_API_KEY=sk-xxxxxxxx
AI_MODEL=deepseek-chat
# AI_BASE_URL=https://api.deepseek.com/v1`}
          </pre>
          <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
            前端永远不接触 Key。所有请求经服务端转发，并记录模型与提示词版本（{`prompt v1.3`}）。
          </p>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">AI 能力与降级策略</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[420px] text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--color-line)] text-left text-[11.5px] text-[var(--color-ink-500)]">
                  <th className="py-1.5 font-medium">功能</th>
                  <th className="py-1.5 font-medium">AI 未配置时</th>
                </tr>
              </thead>
              <tbody className="text-[var(--color-ink-700)]">
                {[
                  ['简历解析', '本地规则解析（可手动修正）'],
                  ['岗位匹配', '关键词/年限/学历规则评分'],
                  ['定制简历', '重排 + 措辞对齐（不新增内容）'],
                  ['求职信', '基于真实经历拼接'],
                  ['面试问题', '模板化问题 + 简历举证点'],
                  ['回答评估', '结构/量化/结果三维规则打分'],
                ].map(([a, b]) => (
                  <tr key={a} className="border-b border-[var(--color-line)] last:border-0">
                    <td className="py-2">{a}</td>
                    <td className="py-2 text-[var(--color-ink-500)]">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card overflow-hidden">
          <h2 className="px-4 pt-3 pb-1 text-[13px] font-semibold text-[var(--color-ink-500)]">最近的 AI 调用</h2>
          {logs.length === 0 ? (
            <p className="px-4 pb-4 text-[13px] text-[var(--color-ink-500)]">还没有调用记录。</p>
          ) : (
            <div className="hairline-list">
              {logs.map((l) => (
                <div key={l.id} className="flex items-center gap-2 px-4 py-2.5">
                  <span className={l.ok ? 'text-[var(--color-ok-600)]' : 'text-[var(--color-danger-600)]'}>
                    {l.ok ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px]">{l.kind}</p>
                    <p className="text-[11px] text-[var(--color-ink-400)]">
                      {l.model} · {(l.ms / 1000).toFixed(1)}s · {relTime(l.createdAt)}
                    </p>
                  </div>
                  {!l.ok && <span className="max-w-[45%] truncate text-[11px] text-[var(--color-danger-600)]">{l.error}</span>}
                </div>
              ))}
            </div>
          )}
        </section>

        {jobs.some((j) => j.status === 'failed') && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">失败的任务</h2>
            <div className="mt-2 space-y-1.5">
              {jobs.filter((j) => j.status === 'failed').map((j) => (
                <div key={j.id} className="rounded-[8px] bg-[var(--color-danger-50)] px-3 py-2">
                  <p className="text-[12px] text-[var(--color-danger-600)]">{j.kind} · {j.attempts} 次尝试</p>
                  <p className="text-[11.5px] text-[var(--color-ink-700)]">{j.error}</p>
                  <p className="text-[10.5px] text-[var(--color-ink-400)]">{fmtDateTime(j.createdAt)}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="rounded-[10px] border border-[var(--color-line)] bg-white px-4 py-3 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
          <p className="mb-1 font-medium text-[var(--color-ink-700)]">隐私提示</p>
          AI 分析会把「所选简历文本 + 岗位 JD」发送给你配置的模型服务。不会发送其他岗位、投递记录或面试笔记。若使用第三方 API，请自行确认其数据使用政策。
        </div>

        <button type="button" className="btn btn-secondary w-full" onClick={() => navigate('/me/settings')}>
          <Sparkles size={15} /> 调整接口地址
        </button>
      </div>
    </div>
  );
}
