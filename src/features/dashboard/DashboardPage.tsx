import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  CalendarDays,
  ChevronRight,
  FilePlus2,
  FileText,
  Filter,
  Layers,
  Plus,
  Send,
  Sparkles,
  Upload,
  UserRound,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ScoreDot, cx } from '@/components/ui';
import { fmtDate, fmtDateTime, relTime } from '@/services/utils';

const QUICK = [
  { to: '/resumes/new', label: '新建简历', icon: FilePlus2 },
  { to: '/resumes/upload', label: '上传简历', icon: Upload },
  { to: '/jobs/new', label: '添加岗位', icon: Plus },
  { to: '/screening', label: '批量筛选', icon: Filter },
  { to: '/applications/new', label: '记录投递', icon: Send },
  { to: '/interviews/new', label: '面试计划', icon: CalendarDays },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 6) return '凌晨好';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { profile, resumes, jobs, applications, interviews, batchItems, analyses } = useData();

  const stats = useMemo(() => {
    const applied = applications.filter((a) => a.status !== '待投递').length;
    const replied = applications.filter((a) => ['已回复', '笔试', '面试', '录用'].includes(a.status)).length;
    const interviewCount = applications.filter((a) => ['面试', '录用'].includes(a.status)).length;
    const offers = applications.filter((a) => a.status === '录用').length;
    return { applied, replied, interviewCount, offers };
  }, [applications]);

  const pendingJobs = jobs.filter((j) => j.status === 'inbox').length;
  const pendingReview = batchItems.filter((b) => b.status === 'analyzed').length;
  const starred = [...jobs].filter((j) => j.starred).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
  const recentResumes = [...resumes].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3);
  const upcoming = [...interviews]
    .filter((i) => new Date(i.at).getTime() >= Date.now() - 3600_000 && i.result === '待面试')
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 3);

  const activity = useMemo(() => {
    const items: { at: number; text: string; to: string; tone: string }[] = [];
    applications.slice(0, 6).forEach((a) => {
      items.push({
        at: a.updatedAt,
        text: `「${a.company} · ${a.title}」更新为 ${a.status}`,
        to: `/applications/${a.id}`,
        tone: '投递',
      });
    });
    resumes.slice(0, 4).forEach((r) => {
      items.push({ at: r.updatedAt, text: `编辑简历「${r.title}」`, to: `/resumes/${r.id}`, tone: '简历' });
    });
    jobs.slice(0, 4).forEach((j) => {
      items.push({ at: j.createdAt, text: `新增岗位「${j.company} ${j.title}」`, to: `/jobs/${j.id}`, tone: '岗位' });
    });
    return items.sort((a, b) => b.at - a.at).slice(0, 5);
  }, [applications, resumes, jobs]);

  const goal = profile.basics.targetRole || '';
  const hasProfile = Boolean(profile.basics.name || profile.works.length || profile.educations.length);

  return (
    <div className="pb-2">
      <TopBar
        title={`${greeting()}${profile.basics.name ? `，${profile.basics.name}` : ''}`}
        subtitle={`${fmtDate(Date.now())} · 今天也推进一点`}
        right={
          <button
            type="button"
            onClick={() => navigate('/me')}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef1f6] text-[var(--color-ink-700)]"
            aria-label="我的"
          >
            <UserRound size={18} />
          </button>
        }
      />

      <div className="mt-3 space-y-4">
        {/* 求职目标 */}
        <section className="card px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="label-muted">当前求职目标</p>
              <p className="mt-0.5 truncate text-[17px] font-semibold">
                {goal || '还没有设置目标岗位'}
              </p>
              <p className="mt-0.5 text-[12.5px] text-[var(--color-ink-500)]">
                {[profile.basics.targetIndustry, profile.basics.expectedSalary, profile.basics.city]
                  .filter(Boolean)
                  .join(' · ') || '补全期望行业、薪资与城市，匹配分析会更准'}
              </p>
            </div>
            <Link to="/profile" className="btn btn-sm btn-secondary shrink-0">
              {goal ? '调整' : '去设置'}
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-[var(--color-line)] pt-3">
            {[
              { k: '投递', v: stats.applied, to: '/applications' },
              { k: '回复', v: stats.replied, to: '/analytics' },
              { k: '面试', v: stats.interviewCount, to: '/interviews' },
              { k: '录用', v: stats.offers, to: '/analytics' },
            ].map((s) => (
              <button key={s.k} type="button" onClick={() => navigate(s.to)} className="text-left">
                <div className="text-[20px] font-semibold leading-7 tnum">{s.v}</div>
                <div className="text-[11.5px] text-[var(--color-ink-500)]">{s.k}</div>
              </button>
            ))}
          </div>
        </section>

        {/* 待办 */}
        <section>
          <div className="mb-2 flex items-end justify-between px-1">
            <h2 className="text-[13px] font-semibold tracking-[0.03em] text-[var(--color-ink-500)]">待处理</h2>
            {pendingJobs + pendingReview + upcoming.length > 0 && (
              <span className="text-[12px] text-[var(--color-ink-400)]">
                {pendingJobs + pendingReview + upcoming.length} 项
              </span>
            )}
          </div>
          <div className="card divide-y divide-[var(--color-line)] overflow-hidden">
            {pendingJobs === 0 && pendingReview === 0 && upcoming.length === 0 && (
              <div className="px-4 py-5 text-[13px] text-[var(--color-ink-500)]">
                暂无待办。可以先把新看到的岗位丢进「岗位」里。
              </div>
            )}
            {pendingJobs > 0 && (
              <button type="button" className="row-tap" onClick={() => navigate('/jobs?status=inbox')}>
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]">
                  <Briefcase size={16} />
                </span>
                <div className="flex-1">
                  <div className="text-[14.5px]">待分析岗位</div>
                  <div className="text-[12px] text-[var(--color-ink-500)]">还没做匹配分析的岗位</div>
                </div>
                <span className="tnum text-[15px] font-semibold">{pendingJobs}</span>
                <ChevronRight size={16} className="text-[var(--color-ink-400)]" />
              </button>
            )}
            {pendingReview > 0 && (
              <button type="button" className="row-tap" onClick={() => navigate('/batch')}>
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--color-warn-50)] text-[var(--color-warn-600)]">
                  <Layers size={16} />
                </span>
                <div className="flex-1">
                  <div className="text-[14.5px]">待审核的定制简历</div>
                  <div className="text-[12px] text-[var(--color-ink-500)]">批量任务已生成，等你确认</div>
                </div>
                <span className="tnum text-[15px] font-semibold">{pendingReview}</span>
                <ChevronRight size={16} className="text-[var(--color-ink-400)]" />
              </button>
            )}
            {upcoming.map((i) => (
              <button key={i.id} type="button" className="row-tap" onClick={() => navigate(`/interviews/${i.id}`)}>
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#f1f4f8] text-[var(--color-ink-700)]">
                  <CalendarDays size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14.5px]">
                    {i.company} · {i.title}
                  </div>
                  <div className="text-[12px] text-[var(--color-ink-500)]">{fmtDateTime(i.at)} · {i.mode}</div>
                </div>
                <ChevronRight size={16} className="text-[var(--color-ink-400)]" />
              </button>
            ))}
          </div>
        </section>

        {/* 快捷操作 */}
        <section>
          <h2 className="mb-2 px-1 text-[13px] font-semibold tracking-[0.03em] text-[var(--color-ink-500)]">快捷操作</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {QUICK.map((q) => (
              <button
                key={q.to}
                type="button"
                onClick={() => navigate(q.to)}
                className="card flex min-h-[76px] flex-col items-start justify-center gap-1.5 px-3 py-2.5 text-left active:bg-[#f8fafc]"
              >
                <q.icon size={18} className="text-[var(--color-brand-600)]" />
                <span className="text-[13px] leading-tight text-[var(--color-ink-900)]">{q.label}</span>
              </button>
            ))}
          </div>
        </section>

        <div className="grid items-start gap-4 lg:grid-cols-2">
          {/* 最近简历 */}
          <section>
            <div className="mb-2 flex items-end justify-between px-1">
              <h2 className="text-[13px] font-semibold tracking-[0.03em] text-[var(--color-ink-500)]">最近简历</h2>
              <Link to="/resumes" className="text-[12px] text-[var(--color-brand-600)]">
                全部 <ArrowRight size={12} className="inline align-[-1px]" />
              </Link>
            </div>
            <div className="card overflow-hidden">
              {recentResumes.length === 0 ? (
                <EmptyState
                  icon={<FileText size={26} />}
                  title="还没有简历"
                  desc="从上传已有 PDF/DOCX 开始，或直接用个人档案生成一份"
                  action={
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/resumes/upload')}>
                      上传简历
                    </button>
                  }
                />
              ) : (
                <div className="hairline-list">
                  {recentResumes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className="row-tap"
                      onClick={() => navigate(`/resumes/${r.id}`)}
                    >
                      <FileText size={17} className="shrink-0 text-[var(--color-ink-400)]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px]">{r.title}</div>
                        <div className="text-[12px] text-[var(--color-ink-500)]">
                          {r.source === 'tailored' ? '针对性版本' : r.source === 'upload' ? '上传解析' : '手动编辑'} · {relTime(r.updatedAt)}
                        </div>
                      </div>
                      <ChevronRight size={16} className="text-[var(--color-ink-400)]" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 收藏岗位 */}
          <section>
            <div className="mb-2 flex items-end justify-between px-1">
              <h2 className="text-[13px] font-semibold tracking-[0.03em] text-[var(--color-ink-500)]">收藏岗位</h2>
              <Link to="/jobs" className="text-[12px] text-[var(--color-brand-600)]">
                全部 <ArrowRight size={12} className="inline align-[-1px]" />
              </Link>
            </div>
            <div className="card overflow-hidden">
              {starred.length === 0 ? (
                <EmptyState
                  icon={<Briefcase size={26} />}
                  title="还没有收藏岗位"
                  desc="粘贴 JD 文本即可保存，不依赖任何招聘网站的抓取权限"
                  action={
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/jobs/new')}>
                      添加岗位
                    </button>
                  }
                />
              ) : (
                <div className="hairline-list">
                  {starred.map((j) => {
                    const ana = analyses.filter((a) => a.jobId === j.id).sort((a, b) => b.createdAt - a.createdAt)[0];
                    return (
                      <button key={j.id} type="button" className="row-tap" onClick={() => navigate(`/jobs/${j.id}`)}>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[14px]">{j.title}</div>
                          <div className="truncate text-[12px] text-[var(--color-ink-500)]">
                            {[j.company, j.city, j.salary].filter(Boolean).join(' · ')}
                          </div>
                        </div>
                        {ana ? <ScoreDot score={ana.overall} /> : <Badge>未分析</Badge>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* 最近动态 */}
        <section>
          <div className="mb-2 flex items-end justify-between px-1">
            <h2 className="text-[13px] font-semibold tracking-[0.03em] text-[var(--color-ink-500)]">最近动态</h2>
            <Link to="/analytics" className="text-[12px] text-[var(--color-brand-600)]">
              <BarChart3 size={12} className="inline align-[-1px]" /> 数据
            </Link>
          </div>
          <div className="card px-4 py-2">
            {activity.length === 0 ? (
              <p className="py-3 text-[13px] text-[var(--color-ink-500)]">还没有动态记录。</p>
            ) : (
              <ol className="relative">
                {activity.map((a, i) => (
                  <li key={`${a.to}-${i}`} className="flex gap-3 py-2.5">
                    <div className="relative flex w-3 shrink-0 justify-center">
                      <span
                        className={cx(
                          'mt-[7px] h-1.5 w-1.5 rounded-full',
                          a.tone === '投递' ? 'bg-[var(--color-brand-600)]' : a.tone === '简历' ? 'bg-[var(--color-ok-600)]' : 'bg-[var(--color-ink-400)]',
                        )}
                      />
                      {i < activity.length - 1 && <span className="absolute top-3 h-full w-px bg-[var(--color-line)]" />}
                    </div>
                    <Link to={a.to} className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] text-[var(--color-ink-900)]">{a.text}</p>
                      <p className="text-[11.5px] text-[var(--color-ink-400)]">{relTime(a.at)}</p>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        {!hasProfile && (
          <section className="rounded-[12px] border border-dashed border-[var(--color-line-strong)] bg-white px-4 py-3.5">
            <div className="flex items-start gap-3">
              <Sparkles size={18} className="mt-0.5 shrink-0 text-[var(--color-brand-600)]" />
              <div className="flex-1">
                <p className="text-[14px] font-medium">先把个人档案建起来</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
                  档案只需填一次，之后所有简历、匹配分析都会复用它，不用重复录入。
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/profile/edit')}>
                    填写档案
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/resumes/upload')}>
                    上传简历自动解析
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
