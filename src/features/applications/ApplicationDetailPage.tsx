import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarPlus, ExternalLink, FileText, Pencil, Trash2 } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState } from '@/components/ui';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { APP_STATUS_META } from '@/services/status';
import { fmtDate, fmtDateTime } from '@/services/utils';
import { APPLICATION_STATUS, type ApplicationStatus } from '@/types';
import { toast } from '@/stores/ui';

const STEPS: ApplicationStatus[] = ['已投递', '已查看', '已回复', '笔试', '面试', '录用'];

export function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const app = useData((s) => s.applications.find((a) => a.id === id));
  const { interviews, resumes, jobs, upsert, remove } = useData();
  const [statusOpen, setStatusOpen] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  const relatedInterviews = useMemo(
    () => interviews.filter((i) => i.applicationId === id).sort((a, b) => a.at.localeCompare(b.at)),
    [interviews, id],
  );

  if (!app) {
    return (
      <div>
        <TopBar title="记录不存在" backTo="/applications" />
        <div className="card mt-4">
          <EmptyState title="这条投递记录可能已被删除" />
        </div>
      </div>
    );
  }

  const resume = resumes.find((r) => r.id === app.resumeId);
  const job = jobs.find((j) => j.id === app.jobId);
  const stage = APP_STATUS_META[app.status].stage;

  const changeStatus = async (s: ApplicationStatus) => {
    const ts = Date.now();
    await upsert('applications', {
      ...app,
      status: s,
      history: [...app.history, { at: ts, status: s, note: '手动更新' }],
      updatedAt: ts,
    });
    setStatusOpen(false);
    toast(`状态已更新为「${s}」`, 'ok');
  };

  return (
    <div>
      <TopBar
        title={app.title}
        subtitle={app.company}
        backTo="/applications"
        right={
          <>
            <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full" aria-label="编辑" onClick={() => navigate(`/applications/${app.id}/edit`)}>
              <Pencil size={17} className="text-[var(--color-ink-700)]" />
            </button>
            <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full" aria-label="删除" onClick={() => setDelOpen(true)}>
              <Trash2 size={17} className="text-[var(--color-danger-600)]" />
            </button>
          </>
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => setStatusOpen(true)} className="flex items-center gap-2">
              <Badge tone={APP_STATUS_META[app.status].tone}>{app.status}</Badge>
              <span className="text-[12px] text-[var(--color-brand-600)]">更新状态</span>
            </button>
            <span className="text-[11.5px] text-[var(--color-ink-400)]">投递于 {fmtDate(app.appliedAt)}</span>
          </div>

          {stage >= 0 && (
            <div className="mt-4 flex items-center">
              {STEPS.map((s, i) => {
                const done = stage >= APP_STATUS_META[s].stage;
                return (
                  <div key={s} className="flex flex-1 items-center last:flex-none">
                    <div className="flex flex-col items-center gap-1">
                      <span
                        className={
                          done
                            ? 'h-2.5 w-2.5 rounded-full bg-[var(--color-brand-600)]'
                            : 'h-2.5 w-2.5 rounded-full border border-[var(--color-line-strong)] bg-white'
                        }
                      />
                      <span className={done ? 'text-[10.5px] text-[var(--color-ink-700)]' : 'text-[10.5px] text-[var(--color-ink-400)]'}>{s}</span>
                    </div>
                    {i < STEPS.length - 1 && (
                      <span className={stage > APP_STATUS_META[s].stage ? 'mb-4 h-px flex-1 bg-[var(--color-brand-500)]' : 'mb-4 h-px flex-1 bg-[var(--color-line)]'} />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <dl className="mt-3 grid grid-cols-2 gap-y-2 border-t border-[var(--color-line)] pt-3 text-[13px]">
            <dt className="text-[var(--color-ink-500)]">薪资</dt>
            <dd>{app.salary || '—'}</dd>
            <dt className="text-[var(--color-ink-500)]">渠道</dt>
            <dd>{app.channel || '—'}</dd>
            <dt className="text-[var(--color-ink-500)]">联系人</dt>
            <dd className="break-all">{app.contact || '—'}</dd>
            <dt className="text-[var(--color-ink-500)]">简历版本</dt>
            <dd>
              {resume ? (
                <button type="button" className="text-[var(--color-brand-600)]" onClick={() => navigate(`/resumes/${resume.id}`)}>
                  {resume.title}
                </button>
              ) : (
                '—'
              )}
            </dd>
          </dl>

          {app.notes && <p className="mt-3 whitespace-pre-line rounded-[8px] bg-[#f8fafc] px-3 py-2 text-[13px] leading-relaxed">{app.notes}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            {app.url && (
              <a href={app.url} target="_blank" rel="noreferrer noopener" className="btn btn-sm btn-secondary">
                <ExternalLink size={14} /> 原始岗位
              </a>
            )}
            {job && (
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate(`/jobs/${job.id}`)}>
                查看岗位
              </button>
            )}
            {resume && (
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate(`/resumes/${resume.id}/preview`)}>
                <FileText size={14} /> 投递用简历
              </button>
            )}
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">面试安排</h2>
            <button
              type="button"
              className="flex items-center gap-1 text-[12.5px] text-[var(--color-brand-600)]"
              onClick={() => navigate(`/interviews/new?applicationId=${app.id}`)}
            >
              <CalendarPlus size={14} /> 添加
            </button>
          </div>
          {relatedInterviews.length === 0 ? (
            <p className="px-4 pb-4 text-[13px] text-[var(--color-ink-500)]">还没有面试安排。</p>
          ) : (
            <div className="hairline-list">
              {relatedInterviews.map((i) => (
                <button key={i.id} type="button" className="row-tap" onClick={() => navigate(`/interviews/${i.id}`)}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px]">{fmtDateTime(i.at)} · {i.mode}</p>
                    <p className="truncate text-[11.5px] text-[var(--color-ink-500)]">{i.location || i.link || '未填写地点'}</p>
                  </div>
                  <Badge tone={i.result === '待面试' ? 'brand' : i.result === '通过' ? 'ok' : i.result === '未通过' ? 'danger' : 'neutral'}>{i.result}</Badge>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">状态历史</h2>
          <ol className="mt-2">
            {[...app.history].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex gap-3 pb-2.5 last:pb-0">
                <div className="relative flex w-2 shrink-0 justify-center">
                  <span className="mt-[6px] h-1.5 w-1.5 rounded-full bg-[var(--color-ink-400)]" />
                  {i < app.history.length - 1 && <span className="absolute top-2.5 h-full w-px bg-[var(--color-line)]" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px]">{h.status}{h.note ? ` · ${h.note}` : ''}</p>
                  <p className="text-[11px] text-[var(--color-ink-400)]">{fmtDateTime(h.at)}</p>
                </div>
              </li>
            ))}
            {app.history.length === 0 && <li className="text-[13px] text-[var(--color-ink-500)]">暂无历史</li>}
          </ol>
        </section>
      </div>

      <Sheet open={statusOpen} onClose={() => setStatusOpen(false)} title="更新投递状态">
        <div className="space-y-1.5">
          {APPLICATION_STATUS.map((s) => (
            <button
              key={s}
              type="button"
              className="row-tap rounded-[8px] border border-[var(--color-line)]"
              onClick={() => void changeStatus(s)}
            >
              <span className="flex-1 text-[14px]">{s}</span>
              {app.status === s && <Badge tone="brand">当前</Badge>}
            </button>
          ))}
        </div>
      </Sheet>

      <ConfirmDialog
        open={delOpen}
        title="删除这条投递记录？"
        desc="历史状态与备注会一并删除，无法恢复。"
        confirmText="删除"
        danger
        onCancel={() => setDelOpen(false)}
        onConfirm={async () => {
          await remove('applications', app.id);
          setDelOpen(false);
          toast('已删除', 'ok');
          navigate('/applications', { replace: true });
        }}
      />
    </div>
  );
}
