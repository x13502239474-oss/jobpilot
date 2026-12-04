import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCopy,
  FileText,
  Send,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ScoreDot, Segmented, Spinner, cx } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import { localCoverLetter } from '@/services/tailor';
import { localGreeting } from '@/services/greeting';
import { aiGreeting } from '@/services/ai';
import { uid } from '@/services/utils';
import { toast } from '@/stores/ui';
import type { Application, Job } from '@/types';

/**
 * 投递工作台：把「打开原页面 → 复制求职信 → 记录状态」压缩成一条流水线。
 * 提交动作始终由用户在招聘平台完成，不做自动提交、不接管账号。
 */
export function ApplyQueuePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preset = useMemo(() => new Set((params.get('jobs') ?? '').split(',').filter(Boolean)), [params]);
  const { jobs, analyses, resumes, applications, upsert } = useData();
  const [filter, setFilter] = useState<'ready' | 'all'>('ready');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [letter, setLetter] = useState('');
  const [greeting, setGreeting] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const queue = useMemo(() => {
    const appliedJobIds = new Set(applications.filter((a) => a.jobId).map((a) => a.jobId as string));
    const rows = jobs
      .filter((j) => j.status !== 'archived')
      .map((job) => {
        const analysis = analyses.filter((a) => a.jobId === job.id).sort((a, b) => b.createdAt - a.createdAt)[0];
        const tailored = resumes
          .filter((r) => r.targetJobId === job.id)
          .sort((a, b) => b.updatedAt - a.updatedAt)[0];
        const resume = tailored ?? resumes.find((r) => r.id === analysis?.resumeId);
        return { job, analysis, resume, tailored, applied: appliedJobIds.has(job.id) };
      })
      .filter((r) => !r.applied)
      .filter((r) => (preset.size ? preset.has(r.job.id) : true))
      .filter((r) => (filter === 'ready' ? Boolean(r.analysis) : true))
      .sort((a, b) => (b.analysis?.overall ?? -1) - (a.analysis?.overall ?? -1));
    return rows;
  }, [jobs, analyses, resumes, applications, filter, preset]);

  const appliedToday = applications.filter((a) => a.appliedAt === new Date().toISOString().slice(0, 10)).length;
  const active = queue.find((r) => r.job.id === activeId) ?? null;

  const openActive = () => {
    if (!active) return;
    if (!active.job.url) {
      toast('这个岗位没有原始链接，请手动打开招聘平台', 'error');
      return;
    }
    window.open(active.job.url, '_blank', 'noopener,noreferrer');
  };

  const copyLetter = async () => {
    try {
      await navigator.clipboard.writeText(letter);
      toast('求职信已复制，去招聘平台粘贴', 'ok');
    } catch {
      toast('复制失败，请手动选择文本', 'error');
    }
  };

  const copyGreeting = async () => {
    try {
      await navigator.clipboard.writeText(greeting);
      toast('打招呼语已复制，去平台粘贴', 'ok');
    } catch {
      toast('复制失败，请手动选择文本', 'error');
    }
  };

  const optimizeGreeting = async () => {
    if (!active?.resume) return;
    setAiBusy(true);
    try {
      const { text } = await aiGreeting(active.job, active.resume);
      if (text) {
        setGreeting(text);
        toast('已用 AI 重写', 'ok');
      } else {
        toast('AI 没有返回内容', 'error');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'AI 生成失败', 'error');
    } finally {
      setAiBusy(false);
    }
  };

  const markApplied = async (job: Job, resumeId?: string) => {
    setBusy(true);
    try {
      const ts = Date.now();
      const app: Application = {
        id: uid('app'),
        company: job.company,
        title: job.title,
        jobId: job.id,
        resumeId,
        appliedAt: new Date().toISOString().slice(0, 10),
        channel: job.source || '',
        salary: job.salary,
        contact: '',
        status: '已投递',
        notes: '',
        url: job.url,
        history: [{ at: ts, status: '已投递', note: '投递工作台记录' }],
        createdAt: ts,
        updatedAt: ts,
      };
      await upsert('applications', app);
      await upsert('jobs', { ...job, status: 'applied', updatedAt: ts });
      setActiveId(null);
      toast('已记录投递', 'ok');
    } finally {
      setBusy(false);
    }
  };

  const openSheet = (id: string) => {
    const row = queue.find((r) => r.job.id === id);
    if (!row) return;
    setActiveId(id);
    setLetter(row.resume ? localCoverLetter(row.job, row.resume) : '');
    setGreeting(row.resume ? localGreeting(row.job, row.resume) : '');
  };

  return (
    <div>
      <TopBar
        title="投递工作台"
        subtitle="材料备好，提交由你完成"
        backTo="/applications"
        right={
          <span className="pr-2 text-[12px] text-[var(--color-ink-400)]">
            今日 {appliedToday} 投
          </span>
        }
      />

      <div className="mt-3 space-y-3">
        {preset.size > 0 && (
          <div className="flex items-center gap-2 rounded-[10px] border border-[var(--color-line)] bg-white px-3 py-2 text-[12.5px] text-[var(--color-ink-700)]">
            <span className="flex-1">仅显示批量筛选中的 {preset.size} 个岗位</span>
            <button type="button" className="text-[var(--color-brand-600)]" onClick={() => navigate('/apply', { replace: true })}>
              显示全部
            </button>
          </div>
        )}

        <section className="rounded-[12px] border border-[var(--color-brand-100)] bg-[var(--color-brand-50)] px-4 py-3">
          <div className="flex items-start gap-2">
            <Zap size={16} className="mt-0.5 shrink-0 text-[var(--color-brand-600)]" />
            <div>
              <p className="text-[13px] font-medium text-[var(--color-brand-700)]">队列里还有 {queue.length} 个岗位</p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--color-brand-700)]/80">
                每个岗位都已备好简历版本与求职信。点「开始投递」→ 打开原页面 → 粘贴 → 回来标记完成。
              </p>
            </div>
          </div>
        </section>

        <Segmented
          value={filter}
          onChange={setFilter}
          size="sm"
          options={[
            { value: 'ready', label: `已分析 ${queue.length}` },
            { value: 'all', label: '全部未投递' },
          ]}
        />

        {queue.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Send size={26} />}
              title={filter === 'ready' ? '没有待投递的已分析岗位' : '队列已清空'}
              desc="先去岗位库做匹配分析，分析完成的岗位会自动进入这里"
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/jobs')}>
                  去岗位库
                </button>
              }
            />
          </div>
        ) : (
          <div className="space-y-2">
            {queue.map((row, i) => (
              <div key={row.job.id} className="card px-4 py-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 w-4 shrink-0 text-[12px] tnum text-[var(--color-ink-400)]">{i + 1}</span>
                  <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openSheet(row.job.id)}>
                    <p className="truncate text-[15px] font-medium">{row.job.title}</p>
                    <p className="mt-0.5 truncate text-[12px] text-[var(--color-ink-500)]">
                      {[row.job.company, row.job.city, row.job.salary].filter(Boolean).join(' · ')}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {row.resume ? (
                        <span className="chip">
                          <FileText size={11} /> {row.resume.title.length > 18 ? `${row.resume.title.slice(0, 18)}…` : row.resume.title}
                        </span>
                      ) : (
                        <span className="chip border border-[#f3e0c2] bg-[var(--color-warn-50)] text-[var(--color-warn-600)]">未准备简历</span>
                      )}
                      {row.resume && !row.tailored && (
                        <span className="chip border border-[#f3e0c2] bg-[var(--color-warn-50)] text-[var(--color-warn-600)]">通用版，未针对该岗位定制</span>
                      )}
                      {row.job.url ? <span className="chip">有原始链接</span> : <span className="chip">无链接</span>}
                    </div>
                  </button>
                  <div className="flex flex-col items-end gap-1.5">
                    {row.analysis ? <ScoreDot score={row.analysis.overall} /> : <Badge>未分析</Badge>}
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => (row.analysis ? openSheet(row.job.id) : navigate(`/jobs/${row.job.id}`))}
                    >
                      {row.analysis ? '开始投递' : '去分析'}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <section className="card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">投递前 30 秒检查</h2>
          <ul className="mt-1.5 space-y-1 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">
            <li>· 岗位是否还在招聘（有些 JD 长期挂着但已停招）</li>
            <li>· 简历 PDF 是否用该岗位的定制版本</li>
            <li>· 求职信里的公司名、岗位名是否已替换正确</li>
            <li>· 联系方式与期望城市是否与岗位匹配</li>
          </ul>
        </section>

        <p className="px-1 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
          JobPilot 不会代你点击提交，也不会登录招聘平台账号。这样你的账号不会被风控，投递记录也全部真实可追溯。
        </p>
      </div>

      <Sheet
        open={Boolean(active)}
        onClose={() => setActiveId(null)}
        title={active?.job.title}
        desc={active ? [active.job.company, active.job.city, active.job.salary].filter(Boolean).join(' · ') : ''}
        full
        footer={
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary flex-1" onClick={copyLetter} disabled={!letter}>
              <ClipboardCopy size={15} /> 复制求职信
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => active && void markApplied(active.job, active.resume?.id)}
              disabled={busy}
            >
              {busy ? <Spinner /> : <CheckCircle2 size={15} />} 标记已投递
            </button>
          </div>
        }
      >
        {active && (
          <div className="space-y-3 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {active.analysis ? (
                <Badge tone="brand">
                  <Target size={11} /> 匹配 {active.analysis.overall}
                </Badge>
              ) : (
                <Badge tone="warn">未分析</Badge>
              )}
              {active.resume ? <Badge>{active.resume.title}</Badge> : <Badge tone="warn">未准备简历</Badge>}
              {active.analysis?.mode === 'local' && <Badge tone="neutral">本地规则</Badge>}
            </div>

            <button
              type="button"
              className={cx('btn w-full', active.job.url ? 'btn-primary' : 'btn-secondary')}
              onClick={openActive}
            >
              <ArrowUpRight size={16} /> {active.job.url ? '打开原始岗位页面' : '没有原始链接'}
            </button>
            <p className="text-center text-[11px] text-[var(--color-ink-400)]">
              在招聘平台完成投递后，回到这里点「标记已投递」
            </p>

            <section>
              <div className="mb-1 flex items-center justify-between">
                <h3 className="text-[12.5px] font-medium text-[var(--color-ink-500)]">打招呼语（平台第一句）</h3>
                <button
                  type="button"
                  className="text-[12px] text-[var(--color-brand-600)] disabled:opacity-50"
                  onClick={optimizeGreeting}
                  disabled={aiBusy || !active.resume}
                >
                  {aiBusy ? '生成中…' : 'AI 重写'}
                </button>
              </div>
              <textarea
                className="input leading-relaxed"
                rows={6}
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                placeholder="选择岗位后自动生成，可自行修改"
              />
              <button type="button" className="btn btn-sm btn-secondary mt-1.5" onClick={copyGreeting} disabled={!greeting}>
                <ClipboardCopy size={13} /> 复制打招呼语
              </button>
            </section>

            {active.analysis && (
              <section className="card px-3.5 py-3">
                <h3 className="text-[12.5px] font-medium text-[var(--color-ink-500)]">这份简历的匹配结论</h3>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">{active.analysis.applyAdvice}</p>
                {active.analysis.missingSkills.length > 0 && (
                  <p className="mt-1 text-[11.5px] text-[var(--color-warn-600)]">
                    简历未体现：{active.analysis.missingSkills.slice(0, 6).join('、')}
                  </p>
                )}
              </section>
            )}

            {active.resume && !active.tailored && (
              <div className="rounded-[10px] border border-[#f3e0c2] bg-[var(--color-warn-50)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--color-warn-600)]">
                这份简历是通用版本，没有针对该岗位调整。
                <button type="button" className="ml-1 underline" onClick={() => navigate(`/jobs/${active.job.id}`)}>
                  去生成定制版
                </button>
              </div>
            )}

            {active.resume ? (
              <section>
                <div className="mb-1 flex items-center justify-between">
                  <h3 className="text-[12.5px] font-medium text-[var(--color-ink-500)]">求职信（可编辑后复制）</h3>
                  <button
                    type="button"
                    className="text-[12px] text-[var(--color-brand-600)]"
                    onClick={() => active.resume && navigate(`/resumes/${active.resume.id}/preview`)}
                  >
                    导出 PDF
                  </button>
                </div>
                <textarea
                  className="input min-h-[180px] leading-relaxed"
                  value={letter}
                  onChange={(e) => setLetter(e.target.value)}
                />
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-ink-400)]">
                  默认内容由简历中的真实信息拼接，请按岗位微调，不要添加没有的经历。
                </p>
              </section>
            ) : (
              <div className="rounded-[10px] border border-[#f3e0c2] bg-[var(--color-warn-50)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--color-warn-600)]">
                这个岗位还没有可用的简历版本。
                <button type="button" className="ml-1 underline" onClick={() => navigate(`/jobs/${active.job.id}`)}>
                  去生成定制简历
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate(`/jobs/${active.job.id}`)}>
                查看岗位
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/analytics')}>
                <Sparkles size={14} /> 看转化数据
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
