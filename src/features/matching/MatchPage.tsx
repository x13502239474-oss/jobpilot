import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, FileText, Lightbulb, RefreshCw, Send, Sparkles, XCircle } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ProgressBar, Spinner, cx } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import { runMatch, runTailor } from '@/services/analysis';
import { toast } from '@/stores/ui';
import { fmtDateTime } from '@/services/utils';

function Ring({ value }: { value: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const tone = value >= 80 ? '#0f7a5a' : value >= 60 ? '#1f5ed6' : value >= 45 ? '#b45309' : '#c02b2b';
  return (
    <div className="relative h-[104px] w-[104px] shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#eef1f6" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={tone}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.max(0, Math.min(100, value))) / 100}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[26px] font-semibold leading-none tnum">{value}</span>
        <span className="mt-0.5 text-[10.5px] text-[var(--color-ink-500)]">综合匹配</span>
      </div>
    </div>
  );
}

function ListBlock({
  title,
  items,
  tone,
  icon,
  empty,
}: {
  title: string;
  items: string[];
  tone: 'ok' | 'danger' | 'brand' | 'warn';
  icon: React.ReactNode;
  empty: string;
}) {
  const map = {
    ok: 'text-[var(--color-ok-600)]',
    danger: 'text-[var(--color-danger-600)]',
    brand: 'text-[var(--color-brand-600)]',
    warn: 'text-[var(--color-warn-600)]',
  } as const;
  return (
    <section className="card px-4 py-3.5">
      <h2 className={cx('flex items-center gap-1.5 text-[13.5px] font-medium', map[tone])}>
        {icon} {title}
      </h2>
      {items.length ? (
        <ul className="mt-2 space-y-1.5">
          {items.map((s, i) => (
            <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-[var(--color-ink-900)]">
              <span className={cx('mt-[7px] h-1 w-1 shrink-0 rounded-full', map[tone].replace('text-', 'bg-'))} />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-[12.5px] text-[var(--color-ink-400)]">{empty}</p>
      )}
    </section>
  );
}

export function MatchPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const job = useData((s) => s.jobs.find((j) => j.id === id));
  const { analyses, resumes, upsert } = useData();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rerunOpen, setRerunOpen] = useState(false);
  const [resumeId, setResumeId] = useState('');
  const [running, setRunning] = useState(false);
  const [tailoring, setTailoring] = useState(false);

  const list = useMemo(
    () => analyses.filter((a) => a.jobId === id).sort((a, b) => b.createdAt - a.createdAt),
    [analyses, id],
  );
  const analysis = list[0];

  if (!job || !analysis) {
    return (
      <div>
        <TopBar title="匹配分析" backTo={job ? `/jobs/${job.id}` : '/jobs'} />
        <div className="card mt-4">
          <EmptyState
            title="还没有分析结果"
            desc="回到岗位详情，选择一份简历开始分析"
            action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate(job ? `/jobs/${job.id}` : '/jobs')}>返回岗位</button>}
          />
        </div>
      </div>
    );
  }

  const resume = resumes.find((r) => r.id === analysis.resumeId);

  const doTailor = async () => {
    const base = resume ?? resumes[0];
    if (!base) {
      toast('请先创建一份简历', 'error');
      return;
    }
    setTailoring(true);
    try {
      const out = await runTailor(job, base, analysis.mode === 'ai');
      if (out.fallbackReason) toast(out.fallbackReason, 'error');
      else toast('已生成针对性简历', 'ok');
      navigate(`/resumes/${out.resume.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : '生成失败', 'error');
    } finally {
      setTailoring(false);
    }
  };

  const doRerun = async () => {
    const r = resumes.find((x) => x.id === (resumeId || analysis.resumeId));
    if (!r) return;
    setRunning(true);
    try {
      const out = await runMatch(job, r, analysis.mode === 'ai');
      if (out.fallbackReason) toast(out.fallbackReason, 'error');
      else toast('已重新分析', 'ok');
      setRerunOpen(false);
    } catch (e) {
      toast(e instanceof Error ? e.message : '分析失败', 'error');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <TopBar
        title="匹配分析"
        subtitle={`${job.company} · ${job.title}`}
        backTo={`/jobs/${job.id}`}
        right={
          list.length > 1 ? (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setHistoryOpen(true)}>
              历史 {list.length}
            </button>
          ) : undefined
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-4">
          <div className="flex items-center gap-4">
            <Ring value={analysis.overall} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone={analysis.mode === 'ai' ? 'brand' : 'neutral'}>
                  {analysis.mode === 'ai' ? <><Sparkles size={11} /> AI 分析</> : '本地规则分析'}
                </Badge>
                {analysis.mode === 'ai' && analysis.model && <span className="text-[11px] text-[var(--color-ink-400)]">{analysis.model}</span>}
              </div>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
                对比简历：{resume?.title ?? '已删除的简历'}
              </p>
              <p className="text-[11.5px] text-[var(--color-ink-400)]">{fmtDateTime(analysis.createdAt)}</p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {[
              { k: '技能匹配', v: analysis.skillScore },
              { k: '工作经验', v: analysis.experienceScore },
              { k: '学历要求', v: analysis.educationScore },
              { k: '职责匹配', v: analysis.dutyScore },
            ].map((x) => (
              <div key={x.k} className="flex items-center gap-2.5">
                <span className="w-[64px] shrink-0 text-[12px] text-[var(--color-ink-500)]">{x.k}</span>
                <div className="flex-1">
                  <ProgressBar value={x.v} tone={x.v >= 75 ? 'ok' : x.v >= 55 ? 'brand' : x.v >= 40 ? 'warn' : 'danger'} />
                </div>
                <span className="w-7 shrink-0 text-right text-[12px] tnum text-[var(--color-ink-700)]">{x.v}</span>
              </div>
            ))}
          </div>

          {analysis.mode === 'local' && (
            <div className="mt-3 flex items-start gap-2 rounded-[8px] bg-[#fbfcfe] px-2.5 py-2 text-[11.5px] leading-relaxed text-[var(--color-ink-500)]">
              <AlertTriangle size={13} className="mt-0.5 shrink-0 text-[var(--color-warn-600)]" />
              本地规则分析基于关键词、年限与学历计算，未调用大模型。结论可核对但不如 AI 细致。
            </div>
          )}
        </section>

        <section className="rounded-[12px] border border-[var(--color-brand-100)] bg-[var(--color-brand-50)] px-4 py-3">
          <h2 className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--color-brand-700)]">
            <Lightbulb size={14} /> 投递建议
          </h2>
          <p className="mt-1 text-[13.5px] leading-relaxed text-[var(--color-ink-900)]">{analysis.applyAdvice || '—'}</p>
        </section>

        <ListBlock
          title="主要优势"
          items={analysis.strengths}
          tone="ok"
          icon={<CheckCircle2 size={15} />}
          empty="暂无明确优势项"
        />

        <ListBlock
          title="经验与条件缺口"
          items={analysis.gaps}
          tone="danger"
          icon={<XCircle size={15} />}
          empty="未发现硬性条件缺口"
        />

        {analysis.missingSkills.length > 0 && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13.5px] font-medium text-[var(--color-warn-600)]">JD 提到但简历未体现</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {analysis.missingSkills.map((s) => (
                <span key={s} className="chip border border-[#f3e0c2] bg-[var(--color-warn-50)] text-[var(--color-warn-600)]">
                  {s}
                </span>
              ))}
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
              这里只表示「简历里没写」，不代表你不会。如果你确实有相关经历，补充到项目描述里；如果没有，不要编造。
            </p>
          </section>
        )}

        <ListBlock
          title="简历修改建议"
          items={analysis.suggestions}
          tone="brand"
          icon={<Sparkles size={15} />}
          empty="暂无建议"
        />

        <div className="grid grid-cols-2 gap-2 pb-2">
          <button type="button" className="btn btn-primary" onClick={doTailor} disabled={tailoring}>
            {tailoring ? <Spinner /> : <FileText size={16} />} 生成定制简历
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setRerunOpen(true)}>
            <RefreshCw size={16} /> 重新分析
          </button>
        </div>
        <button
          type="button"
          className="btn btn-secondary w-full"
          onClick={() => {
            void upsert('jobs', { ...job, status: 'applied', updatedAt: Date.now() });
            navigate(`/applications/new?jobId=${job.id}`);
          }}
        >
          <Send size={16} /> 记录这次投递 <ArrowRight size={15} />
        </button>
      </div>

      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="历史分析">
        <div className="hairline-list">
          {list.map((a, i) => (
            <div key={a.id} className="flex items-center gap-2 py-2.5">
              <span className="text-[13px] tnum">{a.overall} 分</span>
              <span className="text-[11.5px] text-[var(--color-ink-500)]">
                {a.mode === 'ai' ? 'AI' : '本地'} · {fmtDateTime(a.createdAt)}
              </span>
              {i === 0 && <Badge tone="brand">当前</Badge>}
            </div>
          ))}
        </div>
      </Sheet>

      <Sheet
        open={rerunOpen}
        onClose={() => setRerunOpen(false)}
        title="重新分析"
        desc="选择简历版本，结果会追加为新的分析记录"
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={doRerun} disabled={running}>
            {running ? <><Spinner /> 分析中…</> : '开始分析'}
          </button>
        }
      >
        <div className="space-y-1.5">
          {resumes.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setResumeId(r.id)}
              className={cx(
                'flex w-full items-center gap-2 rounded-[10px] border px-3 py-2.5 text-left',
                (resumeId || analysis.resumeId) === r.id ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-50)]' : 'border-[var(--color-line)]',
              )}
            >
              <FileText size={15} className="text-[var(--color-ink-500)]" />
              <span className="min-w-0 flex-1 truncate text-[13.5px]">{r.title}</span>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
