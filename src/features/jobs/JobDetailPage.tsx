import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  ExternalLink,
  FileText,
  Layers,
  MapPin,
  Pencil,
  Send,
  Sparkles,
  Star,
  Trash2,
  Wallet,
  GraduationCap,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ProgressBar, Segmented, Spinner, cx } from '@/components/ui';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { runMatch, runTailor } from '@/services/analysis';
import { useAfterClose } from '@/hooks/useAfterClose';
import { toast } from '@/stores/ui';
import { fmtDate } from '@/services/utils';
import type { Application } from '@/types';
import { APPLICATION_STATUS } from '@/types';

export function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const job = useData((s) => s.jobs.find((j) => j.id === id));
  const { resumes, analyses, applications, upsert, remove, saveProfile, profile } = useData();

  const [matchOpen, setMatchOpen] = useState(false);
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? '');
  const [preferAI, setPreferAI] = useState<'ai' | 'local'>('ai');
  const [running, setRunning] = useState(false);
  const [tailoring, setTailoring] = useState(false);
  const [delOpen, setDelOpen] = useState(false);
  const [delivering, setDelivering] = useState(false);
  const afterClose = useAfterClose();

  const latest = useMemo(
    () => analyses.filter((a) => a.jobId === id).sort((a, b) => b.createdAt - a.createdAt)[0],
    [analyses, id],
  );
  const related = applications.filter((a) => a.jobId === id);

  if (!job) {
    return (
      <div>
        <TopBar title="岗位不存在" backTo="/jobs" />
        <div className="card mt-4">
          <EmptyState title="这个岗位可能已被删除" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/jobs')}>返回岗位列表</button>} />
        </div>
      </div>
    );
  }

  const doMatch = async () => {
    const resume = resumes.find((r) => r.id === resumeId);
    if (!resume) {
      toast('请先选择一份简历', 'error');
      return;
    }
    setRunning(true);
    try {
      const out = await runMatch(job, resume, preferAI === 'ai');
      setMatchOpen(false);
      if (out.fallbackReason) toast(out.fallbackReason, 'error');
      else toast('分析完成', 'ok');
      afterClose(() => navigate(`/jobs/${job.id}/match`));
    } catch (e) {
      toast(e instanceof Error ? e.message : '分析失败', 'error');
    } finally {
      setRunning(false);
    }
  };

  const doTailor = async () => {
    const resume = resumes.find((r) => r.id === resumeId) ?? resumes[0];
    if (!resume) {
      toast('请先创建一份简历', 'error');
      navigate('/resumes/new');
      return;
    }
    setTailoring(true);
    try {
      const out = await runTailor(job, resume, preferAI === 'ai');
      if (out.fallbackReason) toast(out.fallbackReason, 'error');
      else toast('已生成针对性简历', 'ok');
      navigate(`/resumes/${out.resume.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : '生成失败', 'error');
    } finally {
      setTailoring(false);
    }
  };

  const createApplication = async (status: Application['status']) => {
    const ts = Date.now();
    const app: Application = {
      id: `app_${ts.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      company: job.company,
      title: job.title,
      jobId: job.id,
      resumeId: latest?.resumeId,
      appliedAt: new Date().toISOString().slice(0, 10),
      channel: job.source || '',
      salary: job.salary,
      contact: '',
      status,
      notes: '',
      url: job.url,
      history: [{ at: ts, status, note: '由岗位详情创建' }],
      createdAt: ts,
      updatedAt: ts,
    };
    await upsert('applications', app);
    await upsert('jobs', { ...job, status: 'applied', updatedAt: ts });
    setDelivering(false);
    toast('已加入投递记录', 'ok');
    afterClose(() => navigate(`/applications/${app.id}`));
  };

  return (
    <div>
      <TopBar
        title={job.title}
        subtitle={[job.company, job.city].filter(Boolean).join(' · ')}
        backTo="/jobs"
        right={
          <>
            <button
              type="button"
              aria-label="收藏"
              className="flex h-10 w-10 items-center justify-center rounded-full"
              onClick={() => void upsert('jobs', { ...job, starred: !job.starred, updatedAt: Date.now() })}
            >
              <Star size={18} className={job.starred ? 'fill-[#eab308] text-[#eab308]' : 'text-[var(--color-ink-500)]'} />
            </button>
            <button
              type="button"
              aria-label="编辑"
              className="flex h-10 w-10 items-center justify-center rounded-full"
              onClick={() => navigate(`/jobs/${job.id}/edit`)}
            >
              <Pencil size={17} className="text-[var(--color-ink-700)]" />
            </button>
          </>
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {job.status === 'inbox' && <Badge tone="warn">待分析</Badge>}
            {job.status === 'analyzed' && <Badge tone="brand">已分析</Badge>}
            {job.status === 'applied' && <Badge tone="ok">已投递</Badge>}
            {job.status === 'archived' && <Badge>已归档</Badge>}
            <span className="text-[11.5px] text-[var(--color-ink-400)]">添加于 {fmtDate(job.createdAt)}</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-y-2 text-[13px]">
            <div className="flex items-center gap-1.5 text-[var(--color-ink-700)]">
              <Building2 size={14} className="text-[var(--color-ink-400)]" /> {job.company || '未填写'}
            </div>
            <div className="flex items-center gap-1.5 text-[var(--color-ink-700)]">
              <MapPin size={14} className="text-[var(--color-ink-400)]" /> {job.city || '未填写'}
            </div>
            <div className="flex items-center gap-1.5 text-[var(--color-ink-700)]">
              <Wallet size={14} className="text-[var(--color-ink-400)]" /> {job.salary || '未填写'}
            </div>
            <div className="flex items-center gap-1.5 text-[var(--color-ink-700)]">
              <GraduationCap size={14} className="text-[var(--color-ink-400)]" /> {job.education || '不限'}
            </div>
            <div className="flex items-center gap-1.5 text-[var(--color-ink-700)]">
              <CalendarClock size={14} className="text-[var(--color-ink-400)]" /> {job.experience || '未填写'}
            </div>
            <div className="flex items-center gap-1.5 text-[var(--color-ink-700)]">
              <Layers size={14} className="text-[var(--color-ink-400)]" /> {job.source || '未填写来源'}
            </div>
          </div>
          {job.url && (
            <a
              href={job.url}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-2.5 inline-flex items-center gap-1 text-[12.5px] text-[var(--color-brand-600)] break-all"
            >
              <ExternalLink size={13} /> 打开原始岗位页面
            </a>
          )}
        </section>

        {/* 匹配 */}
        <section className="card px-4 py-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">匹配分析</h2>
            {latest && (
              <span className="text-[11.5px] text-[var(--color-ink-400)]">
                {latest.mode === 'ai' ? `AI · ${latest.model ?? ''}` : '本地规则'} · {fmtDate(latest.createdAt)}
              </span>
            )}
          </div>
          {latest ? (
            <button type="button" className="mt-2 w-full text-left" onClick={() => navigate(`/jobs/${job.id}/match`)}>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-full border-2 border-[var(--color-brand-100)] bg-[var(--color-brand-50)]">
                  <span className="text-[16px] font-semibold leading-none tnum text-[var(--color-brand-700)]">{latest.overall}</span>
                  <span className="text-[9px] text-[var(--color-brand-600)]">匹配</span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  {[
                    { k: '技能', v: latest.skillScore },
                    { k: '经验', v: latest.experienceScore },
                    { k: '职责', v: latest.dutyScore },
                  ].map((x) => (
                    <div key={x.k} className="flex items-center gap-2">
                      <span className="w-7 shrink-0 text-[11px] text-[var(--color-ink-500)]">{x.k}</span>
                      <ProgressBar value={x.v} />
                      <span className="w-6 shrink-0 text-right text-[11px] tnum text-[var(--color-ink-500)]">{x.v}</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">{latest.applyAdvice}</p>
              <p className="mt-1 text-[12px] text-[var(--color-brand-600)]">查看完整分析 →</p>
            </button>
          ) : (
            <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--color-ink-500)]">
              还没有分析过。选择一份简历后，可得到技能 / 经验 / 学历 / 职责四维匹配度与具体差距。
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-primary" onClick={() => setMatchOpen(true)}>
              <Sparkles size={16} /> {latest ? '重新分析' : '开始匹配'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={doTailor} disabled={tailoring}>
              {tailoring ? <Spinner /> : <FileText size={16} />} 定制简历
            </button>
          </div>
        </section>

        {related.length > 0 && (
          <section className="card overflow-hidden">
            <h2 className="px-4 pt-3 pb-1 text-[13px] font-semibold text-[var(--color-ink-500)]">投递记录</h2>
            <div className="hairline-list">
              {related.map((a) => (
                <button key={a.id} type="button" className="row-tap" onClick={() => navigate(`/applications/${a.id}`)}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px]">{a.status}</p>
                    <p className="text-[11.5px] text-[var(--color-ink-500)]">{a.appliedAt} · {a.channel || '未填渠道'}</p>
                  </div>
                  <Send size={15} className="text-[var(--color-ink-400)]" />
                </button>
              ))}
            </div>
          </section>
        )}

        {job.duties && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">岗位职责</h2>
            <div className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--color-ink-900)]">{job.duties}</div>
          </section>
        )}
        {job.requirements && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">任职要求</h2>
            <div className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--color-ink-900)]">{job.requirements}</div>
          </section>
        )}
        {job.intro && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">公司介绍</h2>
            <div className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--color-ink-700)]">{job.intro}</div>
          </section>
        )}

        <div className="grid grid-cols-2 gap-2 pb-2">
          <button type="button" className="btn btn-secondary" onClick={() => setDelivering(true)}>
            <Send size={16} /> 记录投递
          </button>
          <button type="button" className="btn btn-danger" onClick={() => setDelOpen(true)}>
            <Trash2 size={16} /> 删除岗位
          </button>
        </div>
      </div>

      {/* 匹配设置 */}
      <Sheet
        open={matchOpen}
        onClose={() => setMatchOpen(false)}
        title="匹配分析"
        desc="选择用于对比的简历版本"
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={doMatch} disabled={running}>
            {running ? <><Spinner /> 分析中…</> : <><Sparkles size={16} /> 开始分析</>}
          </button>
        }
      >
        {resumes.length === 0 ? (
          <EmptyState
            title="还没有简历"
            desc="匹配分析需要一份简历作为对比基准"
            action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/resumes/new')}>新建简历</button>}
          />
        ) : (
          <>
            <p className="field-label">简历版本</p>
            <div className="space-y-1.5">
              {resumes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setResumeId(r.id)}
                  className={cx(
                    'flex w-full items-center gap-2 rounded-[10px] border px-3 py-2.5 text-left',
                    resumeId === r.id ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-50)]' : 'border-[var(--color-line)]',
                  )}
                >
                  <FileText size={16} className="shrink-0 text-[var(--color-ink-500)]" />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{r.title}</span>
                  {r.source === 'tailored' && <Badge tone="brand">针对性</Badge>}
                </button>
              ))}
            </div>
            <p className="field-label mt-4">分析方式</p>
            <Segmented
              value={preferAI}
              onChange={setPreferAI}
              options={[
                { value: 'ai', label: 'AI 分析（推荐）' },
                { value: 'local', label: '本地规则' },
              ]}
            />
            <p className="mt-2 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
              AI 未配置或调用失败时会自动降级为本地规则，并在结果中标注。本地规则不会调用任何外部服务。
            </p>
          </>
        )}
      </Sheet>

      {/* 记录投递 */}
      <Sheet
        open={delivering}
        onClose={() => setDelivering(false)}
        title="记录投递"
        desc={`${job.company} · ${job.title}`}
      >
        <p className="text-[13px] leading-relaxed text-[var(--color-ink-700)]">
          创建后可在投递管理中修改状态、补充备注。正式投递仍需你在招聘平台或邮箱中完成，本工具不会代你投递。
        </p>
        <div className="mt-3 space-y-1.5">
          {APPLICATION_STATUS.slice(0, 4).map((s) => (
            <button key={s} type="button" className="row-tap rounded-[8px] border border-[var(--color-line)]" onClick={() => void createApplication(s)}>
              <span className="flex-1 text-[14px]">{s}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] text-[var(--color-ink-400)]">
          用于记录 {profile.basics.name || '当前用户'} 的投递进度，仅保存在本机。
        </p>
      </Sheet>

      <ConfirmDialog
        open={delOpen}
        title="删除这个岗位？"
        desc="关联的匹配分析也会一并删除，投递记录会保留。"
        confirmText="删除"
        danger
        onCancel={() => setDelOpen(false)}
        onConfirm={async () => {
          await remove('jobs', job.id);
          await saveProfile(profile);
          setDelOpen(false);
          toast('已删除', 'ok');
          navigate('/jobs', { replace: true });
        }}
      />
    </div>
  );
}
