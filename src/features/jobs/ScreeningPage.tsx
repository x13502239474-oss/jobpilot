import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CheckSquare,
  Filter,
  Layers,
  RotateCcw,
  Square,
  Zap,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, Field, ScoreDot, Select, TextInput, Toggle, cx } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import {
  DEFAULT_FILTERS,
  buildRows,
  candidateFacts,
  cityOptions,
  filterRows,
  type ScreenFilters,
  type ScreenOnly,
  type ScreenSort,
} from '@/services/screening';
import { toast } from '@/stores/ui';

const SCORE_PRESETS = [
  { v: 0, label: '不限' },
  { v: 60, label: '60+' },
  { v: 70, label: '70+' },
  { v: 80, label: '80+' },
];

export function ScreeningPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { jobs, analyses, applications, profile } = useData();
  const [moreOpen, setMoreOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filters: ScreenFilters = useMemo(
    () => ({
      minScore: Number(params.get('min') ?? 0) || 0,
      city: params.get('city') ?? '',
      minSalary: params.get('sal') ? Number(params.get('sal')) : null,
      reachableOnly: params.get('reach') === '1',
      include: params.get('inc') ?? '',
      exclude: params.get('exc') ?? '',
      only: (params.get('only') as ScreenOnly | null) ?? DEFAULT_FILTERS.only,
      sort: (params.get('sort') as ScreenSort | null) ?? DEFAULT_FILTERS.sort,
    }),
    [params],
  );

  const patch = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null || value === '' || value === '0') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const facts = useMemo(() => candidateFacts(profile), [profile]);
  const appliedIds = useMemo(
    () => new Set(applications.filter((a) => a.jobId).map((a) => a.jobId as string)),
    [applications],
  );
  const rows = useMemo(() => buildRows(jobs, analyses, appliedIds, facts), [jobs, analyses, appliedIds, facts]);
  const list = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const cities = useMemo(() => cityOptions(jobs), [jobs]);

  const allSelected = list.length > 0 && list.every((r) => selected.has(r.job.id));
  const selectedIds = list.filter((r) => selected.has(r.job.id)).map((r) => r.job.id);

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(list.map((r) => r.job.id)));
  };

  const goBatch = () => {
    if (!selectedIds.length) {
      toast('请先勾选岗位', 'error');
      return;
    }
    navigate(`/batch/new?jobs=${selectedIds.join(',')}`);
  };

  const goApply = () => {
    if (!selectedIds.length) {
      toast('请先勾选岗位', 'error');
      return;
    }
    navigate(`/apply?jobs=${selectedIds.join(',')}`);
  };

  const reset = () => {
    setParams(new URLSearchParams(), { replace: true });
    setSelected(new Set());
  };

  const dirty = Array.from(params.keys()).length > 0;

  return (
    <div>
      <TopBar
        title="批量筛选"
        subtitle="本地规则筛选，不联网、不碰平台"
        backTo="/jobs"
        right={
          dirty ? (
            <button type="button" className="btn btn-sm btn-ghost" onClick={reset}>
              <RotateCcw size={14} /> 重置
            </button>
          ) : undefined
        }
      />

      <div className="mt-3 space-y-3">
        {/* 匹配度 */}
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[12px] text-[var(--color-ink-500)]">匹配度</span>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {SCORE_PRESETS.map((p) => (
              <button
                key={p.v}
                type="button"
                onClick={() => patch('min', p.v ? String(p.v) : null)}
                className={cx(
                  'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px]',
                  filters.minScore === p.v
                    ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white'
                    : 'border-[var(--color-line)] bg-white text-[var(--color-ink-700)]',
                )}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => patch('reach', filters.reachableOnly ? null : '1')}
              className={cx(
                'shrink-0 rounded-full border px-3 py-1.5 text-[12.5px]',
                filters.reachableOnly
                  ? 'border-[var(--color-ok-600)] bg-[var(--color-ok-50)] text-[var(--color-ok-600)]'
                  : 'border-[var(--color-line)] bg-white text-[var(--color-ink-700)]',
              )}
            >
              只投够得着的
            </button>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-line)] bg-white px-3 py-1.5 text-[12.5px] text-[var(--color-ink-700)]"
            >
              <Filter size={12} /> 更多
              {(filters.city || filters.minSalary !== null || filters.include || filters.exclude || filters.only !== 'unapplied') && (
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-brand-600)]" />
              )}
            </button>
          </div>
        </div>

        {/* 城市 */}
        {cities.length > 0 && (
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => patch('city', null)}
              className={cx(
                'shrink-0 rounded-full border px-3 py-1 text-[12px]',
                !filters.city ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]' : 'border-[var(--color-line)] bg-white text-[var(--color-ink-500)]',
              )}
            >
              全部城市
            </button>
            {cities.map((c) => (
              <button
                key={c.city}
                type="button"
                onClick={() => patch('city', filters.city === c.city ? null : c.city)}
                className={cx(
                  'shrink-0 rounded-full border px-3 py-1 text-[12px]',
                  filters.city === c.city
                    ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]'
                    : 'border-[var(--color-line)] bg-white text-[var(--color-ink-500)]',
                )}
              >
                {c.city} <span className="tnum opacity-60">{c.count}</span>
              </button>
            ))}
          </div>
        )}

        {/* 统计 + 全选 */}
        <div className="flex items-center gap-2 px-1">
          <p className="flex-1 text-[12.5px] text-[var(--color-ink-500)]">
            符合条件 <b className="tnum text-[var(--color-ink-900)]">{list.length}</b> / 全部 {jobs.length}
            {selectedIds.length > 0 && <span className="ml-1 text-[var(--color-brand-600)]">已选 {selectedIds.length}</span>}
          </p>
          <button type="button" onClick={toggleAll} className="flex items-center gap-1 text-[12.5px] text-[var(--color-brand-600)]">
            {allSelected ? <CheckSquare size={14} /> : <Square size={14} />} {allSelected ? '取消全选' : '全选'}
          </button>
        </div>

        {/* 列表 */}
        {list.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<Filter size={26} />}
              title="没有符合条件的岗位"
              desc="放宽匹配度或清空城市/关键词试试；也可能是还没做匹配分析"
              action={
                <div className="flex gap-2">
                  <button type="button" className="btn btn-sm btn-secondary" onClick={reset}>
                    清空筛选
                  </button>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => navigate('/jobs')}>
                    去岗位库
                  </button>
                </div>
              }
            />
          </div>
        ) : (
          <div className="space-y-2">
            {list.map((r) => {
              const on = selected.has(r.job.id);
              return (
                <div key={r.job.id} className={cx('card px-3.5 py-3', on && 'border-[var(--color-brand-500)] bg-[var(--color-brand-50)]/40')}>
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      aria-label={on ? '取消选择' : '选择'}
                      onClick={() => toggle(r.job.id)}
                      className={cx('mt-0.5 shrink-0', on ? 'text-[var(--color-brand-600)]' : 'text-[var(--color-ink-400)]')}
                    >
                      {on ? <CheckSquare size={19} /> : <Square size={19} />}
                    </button>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => toggle(r.job.id)}>
                      <p className="truncate text-[14.5px] font-medium">{r.job.title}</p>
                      <p className="mt-0.5 truncate text-[12px] text-[var(--color-ink-500)]">
                        {[r.job.company, r.job.city, r.job.salary].filter(Boolean).join(' · ')}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {r.job.experience && <span className="chip">{r.job.experience}</span>}
                        {r.job.education && <span className="chip">{r.job.education}</span>}
                        {r.applied && <Badge tone="ok">已投递</Badge>}
                        {!r.reachable && (
                          <Badge tone="warn">
                            <AlertTriangle size={10} /> 硬条件可能不够
                          </Badge>
                        )}
                        {r.job.starred && <Badge>已收藏</Badge>}
                      </div>
                    </button>
                    <div className="flex flex-col items-end gap-1.5">
                      {r.analysis ? <ScoreDot score={r.analysis.overall} /> : <Badge>未分析</Badge>}
                      <button
                        type="button"
                        className="text-[11.5px] text-[var(--color-brand-600)]"
                        onClick={() => navigate(`/jobs/${r.job.id}`)}
                      >
                        详情
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <p className="px-1 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
          「够得着」= 学历要求不高于你的最高学历，且经验要求不超过你的累计年限（按简历里的工作时间自动计算）。
        </p>
      </div>

      {/* 底部批量操作 */}
      <div className="action-bar">
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary flex-1" onClick={goBatch} disabled={!selectedIds.length}>
            <Layers size={15} /> 生成定制简历{selectedIds.length ? `（${selectedIds.length}）` : ''}
          </button>
          <button type="button" className="btn btn-primary flex-1" onClick={goApply} disabled={!selectedIds.length}>
            <Zap size={15} /> 去投递{selectedIds.length ? `（${selectedIds.length}）` : ''}
          </button>
        </div>
      </div>

      {/* 更多筛选 */}
      <Sheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="更多筛选"
        desc="全部在本地计算，不上传任何数据"
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={() => setMoreOpen(false)}>
            查看 {list.length} 个结果 <ArrowRight size={15} />
          </button>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Field label="最低月薪（K）">
            <TextInput
              value={filters.minSalary === null ? '' : String(filters.minSalary)}
              onChange={(v) => patch('sal', v.replace(/[^\d]/g, '') || null)}
              inputMode="numeric"
              placeholder="不限"
            />
          </Field>
          <Field label="投递状态">
            <Select
              value={filters.only}
              onChange={(v) => patch('only', v === 'unapplied' ? null : v)}
              options={[
                { value: 'unapplied', label: '只看未投递' },
                { value: 'analyzed', label: '只看已分析' },
                { value: 'starred', label: '只看收藏' },
                { value: 'linked', label: '只看有链接' },
                { value: 'all', label: '全部' },
              ]}
            />
          </Field>
        </div>

        <Field label="排序">
          <Select
            value={filters.sort}
            onChange={(v) => patch('sort', v === 'match' ? null : v)}
            options={[
              { value: 'match', label: '按匹配度' },
              { value: 'recent', label: '按更新时间' },
              { value: 'salary', label: '按薪资' },
            ]}
          />
        </Field>

        <Field label="包含关键词" hint="岗位名/公司/职责里包含任一即可，空格分隔视为「或」">
          <TextInput value={filters.include} onChange={(v) => patch('inc', v)} placeholder="如 后端 Java" />
        </Field>

        <Field label="排除关键词" hint="命中任意一个就排除，逗号或空格分隔">
          <TextInput value={filters.exclude} onChange={(v) => patch('exc', v)} placeholder="如 外包 派遣 销售" />
        </Field>

        <div className="flex items-center justify-between rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[13.5px]">只保留硬条件够得着的</p>
            <p className="text-[11.5px] text-[var(--color-ink-500)]">
              你的学历 {facts.eduRank ? `等级 ${facts.eduRank}` : '未填写'} · 累计 {facts.years} 年经验
            </p>
          </div>
          <Toggle checked={filters.reachableOnly} onChange={(v) => patch('reach', v ? '1' : null)} label="只保留够得着" />
        </div>

        {filters.exclude && (
          <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-relaxed text-[var(--color-warn-600)]">
            <CheckCircle2 size={13} className="mt-0.5 shrink-0" />
            排除词对「岗位职责」同样生效，可能误伤写得详细的岗位，建议先少加几个词看看结果。
          </p>
        )}
      </Sheet>
    </div>
  );
}
