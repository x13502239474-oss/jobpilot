import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, FileDown, Info, Printer } from 'lucide-react';
import { useData } from '@/stores/data';
import { ResumePaper } from './ResumePaper';
import { EmptyState } from '@/components/ui';
import { Sheet } from '@/components/Sheet';

export function ResumePreviewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const resume = useData((s) => s.resumes.find((r) => r.id === id));
  const [tip, setTip] = useState(false);

  if (!resume) {
    return (
      <div className="p-4">
        <EmptyState title="简历不存在或已删除" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/resumes')}>返回列表</button>} />
      </div>
    );
  }

  const doPrint = () => window.print();

  return (
    <div className="min-h-[100dvh] bg-[#eef1f6]">
      <header className="no-print sticky-header" style={{ paddingTop: 'var(--safe-top)' }}>
        <div className="mx-auto flex h-[52px] w-full max-w-[var(--page-max)] items-center gap-1 overflow-hidden px-2">
          <button
            type="button"
            onClick={() => {
              const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
              if (idx > 0) navigate(-1);
              else navigate(`/resumes/${resume.id}`, { replace: true });
            }}
            aria-label="返回"
            className="-ml-1 flex h-11 w-11 items-center justify-center rounded-full text-[var(--color-ink-700)]"
          >
            <ChevronLeft size={24} />
          </button>
          <div className="min-w-0 flex-1 pl-1">
            <p className="truncate text-[15.5px] font-semibold">{resume.title}</p>
            <p className="text-[11.5px] text-[var(--color-ink-500)]">预览 · A4 纸张</p>
          </div>
          <button type="button" className="btn btn-sm btn-secondary hidden shrink-0 sm:inline-flex" onClick={() => setTip(true)} aria-label="导出说明">
            <Info size={15} />
          </button>
          <button type="button" className="btn btn-sm btn-primary ml-1 shrink-0 px-2.5" onClick={doPrint}>
            <FileDown size={15} /> 导出 PDF
          </button>
        </div>
      </header>

      <div className="bg-[#eef1f6] px-3 py-4 lg:px-6">
        <div className="mx-auto w-full max-w-[794px] shadow-[0_2px_14px_rgba(13,21,38,0.14)]">
          <ResumePaper resume={resume} />
        </div>
        <p className="no-print mx-auto mt-4 max-w-[794px] text-center text-[11.5px] leading-relaxed text-[var(--color-ink-500)]">
          点击「导出 PDF」后，在系统打印面板选择「存储为 PDF / 另存为 PDF」。
          <br />
          iPhone 上会保存到「文件」，可直接发送到微信或邮件。
        </p>
      </div>

      <Sheet
        open={tip}
        onClose={() => setTip(false)}
        title="如何导出不出错的 PDF"
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={() => { setTip(false); setTimeout(doPrint, 250); }}>
            <Printer size={16} /> 打开打印面板
          </button>
        }
      >
        <ul className="list-disc space-y-2 pl-4 text-[13.5px] leading-relaxed text-[var(--color-ink-700)]">
          <li><b>iPhone / iPad</b>：Safari 中点「导出 PDF」→ 双指在预览上放大 → 右上角分享 → 「存储到文件」。</li>
          <li><b>Android Chrome</b>：打印面板中选择「另存为 PDF」，纸张 A4，边距「默认」。</li>
          <li><b>Windows</b>：Chrome/Edge 打印 → 目标「另存为 PDF」→ 纸张 A4 → 勾选「背景图形」。</li>
          <li>导出使用系统中文字体（苹方 / 微软雅黑），不会出现乱码；分页处会自动避免截断经历条目。</li>
          <li>如需投递网申系统，建议同时保留一份 Word/DOCX 版本；本工具暂不生成 DOCX。</li>
        </ul>
      </Sheet>
    </div>
  );
}
