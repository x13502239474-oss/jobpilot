import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckSquare, FileText, Square, Layers } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, Field, Segmented, TextInput, cx } from '@/components/ui';
import { toast } from '@/stores/ui';
import { uid } from '@/services/utils';
import type { BatchItem, BatchJob } from '@/types';

export function BatchNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { jobs, resumes, upsert, upsertMany } = useData();

  const preset = useMemo(() => new Set((params.get('jobs') ?? '').split(',').filter(Boolean)), [params]);
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        preset.size
          ? Array.from(preset)
          : jobs.filter((j) => j.status !== 'archived').map((j) => j.id),
      ),
  );
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? '');
  const [mode, setMode] = useState<'ai' | 'local'>('ai');
  const [name, setName] = useState(`批量任务 ${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}`);
  const [creating, setCreating] = useState(false);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const create = async () => {
    if (!selected.size) {
      toast('请至少选择一个岗位', 'error');
      return;
    }
    if (!resumeId) {
      toast('请选择基准简历', 'error');
      return;
    }
    setCreating(true);
    const ts = Date.now();
    const batch: BatchJob = {
      id: uid('bat'),
      name: name.trim() || '未命名批量任务',
      resumeId,
      status: 'draft',
      mode,
      createdAt: ts,
      updatedAt: ts,
    };
    const items: BatchItem[] = Array.from(selected).map((jobId) => ({
      id: uid('bit'),
      batchId: batch.id,
      jobId,
      status: 'pending',
      attempts: 0,
      createdAt: ts,
      updatedAt: ts,
    }));
    await upsert('batches', batch);
    await upsertMany('batchItems', items);
    toast(`已创建任务，共 ${items.length} 个岗位`, 'ok');
    navigate(`/batch/${batch.id}?autostart=1`, { replace: true });
  };

  return (
    <div>
      <TopBar title="新建批量任务" subtitle="自动去重 → 逐个匹配 → 生成独立简历" backTo="/batch" />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <Field label="任务名称">
            <TextInput value={name} onChange={setName} />
          </Field>
          <Field label="基准简历" required hint="所有定制简历都从这份简历派生，不会改动原简历">
            {resumes.length === 0 ? (
              <div className="rounded-[10px] border border-[#f3e0c2] bg-[var(--color-warn-50)] px-3 py-2 text-[12.5px] text-[var(--color-warn-600)]">
                还没有简历，请先创建一份。
                <button type="button" className="ml-1 underline" onClick={() => navigate('/resumes/new')}>
                  去创建
                </button>
              </div>
            ) : (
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
                    <FileText size={15} className="shrink-0 text-[var(--color-ink-500)]" />
                    <span className="min-w-0 flex-1 truncate text-[13.5px]">{r.title}</span>
                    {r.source === 'tailored' && <Badge tone="brand">针对性</Badge>}
                  </button>
                ))}
              </div>
            )}
          </Field>
          <Field label="处理方式" hint="AI 不可用时会自动降级为本地规则，并在结果中标注">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'ai', label: 'AI 处理' },
                { value: 'local', label: '本地规则' },
              ]}
            />
          </Field>
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-3">
            <h2 className="flex-1 text-[14px] font-medium">选择岗位</h2>
            <span className="text-[12px] text-[var(--color-ink-500)] tnum">已选 {selected.size}</span>
            <button
              type="button"
              className="text-[12.5px] text-[var(--color-brand-600)]"
              onClick={() =>
                setSelected((s) =>
                  s.size === jobs.length ? new Set() : new Set(jobs.map((j) => j.id)),
                )
              }
            >
              {selected.size === jobs.length ? '取消全选' : '全选'}
            </button>
          </div>
          {jobs.length === 0 ? (
            <EmptyState
              title="还没有岗位"
              desc="先导入岗位，再创建批量任务"
              action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/jobs/import')}>导入岗位</button>}
            />
          ) : (
            <div className="hairline-list max-h-[46dvh] overflow-y-auto">
              {jobs.map((j) => {
                const on = selected.has(j.id);
                return (
                  <button key={j.id} type="button" className="row-tap" onClick={() => toggle(j.id)}>
                    <span className={cx('shrink-0', on ? 'text-[var(--color-brand-600)]' : 'text-[var(--color-ink-400)]')}>
                      {on ? <CheckSquare size={18} /> : <Square size={18} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px]">{j.title}</span>
                      <span className="block truncate text-[11.5px] text-[var(--color-ink-500)]">
                        {[j.company, j.city, j.salary].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {typeof j.matchScore === 'number' && <span className="text-[12px] tnum text-[var(--color-ink-500)]">{j.matchScore}分</span>}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="rounded-[10px] border border-[var(--color-line)] bg-white px-4 py-3 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
          批量任务会为每个岗位生成一份**独立**简历副本，并记录修改点。处理过程可随时暂停，重新进入后从未完成的岗位继续，不会重复消耗模型调用。
        </div>

        <div className="action-bar">
          <button type="button" className="btn btn-primary w-full" onClick={create} disabled={creating}>
            <Layers size={16} /> {creating ? '创建中…' : `创建任务（${selected.size} 个岗位）`}
          </button>
        </div>
      </div>
    </div>
  );
}
