import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpDown, Plus, Search, Send, X, Zap } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, cx } from '@/components/ui';
import { APP_STATUS_META, isDelivered, isInterviewed, isOffer, isReplied } from '@/services/status';
import { fmtDate } from '@/services/utils';
import { APPLICATION_STATUS, type ApplicationStatus } from '@/types';

export function ApplicationListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const applications = useData((s) => s.applications);

  const q = params.get('q') ?? '';
  const status = (params.get('status') as ApplicationStatus | null) ?? null;
  const sort = params.get('sort') ?? 'date';

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (!v) next.delete(k);
    else next.set(k, v);
    setParams(next, { replace: true });
  };

  const stats = useMemo(() => {
    const delivered = applications.filter((a) => isDelivered(a.status));
    const replied = delivered.filter((a) => isReplied(a.status));
    const interviewed = delivered.filter((a) => isInterviewed(a.status));
    const offers = delivered.filter((a) => isOffer(a.status));
    return { delivered: delivered.length, replied: replied.length, interviewed: interviewed.length, offers: offers.length };
  }, [applications]);

  const list = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return applications
      .filter((a) => {
        if (status && a.status !== status) return false;
        if (!kw) return true;
        return `${a.company}${a.title}${a.channel}${a.notes}`.toLowerCase().includes(kw);
      })
      .sort((a, b) => {
        if (sort === 'updated') return b.updatedAt - a.updatedAt;
        if (sort === 'status') return APP_STATUS_META[b.status].stage - APP_STATUS_META[a.status].stage;
        return a.appliedAt < b.appliedAt ? 1 : a.appliedAt > b.appliedAt ? -1 : b.updatedAt - a.updatedAt;
      });
  }, [applications, q, status, sort]);

  return (
    <div>
      <TopBar
        title="投递"
        subtitle="求职 CRM · 状态与历史全程可追溯"
        right={
          <>
            <button
              type="button"
              onClick={() => navigate('/apply')}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-brand-600)]"
              aria-label="投递工作台"
            >
              <Zap size={19} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/applications/new')}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-brand-600)]"
              aria-label="新增投递"
            >
              <Plus size={22} />
            </button>
          </>
        }
      />

      <div className="mt-3 grid grid-cols-4 gap-2 rounded-[12px] border border-[var(--color-line)] bg-white px-3 py-3">
        {[
          { k: '已投递', v: stats.delivered },
          { k: '已回复', v: stats.replied },
          { k: '面试', v: stats.interviewed },
          { k: '录用', v: stats.offers },
        ].map((s) => (
          <div key={s.k} className="text-center">
            <div className="text-[18px] font-semibold leading-6 tnum">{s.v}</div>
            <div className="text-[11px] text-[var(--color-ink-500)]">{s.k}</div>
          </div>
        ))}
      </div>

      <div className="mt-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-400)]" />
          <input
            className="input pl-9 pr-9"
            value={q}
            onChange={(e) => setParam('q', e.target.value)}
            placeholder="搜索公司、岗位、渠道、备注"
            inputMode="search"
            aria-label="搜索投递"
          />
          {q && (
            <button type="button" aria-label="清空" onClick={() => setParam('q', '')} className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center text-[var(--color-ink-400)]">
              <X size={16} />
            </button>
          )}
        </div>
        <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setParam('sort', sort === 'date' ? 'updated' : sort === 'updated' ? 'status' : 'date')}
            className="flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-line)] bg-white px-3 py-1.5 text-[12.5px] text-[var(--color-ink-700)]"
          >
            <ArrowUpDown size={12} />
            {sort === 'date' ? '按投递时间' : sort === 'updated' ? '按更新时间' : '按状态阶段'}
          </button>
          <button
            type="button"
            onClick={() => setParam('status', '')}
            className={cx(
              'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px]',
              !status ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white' : 'border-[var(--color-line)] bg-white text-[var(--color-ink-700)]',
            )}
          >
            全部
          </button>
          {APPLICATION_STATUS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setParam('status', s)}
              className={cx(
                'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px]',
                status === s ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white' : 'border-[var(--color-line)] bg-white text-[var(--color-ink-700)]',
              )}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {list.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Send size={28} />}
              title={applications.length ? '没有符合条件的记录' : '还没有投递记录'}
              desc={applications.length ? '换个筛选条件试试' : '记录每一次投递，才能算出真实的回复率与面试率'}
              action={
                !applications.length ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/applications/new')}>
                    记录第一次投递
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          list.map((a) => (
            <button key={a.id} type="button" className="card block w-full px-4 py-3 text-left" onClick={() => navigate(`/applications/${a.id}`)}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{a.title || '未填写岗位'}</p>
                  <p className="mt-0.5 truncate text-[12.5px] text-[var(--color-ink-500)]">
                    {[a.company, a.salary, a.channel].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <Badge tone={APP_STATUS_META[a.status].tone}>{a.status}</Badge>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[11.5px] text-[var(--color-ink-400)]">
                <span>投递 {fmtDate(a.appliedAt)}</span>
                {a.notes && <span className="truncate">· {a.notes}</span>}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
