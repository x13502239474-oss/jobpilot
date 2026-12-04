import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, Layers, Plus } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ProgressBar } from '@/components/ui';
import { fmtDateTime } from '@/services/utils';
import type { BatchStatus } from '@/types';

const STATUS_LABEL: Record<BatchStatus, { text: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' }> = {
  draft: { text: '未开始', tone: 'neutral' },
  running: { text: '处理中', tone: 'brand' },
  paused: { text: '已暂停', tone: 'warn' },
  done: { text: '已完成', tone: 'ok' },
};

export function BatchListPage() {
  const navigate = useNavigate();
  const { batches, batchItems } = useData();

  const rows = useMemo(
    () =>
      [...batches]
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((b) => {
          const items = batchItems.filter((i) => i.batchId === b.id);
          const done = items.filter((i) => ['analyzed', 'reviewed', 'exported'].includes(i.status)).length;
          const reviewed = items.filter((i) => ['reviewed', 'exported'].includes(i.status)).length;
          const exported = items.filter((i) => i.status === 'exported').length;
          const failed = items.filter((i) => i.status === 'failed').length;
          return { batch: b, total: items.length, done, reviewed, exported, failed };
        }),
    [batches, batchItems],
  );

  return (
    <div>
      <TopBar
        title="批量处理"
        subtitle="一次处理 10–30 个岗位，逐份审核"
        backTo="/"
        right={
          <button
            type="button"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-brand-600)]"
            onClick={() => navigate('/batch/new')}
            aria-label="新建批量任务"
          >
            <Plus size={22} />
          </button>
        }
      />

      <div className="mt-3 space-y-2">
        {rows.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Layers size={28} />}
              title="还没有批量任务"
              desc="一次导入多个岗位，自动去重、逐个匹配、生成独立定制简历，再逐份审核导出"
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/batch/new')}>
                  新建批量任务
                </button>
              }
            />
          </div>
        ) : (
          rows.map(({ batch, total, done, reviewed, exported, failed }) => {
            const st = STATUS_LABEL[batch.status];
            return (
              <button key={batch.id} type="button" className="card block w-full px-4 py-3.5 text-left" onClick={() => navigate(`/batch/${batch.id}`)}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-medium">{batch.name}</p>
                    <p className="mt-0.5 text-[11.5px] text-[var(--color-ink-500)]">
                      {fmtDateTime(batch.createdAt)} · {batch.mode === 'ai' ? 'AI 处理' : '本地规则'}
                    </p>
                  </div>
                  <Badge tone={st.tone}>{st.text}</Badge>
                  <ChevronRight size={16} className="mt-1 text-[var(--color-ink-400)]" />
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="flex-1">
                    <ProgressBar value={total ? (done / total) * 100 : 0} />
                  </div>
                  <span className="shrink-0 text-[11.5px] text-[var(--color-ink-500)] tnum">
                    {done}/{total}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[11.5px]">
                  <span className="chip">已审核 {reviewed}</span>
                  <span className="chip">已导出 {exported}</span>
                  {failed > 0 && <span className="chip border border-[#f3d2d2] bg-[var(--color-danger-50)] text-[var(--color-danger-600)]">失败 {failed}</span>}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
