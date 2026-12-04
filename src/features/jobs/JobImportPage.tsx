import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckSquare, ClipboardPaste, Layers, Scissors, Square, Sparkles } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, Field, TextArea, cx } from '@/components/ui';
import { buildJob, parseJobBlock, splitJobBlocks } from '@/services/jd';
import { aiParseJDs, getAIStatus } from '@/services/ai';
import { toast } from '@/stores/ui';
import type { Job } from '@/types';

interface Row {
  job: Job;
  selected: boolean;
  duplicate: boolean;
}

export function JobImportPage() {
  const navigate = useNavigate();
  const { jobs, upsertMany } = useData();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiUsed, setAiUsed] = useState(false);

  const existingKeys = useMemo(() => new Set(jobs.map((j) => j.dedupeKey)), [jobs]);

  const toRows = (parsed: Partial<Job>[]): Row[] => {
    const seen = new Set<string>();
    return parsed.map((p) => {
      const job = buildJob(p, '批量导入');
      const dup = existingKeys.has(job.dedupeKey) || seen.has(job.dedupeKey);
      seen.add(job.dedupeKey);
      return { job, selected: !dup, duplicate: dup };
    });
  };

  const splitLocal = () => {
    const blocks = splitJobBlocks(text);
    if (!blocks.length) {
      toast('没有识别到岗位文本', 'error');
      return;
    }
    setRows(toRows(blocks.map((b) => parseJobBlock(b))));
    setAiUsed(false);
    toast(`识别到 ${blocks.length} 个岗位，请核对`, 'ok');
  };

  const splitAI = async () => {
    if (text.trim().length < 20) {
      toast('请先粘贴岗位文本', 'error');
      return;
    }
    setBusy(true);
    try {
      const status = await getAIStatus();
      if (!status.configured) {
        toast('AI 未配置，改用本地拆分', 'error');
        splitLocal();
        return;
      }
      const { jobs: parsed } = await aiParseJDs(text);
      if (!parsed.length) {
        toast('AI 没有识别到岗位，请检查文本', 'error');
        return;
      }
      setRows(toRows(parsed));
      setAiUsed(true);
      toast(`AI 识别到 ${parsed.length} 个岗位`, 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'AI 解析失败', 'error');
    } finally {
      setBusy(false);
    }
  };

  const selected = rows?.filter((r) => r.selected) ?? [];

  const doImport = async (thenBatch: boolean) => {
    if (!selected.length) {
      toast('请至少选择一个岗位', 'error');
      return;
    }
    await upsertMany('jobs', selected.map((r) => r.job));
    toast(`已导入 ${selected.length} 个岗位`, 'ok');
    if (thenBatch) {
      navigate(`/batch/new?jobs=${selected.map((r) => r.job.id).join(',')}`);
    } else {
      navigate('/jobs', { replace: true });
    }
  };

  return (
    <div>
      <TopBar title="批量导入岗位" subtitle="一次可导入 10–30 个岗位" backTo="/jobs" />

      {!rows && (
        <div className="mt-3 space-y-3">
          <section className="card px-4 py-3.5">
            <Field
              label="粘贴岗位文本"
              hint="用 --- 或 === 分隔多个岗位；也支持「公司：xxx」作为新岗位开头"
            >
              <TextArea
                value={text}
                onChange={setText}
                rows={14}
                placeholder={'公司：A 公司\n岗位：后端工程师\n城市：深圳\n薪资：25-40K\n\n岗位职责：\n1. …\n\n任职要求：\n1. …\n\n---\n\n公司：B 公司\n岗位：数据工程师\n…'}
              />
            </Field>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary flex-1" onClick={splitLocal} disabled={busy}>
                <ClipboardPaste size={16} /> 本地拆分
              </button>
              <button type="button" className="btn btn-primary flex-1" onClick={splitAI} disabled={busy}>
                <Sparkles size={16} /> {busy ? '识别中…' : 'AI 拆分'}
              </button>
            </div>
          </section>

          <button type="button" className="btn btn-secondary w-full" onClick={() => navigate('/me/clip')}>
            <Scissors size={16} /> 用「JD 剪藏」在招聘网站一键入库
          </button>

          <div className="rounded-[10px] border border-[var(--color-line)] bg-white px-4 py-3 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
            <p className="mb-1 font-medium text-[var(--color-ink-700)]">为什么不自动抓取招聘网站？</p>
            招聘平台普遍有登录限制与反爬策略，自动抓取既不稳定也可能违反平台协议。JobPilot 只处理你主动复制或导入的公开文本，不登录、不控制任何招聘账号。
          </div>
        </div>
      )}

      {rows && (
        <div className="mt-3 space-y-3">
          <div className="flex items-center gap-2">
            <Badge tone={aiUsed ? 'brand' : 'neutral'}>{aiUsed ? 'AI 拆分' : '本地拆分'}</Badge>
            <span className="text-[12.5px] text-[var(--color-ink-500)]">
              共 {rows.length} 个，已选 {selected.length} 个
            </span>
            <button
              type="button"
              className="ml-auto text-[12.5px] text-[var(--color-brand-600)]"
              onClick={() => setRows(rows.map((r) => ({ ...r, selected: !r.selected })))}
            >
              全选/反选
            </button>
          </div>

          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={r.job.id} className={cx('card px-3.5 py-3', r.selected && 'border-[var(--color-brand-500)]')}>
                <button
                  type="button"
                  className="flex w-full items-start gap-2.5 text-left"
                  onClick={() => setRows(rows.map((x, idx) => (idx === i ? { ...x, selected: !x.selected } : x)))}
                >
                  <span className="mt-0.5 shrink-0 text-[var(--color-brand-600)]">
                    {r.selected ? <CheckSquare size={18} /> : <Square size={18} className="text-[var(--color-ink-400)]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[14.5px] font-medium">{r.job.title}</span>
                      {r.duplicate && <Badge tone="warn">疑似重复</Badge>}
                    </span>
                    <span className="mt-0.5 block text-[12px] text-[var(--color-ink-500)]">
                      {[r.job.company || '未识别公司', r.job.city, r.job.salary].filter(Boolean).join(' · ')}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-[12px] leading-relaxed text-[var(--color-ink-400)]">
                      {r.job.requirements || r.job.duties || '未识别到职责/要求，可导入后补充'}
                    </span>
                  </span>
                </button>
              </div>
            ))}
          </div>

          {rows.some((r) => r.duplicate) && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#f3e0c2] bg-[var(--color-warn-50)] px-3 py-2 text-[12.5px] text-[var(--color-warn-600)]">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              疑似重复的岗位默认不勾选。若确实是新岗位（例如不同团队同名岗位），可手动勾选。
            </div>
          )}

          <div className="space-y-2 pb-2">
            <button type="button" className="btn btn-primary w-full" onClick={() => void doImport(true)}>
              <Layers size={16} /> 导入并创建批量分析任务
            </button>
            <button type="button" className="btn btn-secondary w-full" onClick={() => void doImport(false)}>
              仅导入岗位
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={() => setRows(null)}>
              返回修改文本
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
