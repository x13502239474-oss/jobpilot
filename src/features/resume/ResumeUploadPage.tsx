import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, FileText, Loader2, Sparkles, Upload } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, Field, TextArea, TextInput, cx } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import { extractAnyText } from '@/services/fileText';
import { parseResumeText, type ParsedResume } from '@/services/resumeParse';
import { aiParseResume, getAIStatus, AIUnavailableError } from '@/services/ai';
import { putOne } from '@/db/idb';
import { uid, fmtSize } from '@/services/utils';
import { toast } from '@/stores/ui';
import { DEFAULT_SECTION_ORDER } from '@/services/defaults';
import type { Resume, ResumeFile } from '@/types';

type Step = 'pick' | 'extracting' | 'review';

export function ResumeUploadPage() {
  const navigate = useNavigate();
  const upsert = useData((s) => s.upsert);
  const saveProfile = useData((s) => s.saveProfile);
  const profile = useData((s) => s.profile);
  const fileRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<Step>('pick');
  const [file, setFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState<ParsedResume | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [mode, setMode] = useState<'ai' | 'local'>('local');
  const [warning, setWarning] = useState<string | undefined>();
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const runParse = async (text: string, sourceFile?: File) => {
    setError(null);
    setStep('extracting');
    try {
      const status = await getAIStatus();
      let result: ParsedResume;
      let usedMode: 'ai' | 'local' = 'local';
      if (status.configured) {
        try {
          const ai = await aiParseResume(text);
          result = {
            content: ai.content,
            notes: ai.notes,
            rawText: text,
          };
          usedMode = 'ai';
        } catch (e) {
          if (!(e instanceof AIUnavailableError)) {
            toast(e instanceof Error ? `AI 解析失败，已改用本地规则：${e.message}` : 'AI 解析失败，已改用本地规则', 'error');
          }
          result = parseResumeText(text);
        }
      } else {
        result = parseResumeText(text);
      }
      setParsed(result);
      setNotes(result.notes);
      setMode(usedMode);
      setRawText(text);
      setFile(sourceFile ?? null);
      setStep('review');
    } catch (e) {
      setError(e instanceof Error ? e.message : '解析失败');
      setStep('pick');
    }
  };

  const onPick = async (f: File) => {
    setWarning(undefined);
    setStep('extracting');
    try {
      const res = await extractAnyText(f);
      if (!res.text || res.text.replace(/\s/g, '').length < 30) {
        setError('没能从文件中提取到有效文字。如果是扫描件，请改用手动粘贴或填写。');
        setStep('pick');
        return;
      }
      if (res.warning) setWarning(res.warning);
      await runParse(res.text, f);
    } catch (e) {
      setError(e instanceof Error ? e.message : '文件读取失败');
      setStep('pick');
    }
  };

  const confirm = async () => {
    if (!parsed) return;
    const ts = Date.now();
    const resumeId = uid('res');
    const name = parsed.content.basics.name || profile.basics.name || '未命名';
    const resume: Resume = {
      id: resumeId,
      title: `${name}-上传解析-${new Date().toLocaleDateString('zh-CN').replace(/\//g, '.')}`,
      template: 'classic',
      content: { ...parsed.content, sectionOrder: [...DEFAULT_SECTION_ORDER] },
      source: 'upload',
      createdAt: ts,
      updatedAt: ts,
    };
    await upsert('resumes', resume);

    if (file) {
      const rf: ResumeFile = {
        id: uid('file'),
        resumeId,
        name: file.name,
        size: file.size,
        mime: file.type,
        blob: file,
        createdAt: ts,
        updatedAt: ts,
      };
      await putOne('resumeFiles', rf);
      await upsert('resumes', { ...resume, fileId: rf.id });
    }

    toast('解析结果已保存为简历', 'ok');
    navigate(`/resumes/${resumeId}`, { replace: true });
  };

  const mergeToProfile = async () => {
    if (!parsed) return;
    await saveProfile({
      ...profile,
      basics: { ...profile.basics, ...parsed.content.basics },
      educations: parsed.content.educations,
      works: parsed.content.works,
      projects: parsed.content.projects,
      updatedAt: Date.now(),
    });
    toast('已写入个人档案', 'ok');
  };

  const updateBasics = (patch: Partial<ParsedResume['content']['basics']>) => {
    if (!parsed) return;
    setParsed({ ...parsed, content: { ...parsed.content, basics: { ...parsed.content.basics, ...patch } } });
  };

  return (
    <div>
      <TopBar title="上传并解析简历" subtitle="支持 PDF / DOCX / TXT" backTo="/resumes" />

      {step === 'pick' && (
        <div className="mt-4 space-y-3">
          <div
            className="rounded-[12px] border border-dashed border-[var(--color-line-strong)] bg-white px-5 py-8 text-center"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void onPick(f);
            }}
          >
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-brand-50)] text-[var(--color-brand-600)]">
              <Upload size={20} />
            </div>
            <p className="text-[15px] font-medium">选择简历文件</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
              从「文件」或微信/钉钉保存的 PDF、Word 中选择
              <br />
              解析结果会先给你确认，不会直接覆盖档案
            </p>
            <button type="button" className="btn btn-primary mt-4 w-full sm:w-auto sm:px-6" onClick={() => fileRef.current?.click()}>
              选择文件
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,application/pdf,text/plain"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onPick(f);
                e.target.value = '';
              }}
            />
          </div>

          <button type="button" className="btn btn-secondary w-full" onClick={() => setPasting(true)}>
            <FileText size={16} /> 没有文件？直接粘贴简历文本
          </button>

          {error && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#f3d2d2] bg-[var(--color-danger-50)] px-3 py-2.5 text-[13px] text-[var(--color-danger-600)]">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="rounded-[10px] border border-[var(--color-line)] bg-white px-4 py-3 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
            <p className="mb-1 font-medium text-[var(--color-ink-700)]">说明</p>
            扫描件 / 图片型 PDF 无法提取文字，请改用 DOCX 或手动粘贴。解析出的内容会以「上传解析」为来源单独保存为一份简历，只有你点击「写入个人档案」才会合并进档案。
          </div>
        </div>
      )}

      {step === 'extracting' && (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Loader2 size={26} className="animate-spin text-[var(--color-brand-600)]" />
          <p className="mt-3 text-[14px]">正在读取并解析简历…</p>
          <p className="mt-1 text-[12px] text-[var(--color-ink-500)]">大文件可能需要几秒钟</p>
        </div>
      )}

      {step === 'review' && parsed && (
        <div className="mt-3 space-y-3">
          <div className="flex items-center gap-2">
            <Badge tone={mode === 'ai' ? 'brand' : 'neutral'}>
              {mode === 'ai' ? (
                <>
                  <Sparkles size={11} /> AI 结构化
                </>
              ) : (
                '本地规则解析'
              )}
            </Badge>
            {file && <span className="text-[12px] text-[var(--color-ink-500)]">{file.name} · {fmtSize(file.size)}</span>}
          </div>

          {warning && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[#f3e0c2] bg-[var(--color-warn-50)] px-3 py-2 text-[12.5px] text-[var(--color-warn-600)]">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" /> {warning}
            </div>
          )}

          {mode === 'local' && (
            <div className="rounded-[10px] border border-[var(--color-line)] bg-[#fbfcfe] px-3 py-2 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
              当前使用本地规则解析（未调用大模型）。规则解析对排版复杂的中文简历会有误差，请逐项核对后再保存。
            </div>
          )}

          <section className="card px-4 py-3.5">
            <h2 className="mb-2 text-[13px] font-semibold text-[var(--color-ink-500)]">基本信息（可修改）</h2>
            <div className="grid grid-cols-2 gap-3">
              <Field label="姓名">
                <TextInput value={parsed.content.basics.name} onChange={(v) => updateBasics({ name: v })} />
              </Field>
              <Field label="手机号">
                <TextInput value={parsed.content.basics.phone} onChange={(v) => updateBasics({ phone: v })} inputMode="tel" />
              </Field>
              <Field label="邮箱">
                <TextInput value={parsed.content.basics.email} onChange={(v) => updateBasics({ email: v })} inputMode="email" />
              </Field>
              <Field label="城市">
                <TextInput value={parsed.content.basics.city} onChange={(v) => updateBasics({ city: v })} />
              </Field>
            </div>
            <Field label="一句话定位">
              <TextInput value={parsed.content.basics.headline} onChange={(v) => updateBasics({ headline: v })} />
            </Field>
          </section>

          <section className="card px-4 py-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">解析结果</h2>
              <span className="text-[12px] text-[var(--color-ink-400)]">
                工作 {parsed.content.works.length} · 教育 {parsed.content.educations.length} · 项目 {parsed.content.projects.length}
              </span>
            </div>
            <div className="mt-2 space-y-2">
              {parsed.content.works.map((w) => (
                <div key={w.id} className="rounded-[8px] bg-[#f8fafc] px-3 py-2">
                  <p className="text-[13.5px] font-medium">{w.company} {w.title && <span className="font-normal text-[var(--color-ink-500)]">· {w.title}</span>}</p>
                  <p className="text-[11.5px] text-[var(--color-ink-400)] tnum">{w.start} – {w.current ? '至今' : w.end}</p>
                </div>
              ))}
              {parsed.content.educations.map((e) => (
                <div key={e.id} className="rounded-[8px] bg-[#f8fafc] px-3 py-2">
                  <p className="text-[13.5px] font-medium">{e.school}</p>
                  <p className="text-[11.5px] text-[var(--color-ink-400)]">{[e.degree, e.major, `${e.start}–${e.end}`].filter(Boolean).join(' · ')}</p>
                </div>
              ))}
              {parsed.content.projects.map((p) => (
                <div key={p.id} className="rounded-[8px] bg-[#f8fafc] px-3 py-2">
                  <p className="text-[13.5px] font-medium">{p.name}</p>
                  <p className="text-[11.5px] text-[var(--color-ink-400)]">{[p.role, [p.start, p.end].filter(Boolean).join('–')].filter(Boolean).join(' · ')}</p>
                </div>
              ))}
              {!parsed.content.works.length && !parsed.content.educations.length && !parsed.content.projects.length && (
                <p className="text-[13px] text-[var(--color-ink-500)]">没有识别到结构化经历，保存后可在编辑器里手动补充。</p>
              )}
            </div>
            {notes.length > 0 && (
              <ul className="mt-2 list-disc pl-4 text-[12px] text-[var(--color-warn-600)]">
                {notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            <details className="mt-2">
              <summary className="cursor-pointer text-[12px] text-[var(--color-ink-500)]">查看提取的原始文本（{rawText.length} 字）</summary>
              <pre className="mt-1.5 max-h-56 overflow-auto whitespace-pre-wrap rounded-[8px] bg-[#f8fafc] p-2 text-[11.5px] leading-relaxed text-[var(--color-ink-700)]">
                {rawText.slice(0, 4000)}
              </pre>
            </details>
          </section>

          <div className="space-y-2 pb-2">
            <button type="button" className="btn btn-primary w-full" onClick={confirm}>
              确认，保存为简历 <ArrowRight size={16} />
            </button>
            <button type="button" className="btn btn-secondary w-full" onClick={mergeToProfile}>
              同时写入个人档案
            </button>
            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={() => {
                setStep('pick');
                setParsed(null);
                setFile(null);
              }}
            >
              重新选择文件
            </button>
          </div>
        </div>
      )}

      <Sheet
        open={pasting}
        onClose={() => setPasting(false)}
        title="粘贴简历文本"
        desc="从 Word / 网页复制正文，保留换行效果更好"
        footer={
          <button
            type="button"
            className={cx('btn btn-primary w-full')}
            onClick={async () => {
              const text = pasteText.trim();
              if (text.length < 30) {
                toast('内容太短，请粘贴完整简历', 'error');
                return;
              }
              setPasting(false);
              await runParse(text);
            }}
          >
            开始解析
          </button>
        }
      >
        <TextArea value={pasteText} onChange={setPasteText} rows={12} placeholder="粘贴简历全文…" />
      </Sheet>
    </div>
  );
}
