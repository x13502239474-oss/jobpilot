import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Briefcase, ChevronRight, Filter, Plus, Search, Star, ClipboardPaste, X } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ScoreDot, cx } from '@/components/ui';
import type { JobStatus } from '@/types';
import { relTime } from '@/services/utils';
import { toast } from '@/stores/ui';

const STATUS_FILTERS: { value: JobStatus | 'all'; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'inbox', label: '待分析' },
  { value: 'analyzed', label: '已分析' },
  { value: 'applied', label: '已投递' },
  { value: 'archived', label: '已归档' },
];

export function JobListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { jobs, upsert } = useData();

  const q = params.get('q') ?? '';
  const status = (params.get('status') as JobStatus | 'all' | null) ?? 'all';
  const sort = params.get('sort') ?? 'recent';

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    let arr = jobs.filter((j) => {
      if (status !== 'all' && j.status !== status) return false;
      if (!kw) return true;
      return `${j.company}${j.title}${j.city}${j.salary}${j.requirements}`.toLowerCase().includes(kw);
    });
    arr = [...arr].sort((a, b) =>
      sort === 'match' ? (b.matchScore ?? -1) - (a.matchScore ?? -1) : b.updatedAt - a.updatedAt,
    );
    return arr;
  }, [jobs, q, status, sort]);

  return (
    <div>
      <TopBar
        title="岗位"
        subtitle={`${jobs.length} 个岗位 · ${jobs.filter((j) => j.status === 'inbox').length} 个待分析`}
        right={
          <>
            <button
              type="button"
              onClick={() => navigate('/jobs/import')}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-ink-700)] active:bg-[#eef1f6]"
              aria-label="批量导入"
            >
              <ClipboardPaste size={19} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/jobs/new')}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-brand-600)] active:bg-[var(--color-brand-50)]"
              aria-label="添加岗位"
            >
              <Plus size={22} />
            </button>
          </>
        }
      />

      <div className="mt-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-400)]" />
          <input
            className="input pl-9 pr-9"
            value={q}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder="搜索公司、岗位、城市"
            inputMode="search"
            aria-label="搜索岗位"
          />
          {q && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => setParam('q', '')}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[var(--color-ink-400)]"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setParam('status', f.value)}
              className={cx(
                'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px]',
                status === f.value
                  ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white'
                  : 'border-[var(--color-line)] bg-white text-[var(--color-ink-700)]',
              )}
            >
              {f.label}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-[var(--color-line)]" />
          <button
            type="button"
            onClick={() => navigate('/screening')}
            className="flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-brand-100)] bg-[var(--color-brand-50)] px-3 py-1.5 text-[12.5px] text-[var(--color-brand-700)]"
          >
            <Filter size={12} /> 批量筛选
          </button>
          <button
            type="button"
            onClick={() => setParam('sort', sort === 'match' ? 'recent' : 'match')}
            className={cx(
              'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px]',
              sort === 'match'
                ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]'
                : 'border-[var(--color-line)] bg-white text-[var(--color-ink-700)]',
            )}
          >
            按匹配度
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => navigate('/screening')}
        className="mt-2.5 flex w-full items-center gap-2 rounded-[10px] border border-[var(--color-line)] bg-white px-3 py-2.5 text-left"
      >
        <Filter size={14} className="shrink-0 text-[var(--color-brand-600)]" />
        <span className="min-w-0 flex-1 text-[12.5px] leading-snug text-[var(--color-ink-700)]">
          批量筛选：按匹配度、城市、薪资、硬条件筛出可投岗位
        </span>
        <ChevronRight size={15} className="shrink-0 text-[var(--color-ink-400)]" />
      </button>

      <div className="mt-2 space-y-2">
        {list.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Briefcase size={28} />}
              title={jobs.length ? '没有符合条件的岗位' : '还没有岗位'}
              desc={
                jobs.length
                  ? '试试切换筛选条件或清空搜索'
                  : '直接粘贴 JD 文本即可保存，不依赖招聘网站的抓取权限'
              }
              action={
                !jobs.length ? (
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/jobs/new')}>
                      添加岗位
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/jobs/import')}>
                      批量粘贴
                    </button>
                  </div>
                ) : undefined
              }
            />
          </div>
        ) : (
          list.map((j) => (
            <div key={j.id} className="card px-4 py-3">
              <div className="flex items-start gap-3">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => navigate(`/jobs/${j.id}`)}>
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-[15px] font-medium">{j.title}</p>
                    {j.status === 'inbox' && <Badge tone="warn">待分析</Badge>}
                    {j.status === 'applied' && <Badge tone="ok">已投递</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-[12.5px] text-[var(--color-ink-500)]">
                    {[j.company || '未填公司', j.city, j.salary].filter(Boolean).join(' · ')}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--color-ink-400)]">
                    {j.experience && <span className="chip">{j.experience}</span>}
                    {j.education && <span className="chip">{j.education}</span>}
                    <span>{relTime(j.updatedAt)}</span>
                  </div>
                </button>
                <div className="flex flex-col items-end gap-2">
                  <button
                    type="button"
                    aria-label={j.starred ? '取消收藏' : '收藏'}
                    onClick={async () => {
                      await upsert('jobs', { ...j, starred: !j.starred, updatedAt: Date.now() });
                      toast(j.starred ? '已取消收藏' : '已收藏', 'ok');
                    }}
                    className="p-1"
                  >
                    <Star size={17} className={j.starred ? 'fill-[#eab308] text-[#eab308]' : 'text-[var(--color-ink-400)]'} />
                  </button>
                  {typeof j.matchScore === 'number' ? <ScoreDot score={j.matchScore} /> : <Badge>未分析</Badge>}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
