import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { EmptyState, ProgressBar } from '@/components/ui';
import { isDelivered, isInterviewed, isOffer, isReplied } from '@/services/status';

function Kpi({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="card px-3.5 py-3">
      <p className="text-[11.5px] text-[var(--color-ink-500)]">{label}</p>
      <p className="mt-0.5 text-[22px] font-semibold leading-7 tnum">{value}</p>
      {sub && <p className="text-[11px] text-[var(--color-ink-400)]">{sub}</p>}
    </div>
  );
}

function Bar({ label, value, max, hint }: { label: string; value: number; max: number; hint?: string }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <span className="w-[74px] shrink-0 text-[12px] text-[var(--color-ink-500)]">{label}</span>
      <div className="flex-1">
        <div className="h-2 w-full overflow-hidden rounded-full bg-[#eef1f6]">
          <div className="h-full rounded-full bg-[var(--color-brand-600)]" style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
        </div>
      </div>
      <span className="w-8 shrink-0 text-right text-[12px] tnum text-[var(--color-ink-700)]">{value}</span>
      {hint && <span className="w-10 shrink-0 text-right text-[11px] tnum text-[var(--color-ink-400)]">{hint}</span>}
    </div>
  );
}

export function AnalyticsPage() {
  const { applications, analyses, jobs, interviews } = useData();

  const data = useMemo(() => {
    const delivered = applications.filter((a) => isDelivered(a.status));
    const replied = delivered.filter((a) => isReplied(a.status));
    const interviewed = delivered.filter((a) => isInterviewed(a.status));
    const offers = delivered.filter((a) => isOffer(a.status));

    const channels = new Map<string, { total: number; replied: number; interviewed: number; offers: number }>();
    delivered.forEach((a) => {
      const key = a.channel || '未填写';
      const c = channels.get(key) ?? { total: 0, replied: 0, interviewed: 0, offers: 0 };
      c.total += 1;
      if (isReplied(a.status)) c.replied += 1;
      if (isInterviewed(a.status)) c.interviewed += 1;
      if (isOffer(a.status)) c.offers += 1;
      channels.set(key, c);
    });

    // 每个岗位取最新分析
    const latest = new Map<string, number>();
    [...analyses].sort((a, b) => a.createdAt - b.createdAt).forEach((a) => latest.set(a.jobId, a.overall));
    const scores = Array.from(latest.values());
    const buckets = [
      { label: '80–100', min: 80, max: 101 },
      { label: '60–79', min: 60, max: 80 },
      { label: '40–59', min: 40, max: 60 },
      { label: '0–39', min: 0, max: 40 },
    ].map((b) => ({ ...b, count: scores.filter((s) => s >= b.min && s < b.max).length }));

    // 近 8 周投递趋势
    const weeks: { label: string; count: number }[] = [];
    const now = new Date();
    for (let i = 7; i >= 0; i--) {
      const start = new Date(now);
      start.setDate(now.getDate() - i * 7 - 6);
      start.setHours(0, 0, 0, 0);
      const end = new Date(now);
      end.setDate(now.getDate() - i * 7);
      end.setHours(23, 59, 59, 999);
      const count = delivered.filter((a) => {
        const d = new Date(a.appliedAt);
        return d >= start && d <= end;
      }).length;
      weeks.push({ label: `${start.getMonth() + 1}/${start.getDate()}`, count });
    }

    return {
      delivered: delivered.length,
      replied: replied.length,
      interviewed: interviewed.length,
      offers: offers.length,
      replyRate: delivered.length ? Math.round((replied.length / delivered.length) * 100) : 0,
      interviewRate: delivered.length ? Math.round((interviewed.length / delivered.length) * 100) : 0,
      offerRate: delivered.length ? Math.round((offers.length / delivered.length) * 100) : 0,
      channels: Array.from(channels.entries()).sort((a, b) => b[1].total - a[1].total),
      buckets,
      scores,
      avgScore: scores.length ? Math.round(scores.reduce((x, y) => x + y, 0) / scores.length) : 0,
      weeks,
      upcoming: interviews.filter((i) => new Date(i.at).getTime() >= Date.now() && i.result === '待面试').length,
      analyzedJobs: latest.size,
      totalJobs: jobs.length,
    };
  }, [applications, analyses, jobs, interviews]);

  const hasData = applications.length > 0 || analyses.length > 0;

  return (
    <div>
      <TopBar title="数据统计" subtitle="全部按真实记录计算，不含模拟数据" backTo="/" />

      {!hasData ? (
        <div className="card mt-4">
          <EmptyState
            icon={<BarChart3 size={28} />}
            title="还没有可统计的数据"
            desc="记录投递、做几次岗位匹配后，这里会显示真实的转化率"
          />
        </div>
      ) : (
        <div className="mt-3 space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Kpi label="总投递" value={data.delivered} sub={`${applications.length - data.delivered} 条待投递`} />
            <Kpi label="已回复" value={data.replied} sub={`回复率 ${data.replyRate}%`} />
            <Kpi label="面试" value={data.interviewed} sub={`面试率 ${data.interviewRate}%`} />
            <Kpi label="录用" value={data.offers} sub={`录用率 ${data.offerRate}%`} />
          </div>

          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">转化漏斗</h2>
            <div className="mt-2 space-y-2">
              {[
                { k: '已投递', v: data.delivered, p: 100 },
                { k: '已回复', v: data.replied, p: data.delivered ? (data.replied / data.delivered) * 100 : 0 },
                { k: '面试', v: data.interviewed, p: data.delivered ? (data.interviewed / data.delivered) * 100 : 0 },
                { k: '录用', v: data.offers, p: data.delivered ? (data.offers / data.delivered) * 100 : 0 },
              ].map((x) => (
                <div key={x.k} className="flex items-center gap-2">
                  <span className="w-12 shrink-0 text-[12px] text-[var(--color-ink-500)]">{x.k}</span>
                  <div className="flex-1">
                    <ProgressBar value={x.p} tone={x.k === '录用' ? 'ok' : 'brand'} />
                  </div>
                  <span className="w-8 shrink-0 text-right text-[12px] tnum">{x.v}</span>
                  <span className="w-10 shrink-0 text-right text-[11px] tnum text-[var(--color-ink-400)]">{Math.round(x.p)}%</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
              回复率 = 已回复及以上状态 / 已投递；面试率 = 面试及录用 / 已投递。待投递不计入分母。
            </p>
          </section>

          <section className="card px-4 py-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">匹配度分布</h2>
              <span className="text-[11.5px] text-[var(--color-ink-400)]">
                {data.analyzedJobs}/{data.totalJobs} 个岗位已分析 · 平均 {data.avgScore}
              </span>
            </div>
            {data.scores.length === 0 ? (
              <p className="mt-2 text-[13px] text-[var(--color-ink-500)]">还没有匹配分析记录。</p>
            ) : (
              <div className="mt-2">
                {data.buckets.map((b) => (
                  <Bar key={b.label} label={b.label} value={b.count} max={Math.max(...data.buckets.map((x) => x.count), 1)} />
                ))}
              </div>
            )}
          </section>

          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">渠道效果</h2>
            {data.channels.length === 0 ? (
              <p className="mt-2 text-[13px] text-[var(--color-ink-500)]">还没有投递渠道数据。</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[380px] text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[var(--color-line)] text-left text-[11.5px] text-[var(--color-ink-500)]">
                      <th className="py-1.5 font-medium">渠道</th>
                      <th className="py-1.5 text-right font-medium">投递</th>
                      <th className="py-1.5 text-right font-medium">回复</th>
                      <th className="py-1.5 text-right font-medium">面试</th>
                      <th className="py-1.5 text-right font-medium">回复率</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.channels.map(([name, c]) => (
                      <tr key={name} className="border-b border-[var(--color-line)] last:border-0">
                        <td className="py-2">{name}</td>
                        <td className="py-2 text-right tnum">{c.total}</td>
                        <td className="py-2 text-right tnum">{c.replied}</td>
                        <td className="py-2 text-right tnum">{c.interviewed}</td>
                        <td className="py-2 text-right tnum">{c.total ? Math.round((c.replied / c.total) * 100) : 0}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">近 8 周投递</h2>
            <div className="mt-3 flex h-[92px] items-end gap-1.5">
              {data.weeks.map((w) => {
                const max = Math.max(...data.weeks.map((x) => x.count), 1);
                return (
                  <div key={w.label} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] tnum text-[var(--color-ink-500)]">{w.count || ''}</span>
                    <div
                      className="w-full rounded-t-[3px] bg-[var(--color-brand-500)]"
                      style={{ height: `${Math.max(2, (w.count / max) * 64)}px`, opacity: w.count ? 1 : 0.25 }}
                    />
                    <span className="text-[9.5px] text-[var(--color-ink-400)]">{w.label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <p className="px-1 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
            统计口径固定为「已投递及之后的状态」，因此修改状态会实时影响所有比率。待面试 {data.upcoming} 场。
          </p>
        </div>
      )}
    </div>
  );
}
