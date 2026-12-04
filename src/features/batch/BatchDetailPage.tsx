import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ProgressBar, ScoreDot, Spinner, cx } from '@/components/ui';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { runTailor } from '@/services/analysis';
import { localCoverLetter, batchMarkdown } from '@/services/tailor';
import { toast } from '@/stores/ui';
import { fmtDateTime } from '@/services/utils';
import type { BatchItem, BatchItemStatus } from '@/types';

const STATUS_META: Record<BatchItemStatus, { text: string; tone: 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' }> = {
  pending: { text: '待分析', tone: 'neutral' },
  analyzing: { text: '分析中', tone: 'brand' },
  analyzed: { text: '待审核', tone: 'warn' },
  reviewed: { text: '已审核', tone: 'ok' },
  exported: { text: '已导出', tone: 'ok' },
  failed: { text: '失败', tone: 'danger' },
};

export function BatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const batch = useData((s) => s.batches.find((b) => b.id === id));
  // 注意：选择器必须返回稳定引用，filter 放到 useMemo 里，否则 zustand v5 会无限重渲染
  const allItems = useData((s) => s.batchItems);
  const items = useMemo(() => allItems.filter((i) => i.batchId === id), [allItems, id]);
  const jobs = useData((s) => s.jobs);
  const resumes = useData((s) => s.resumes);
  const analyses = useData((s) => s.analyses);
  const upsert = useData((s) => s.upsert);

  const [running, setRunning] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const [detail, setDetail] = useState<BatchItem | null>(null);
  const [retryConfirm, setRetryConfirm] = useState(false);
  const [exporting, setExporting] = useState(false);
  const cancelRef = useRef(false);
  const runningRef = useRef(false);
  const startedRef = useRef(false);

  const stats = useMemo(() => {
    const total = items.length;
    const analyzed = items.filter((i) => ['analyzed', 'reviewed', 'exported'].includes(i.status)).length;
    const reviewed = items.filter((i) => ['reviewed', 'exported'].includes(i.status)).length;
    const exported = items.filter((i) => i.status === 'exported').length;
    const failed = items.filter((i) => i.status === 'failed').length;
    return { total, analyzed, reviewed, exported, failed };
  }, [items]);

  const updateItem = async (itemId: string, patch: Partial<BatchItem>) => {
    const cur = useData.getState().batchItems.find((i) => i.id === itemId);
    if (!cur) return;
    await useData.getState().upsert('batchItems', { ...cur, ...patch, updatedAt: Date.now() });
  };

  const run = async (onlyIds?: string[]) => {
    if (runningRef.current || !batch) return;
    runningRef.current = true;
    cancelRef.current = false;
    setRunning(true);

    const base = resumes.find((r) => r.id === batch.resumeId);
    if (!base) {
      toast('基准简历已删除，无法继续', 'error');
      runningRef.current = false;
      setRunning(false);
      return;
    }

    await upsert('batches', { ...batch, status: 'running', updatedAt: Date.now() });

    const queue = useData
      .getState()
      .batchItems.filter(
        (i) =>
          i.batchId === batch.id &&
          (onlyIds ? onlyIds.includes(i.id) : i.status === 'pending' || i.status === 'failed'),
      );

    for (const item of queue) {
      if (cancelRef.current) break;
      const job = useData.getState().jobs.find((j) => j.id === item.jobId);
      if (!job) {
        await updateItem(item.id, { status: 'failed', error: '岗位已被删除' });
        continue;
      }
      setCurrent(item.id);
      await updateItem(item.id, { status: 'analyzing', attempts: item.attempts + 1, error: undefined });
      try {
        const out = await runTailor(job, base, batch.mode === 'ai');
        const cover = out.coverLetter ?? localCoverLetter(job, out.resume);
        await updateItem(item.id, {
          status: 'analyzed',
          analysisId: out.analysis.id,
          resumeId: out.resume.id,
          coverLetter: cover,
          selfIntro: out.selfIntro,
          diffSummary: out.diff,
          error: undefined,
        });
        if (out.fallbackReason) toast(out.fallbackReason, 'error');
      } catch (e) {
        await updateItem(item.id, {
          status: 'failed',
          error: e instanceof Error ? e.message : '处理失败',
        });
      }
      // 让 UI 有机会刷新
      await new Promise((r) => setTimeout(r, 60));
    }

    setCurrent(null);
    const latest = useData.getState().batches.find((b) => b.id === batch.id);
    if (latest) {
      const remaining = useData.getState().batchItems.filter((i) => i.batchId === batch.id && (i.status === 'pending' || i.status === 'analyzing'));
      await upsert('batches', {
        ...latest,
        status: cancelRef.current ? 'paused' : remaining.length ? 'paused' : 'done',
        updatedAt: Date.now(),
      });
    }
    runningRef.current = false;
    setRunning(false);
    if (!cancelRef.current) toast('批量处理完成', 'ok');
  };

  useEffect(() => {
    if (startedRef.current) return;
    if (params.get('autostart') === '1' && batch?.status === 'draft' && items.length) {
      startedRef.current = true;
      void run();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batch?.id, items.length]);

  useEffect(() => () => {
    cancelRef.current = true;
  }, []);

  if (!batch) {
    return (
      <div>
        <TopBar title="任务不存在" backTo="/batch" />
        <div className="card mt-4">
          <EmptyState title="这个批量任务可能已被删除" />
        </div>
      </div>
    );
  }

  const itemDetail = detail ? items.find((i) => i.id === detail.id) ?? detail : null;
  const detailJob = itemDetail ? jobs.find((j) => j.id === itemDetail.jobId) : null;
  const detailAnalysis = itemDetail?.analysisId ? analyses.find((a) => a.id === itemDetail.analysisId) : null;
  const detailResume = itemDetail?.resumeId ? resumes.find((r) => r.id === itemDetail.resumeId) : null;

  const exportAll = async () => {
    const ready = items.filter((i) => i.status === 'reviewed' || i.status === 'exported');
    if (!ready.length) {
      toast('请先审核通过至少一份简历', 'error');
      return;
    }
    setExporting(true);
    try {
      const md = batchMarkdown(batch, ready, jobs, resumes, analyses);
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${batch.name.replace(/[\\/:*?"<>|]/g, '_')}.md`;
      a.click();
      URL.revokeObjectURL(url);
      for (const it of ready) {
        if (it.status === 'reviewed') await updateItem(it.id, { status: 'exported' });
      }
      toast(`已导出 ${ready.length} 份简历（Markdown，可再转 PDF）`, 'ok');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <TopBar
        title={batch.name}
        subtitle={`${batch.mode === 'ai' ? 'AI 处理' : '本地规则'} · ${fmtDateTime(batch.createdAt)}`}
        backTo="/batch"
        right={
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => void exportAll()} disabled={exporting}>
            <Download size={14} /> 导出
          </button>
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <ProgressBar value={stats.total ? (stats.analyzed / stats.total) * 100 : 0} />
            </div>
            <span className="shrink-0 text-[13px] tnum font-medium">
              {stats.analyzed}/{stats.total}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="warn">待审核 {stats.analyzed - stats.reviewed}</Badge>
            <Badge tone="ok">已审核 {stats.reviewed}</Badge>
            <Badge>已导出 {stats.exported}</Badge>
            {stats.failed > 0 && <Badge tone="danger">失败 {stats.failed}</Badge>}
          </div>

          <div className="mt-3 flex gap-2">
            {!running ? (
              <button
                type="button"
                className="btn btn-primary flex-1"
                onClick={() => void run()}
                disabled={stats.total === 0 || stats.analyzed === stats.total}
              >
                <Play size={16} />
                {stats.analyzed === 0 ? '开始处理' : stats.analyzed === stats.total ? '全部完成' : '继续处理'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary flex-1"
                onClick={() => {
                  cancelRef.current = true;
                  toast('将在当前岗位处理完后暂停', 'info');
                }}
              >
                <Pause size={16} /> 暂停
              </button>
            )}
            <button type="button" className="btn btn-secondary px-3" onClick={() => setRetryConfirm(true)} disabled={running}>
              <RotateCcw size={16} /> 重试失败
            </button>
          </div>
          {running && (
            <p className="mt-2 text-[12px] text-[var(--color-ink-500)]">
              <Spinner size={12} /> 正在逐个处理，可离开页面，回来后可继续未完成的部分。
            </p>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">岗位清单</h2>
            <span className="text-[11.5px] text-[var(--color-ink-400)]">点击查看详情 / 审核</span>
          </div>
          <div className="hairline-list">
            {items.map((it, idx) => {
              const job = jobs.find((j) => j.id === it.jobId);
              const ana = it.analysisId ? analyses.find((a) => a.id === it.analysisId) : null;
              const resume = it.resumeId ? resumes.find((r) => r.id === it.resumeId) : null;
              const meta = STATUS_META[it.status];
              return (
                <button key={it.id} type="button" className="row-tap" onClick={() => setDetail(it)}>
                  <span className="w-5 shrink-0 text-[11.5px] tnum text-[var(--color-ink-400)]">{idx + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[14px]">{job?.title ?? '岗位已删除'}</span>
                      {current === it.id && <Spinner size={11} />}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[var(--color-ink-500)]">
                      <span className="truncate">{job?.company || '—'}</span>
                      <span>·</span>
                      <span className="shrink-0">{meta.text}</span>
                      {resume && (
                        <>
                          <span>·</span>
                          <FileText size={11} className="shrink-0" />
                          <span className="max-w-[150px] truncate">{resume.title}</span>
                        </>
                      )}
                    </span>
                  </span>
                  {ana ? <ScoreDot score={ana.overall} /> : <Badge tone={meta.tone}>{meta.text}</Badge>}
                </button>
              );
            })}
            {items.length === 0 && <div className="px-4 py-6 text-[13px] text-[var(--color-ink-500)]">任务里没有岗位</div>}
          </div>
        </section>

        <p className="px-1 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
          导出的 Markdown 包含每份简历全文、匹配分析与求职信，可直接投递或在浏览器中打印为 PDF。逐份 PDF 请在简历预览页导出。
        </p>
      </div>

      {/* 任务详情 */}
      <Sheet
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        title={detailJob?.title ?? '岗位详情'}
        desc={detailJob ? `${detailJob.company} · ${detailJob.city}` : undefined}
        full
      >
        {itemDetail && (
          <div className="space-y-3 pb-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={STATUS_META[itemDetail.status].tone}>{STATUS_META[itemDetail.status].text}</Badge>
              {detailAnalysis && <Badge tone="brand">匹配 {detailAnalysis.overall}</Badge>}
              {itemDetail.attempts > 1 && <Badge tone="warn">已尝试 {itemDetail.attempts} 次</Badge>}
            </div>

            {itemDetail.error && (
              <div className="flex items-start gap-2 rounded-[10px] border border-[#f3d2d2] bg-[var(--color-danger-50)] px-3 py-2 text-[12.5px] text-[var(--color-danger-600)]">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>失败原因：{itemDetail.error}</span>
              </div>
            )}

            {detailAnalysis && (
              <section className="card px-3.5 py-3">
                <h3 className="text-[13px] font-medium text-[var(--color-ink-500)]">匹配结果</h3>
                <div className="mt-1.5 grid grid-cols-2 gap-y-1 text-[12.5px]">
                  <span className="text-[var(--color-ink-500)]">技能 {detailAnalysis.skillScore}</span>
                  <span className="text-[var(--color-ink-500)]">经验 {detailAnalysis.experienceScore}</span>
                  <span className="text-[var(--color-ink-500)]">学历 {detailAnalysis.educationScore}</span>
                  <span className="text-[var(--color-ink-500)]">职责 {detailAnalysis.dutyScore}</span>
                </div>
                <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">{detailAnalysis.applyAdvice}</p>
              </section>
            )}

            {itemDetail.diffSummary && itemDetail.diffSummary.length > 0 && (
              <section className="card px-3.5 py-3">
                <h3 className="text-[13px] font-medium text-[var(--color-ink-500)]">本次定制改了什么</h3>
                <ul className="mt-1.5 space-y-1">
                  {itemDetail.diffSummary.map((d, i) => (
                    <li key={i} className="flex gap-1.5 text-[12.5px] leading-relaxed">
                      <CheckCircle2 size={13} className="mt-[3px] shrink-0 text-[var(--color-ok-600)]" />
                      {d}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {itemDetail.coverLetter && (
              <section className="card px-3.5 py-3">
                <h3 className="text-[13px] font-medium text-[var(--color-ink-500)]">求职信</h3>
                <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed">{itemDetail.coverLetter}</p>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary mt-2"
                  onClick={() => {
                    void navigator.clipboard.writeText(itemDetail.coverLetter ?? '');
                    toast('已复制', 'ok');
                  }}
                >
                  复制
                </button>
              </section>
            )}

            {itemDetail.selfIntro && (
              <section className="card px-3.5 py-3">
                <h3 className="text-[13px] font-medium text-[var(--color-ink-500)]">自我介绍口语稿</h3>
                <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed">{itemDetail.selfIntro}</p>
              </section>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setDetail(null);
                  navigate(`/jobs/${itemDetail.jobId}`);
                }}
              >
                查看岗位
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={!detailResume}
                onClick={() => detailResume && navigate(`/resumes/${detailResume.id}`)}
              >
                <FileText size={15} /> 打开简历
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={running}
                onClick={async () => {
                  await updateItem(itemDetail.id, { status: 'pending', error: undefined });
                  setDetail(null);
                  void run([itemDetail.id]);
                }}
              >
                <RefreshCw size={15} /> 重新生成
              </button>
              {['analyzed', 'reviewed'].includes(itemDetail.status) ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    await updateItem(itemDetail.id, { status: 'reviewed' });
                    setDetail(null);
                    toast('已审核通过', 'ok');
                  }}
                >
                  <CheckCircle2 size={15} /> 审核通过
                </button>
              ) : itemDetail.status === 'exported' ? (
                <button type="button" className="btn btn-primary" disabled>
                  <CheckCircle2 size={15} /> 已导出
                </button>
              ) : (
                <button type="button" className="btn btn-secondary" onClick={() => setDetail(null)}>
                  返回列表
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-ghost w-full text-[var(--color-danger-600)]"
              onClick={async () => {
                await updateItem(itemDetail.id, { status: 'failed', error: '用户标记为不投递' });
                setDetail(null);
              }}
            >
              <XCircle size={15} /> 标记为不投递
            </button>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={retryConfirm}
        title="重试所有失败项？"
        desc={`当前有 ${stats.failed} 个失败项，将重新逐个处理。已完成的项目不会重复处理。`}
        confirmText="开始重试"
        onCancel={() => setRetryConfirm(false)}
        onConfirm={() => {
          setRetryConfirm(false);
          const failed = items.filter((i) => i.status === 'failed').map((i) => i.id);
          if (!failed.length) {
            toast('没有失败项', 'info');
            return;
          }
          void run(failed);
        }}
      />

      <div className={cx('action-bar lg:hidden', !items.length && 'hidden')}>
        <button type="button" className="btn btn-primary w-full" onClick={() => void exportAll()} disabled={exporting || stats.reviewed === 0}>
          <Download size={16} /> 导出已审核（{stats.reviewed}）
        </button>
      </div>
    </div>
  );
}
