import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, Plus } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, Segmented } from '@/components/ui';
import { INTERVIEW_RESULT_TONE } from '@/services/status';
import { fmtDateTime } from '@/services/utils';

export function InterviewListPage() {
  const navigate = useNavigate();
  const interviews = useData((s) => s.interviews);
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const sorted = [...interviews].sort((a, b) => a.at.localeCompare(b.at));
    return {
      upcoming: sorted.filter((i) => new Date(i.at).getTime() >= now - 3600_000),
      past: sorted.filter((i) => new Date(i.at).getTime() < now - 3600_000).reverse(),
    };
  }, [interviews]);

  const list = tab === 'upcoming' ? upcoming : past;

  return (
    <div>
      <TopBar
        title="面试"
        subtitle={`${upcoming.length} 场待进行`}
        backTo="/"
        right={
          <button
            type="button"
            onClick={() => navigate('/interviews/new')}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-brand-600)]"
            aria-label="新建面试"
          >
            <Plus size={22} />
          </button>
        }
      />

      <div className="mt-3">
        <Segmented
          value={tab}
          onChange={setTab}
          size="sm"
          options={[
            { value: 'upcoming', label: `待进行 ${upcoming.length}` },
            { value: 'past', label: `已结束 ${past.length}` },
          ]}
        />
      </div>

      <div className="mt-3 space-y-2">
        {list.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<CalendarDays size={28} />}
              title={tab === 'upcoming' ? '没有待进行的面试' : '还没有已结束的面试'}
              desc="面试前用 AI 生成可能的问题与自我介绍，准备好再上场"
              action={
                tab === 'upcoming' ? (
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/interviews/new')}>
                    创建面试计划
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          list.map((i) => (
            <button key={i.id} type="button" className="card block w-full px-4 py-3 text-left" onClick={() => navigate(`/interviews/${i.id}`)}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">
                    {i.company} · {i.title}
                  </p>
                  <p className="mt-0.5 text-[12.5px] text-[var(--color-ink-500)] tnum">{fmtDateTime(i.at)}</p>
                </div>
                <Badge tone={INTERVIEW_RESULT_TONE[i.result]}>{i.result}</Badge>
                <ChevronRight size={16} className="mt-1 text-[var(--color-ink-400)]" />
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11.5px]">
                <span className="chip">{i.mode}</span>
                {i.location && <span className="chip">{i.location}</span>}
                {i.interviewer && <span className="chip">面试官 {i.interviewer}</span>}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
