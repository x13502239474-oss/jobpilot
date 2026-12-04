import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bookmark, Check, ClipboardPaste, Copy, Info, Laptop, Smartphone } from 'lucide-react';
import { TopBar } from '@/components/TopBar';
import { Field, TextArea } from '@/components/ui';
import { buildBookmarklet, encodeClip } from '@/services/clip';
import { toast } from '@/stores/ui';

export function ClipToolPage() {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [demo, setDemo] = useState('');

  const origin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, '')}`
      : '';
  const bookmarklet = useMemo(() => buildBookmarklet(origin), [origin]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(bookmarklet);
      setCopied(true);
      toast('已复制剪藏代码', 'ok');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('复制失败，请手动长按选择', 'error');
    }
  };

  const openDemo = () => {
    const text = demo.trim();
    if (text.length < 20) {
      toast('请先粘贴一段 JD 文本试试', 'error');
      return;
    }
    navigate(`/clip?d=${encodeURIComponent(encodeClip({ t: '手动粘贴的岗位', u: '', x: text }))}`);
  };

  return (
    <div>
      <TopBar title="JD 剪藏工具" subtitle="在招聘网站上一点，岗位就进库" backTo="/me" />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[14px] font-medium">
            <Laptop size={16} className="text-[var(--color-brand-600)]" /> 电脑端：拖一次，用一辈子
          </h2>
          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-[13px] leading-relaxed text-[var(--color-ink-700)]">
            <li>把下面的按钮<b>拖到浏览器书签栏</b>（Chrome / Edge / Safari 都可以）。</li>
            <li>打开任意招聘网站的岗位详情页，等页面加载完。</li>
            <li>点一下书签栏里的「剪藏到 JobPilot」，会新开一个标签页，字段已自动填好。</li>
            <li>核对后点「保存到岗位库」。</li>
          </ol>

          <a
            href={bookmarklet}
            onClick={(e) => {
              e.preventDefault();
              toast('请把这个按钮拖到书签栏，而不是直接点击', 'info');
            }}
            draggable
            className="mt-3 inline-flex cursor-grab items-center gap-2 rounded-[10px] border border-[var(--color-brand-500)] bg-[var(--color-brand-50)] px-3.5 py-2.5 text-[13.5px] font-medium text-[var(--color-brand-700)] active:cursor-grabbing"
          >
            <Bookmark size={16} /> 剪藏到 JobPilot
          </a>

          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-sm btn-secondary flex-1" onClick={copy}>
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? '已复制' : '复制代码（手动建书签）'}
            </button>
          </div>
          <p className="mt-1.5 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
            如果拖拽不生效：新建一个书签，名称填「剪藏到 JobPilot」，地址粘贴刚复制的代码即可。
          </p>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[14px] font-medium">
            <Smartphone size={16} className="text-[var(--color-brand-600)]" /> 手机端：复制粘贴更快
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--color-ink-500)]">
            iPhone 上书签脚本用起来很别扭，推荐直接长按选中 JD 文本 → 拷贝 → 回到 JobPilot 粘贴。识别字段是同一套逻辑。
          </p>
          <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => navigate('/jobs/import')}>
            <ClipboardPaste size={14} /> 去粘贴导入
          </button>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-ink-500)]">
            <Info size={14} /> 试试效果
          </h2>
          <Field label="粘贴一段 JD 文本">
            <TextArea
              value={demo}
              onChange={setDemo}
              rows={5}
              placeholder={'公司：XX\n岗位：后端工程师\n城市：深圳\n薪资：25-40K\n\n岗位职责：\n1. …\n\n任职要求：\n1. …'}
            />
          </Field>
          <button type="button" className="btn btn-primary btn-sm w-full" onClick={openDemo}>
            解析并预览
          </button>
        </section>

        <section className="rounded-[10px] border border-[var(--color-line)] bg-white px-4 py-3">
          <h2 className="text-[12.5px] font-medium text-[var(--color-ink-700)]">为什么不做「自动抓取 / 自动登录 / 自动投递」</h2>
          <ul className="mt-1.5 space-y-1 text-[11.5px] leading-relaxed text-[var(--color-ink-500)]">
            <li>· 主流招聘平台都禁止自动化访问与代操作，触发风控会直接封号，损失的是你的账号和已投记录。</li>
            <li>· 绕过登录/验证码抓取，可能触及「非法获取计算机信息系统数据」等法律风险。</li>
            <li>· 机器批量投递会让 HR 收到大量不匹配的申请，反而降低你的回复率。</li>
            <li>· 本工具做的是「把材料准备到一键粘贴」，投递动作由你在原始页面完成，账号安全、记录真实。</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
