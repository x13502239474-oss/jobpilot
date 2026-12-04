import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ClipboardPaste, Link2, Sparkles } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Sheet } from '@/components/Sheet';
import { Field, Select, TextArea, TextInput } from '@/components/ui';
import { buildJob, dedupeKey, parseJobBlock } from '@/services/jd';
import { toast } from '@/stores/ui';
import type { Job } from '@/types';

const EDU_OPTIONS = ['不限', '大专', '本科', '硕士', '博士'].map((v) => ({ value: v, label: v }));
const EXP_OPTIONS = ['经验不限', '应届/实习', '1-3年', '3-5年', '5-10年', '10年以上'].map((v) => ({ value: v, label: v }));

export function JobEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { jobs, upsert } = useData();
  const existing = useMemo(() => jobs.find((j) => j.id === id), [jobs, id]);

  const [form, setForm] = useState<Job>(
    existing ?? buildJob({ title: '', company: '' }, '手动录入'),
  );
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [dup, setDup] = useState<Job | null>(null);
  const [saving, setSaving] = useState(false);

  const patch = (p: Partial<Job>) => setForm((f) => ({ ...f, ...p }));

  const applyPaste = () => {
    if (pasteText.trim().length < 10) {
      toast('请粘贴完整的岗位描述', 'error');
      return;
    }
    const parsed = parseJobBlock(pasteText);
    setForm((f) => ({ ...f, ...parsed, duties: parsed.duties ?? f.duties, requirements: parsed.requirements ?? f.requirements }));
    setPasteOpen(false);
    setPasteText('');
    toast('已识别岗位信息，请核对', 'ok');
  };

  const persist = async () => {
    if (!form.title.trim()) {
      toast('请填写岗位名称', 'error');
      return;
    }
    setSaving(true);
    const next: Job = {
      ...form,
      title: form.title.trim(),
      company: form.company.trim(),
      dedupeKey: dedupeKey(form.company, form.title, form.city),
      updatedAt: Date.now(),
      createdAt: existing?.createdAt ?? form.createdAt,
    };
    await upsert('jobs', next);
    setSaving(false);
    toast(existing ? '已保存' : '岗位已添加', 'ok');
    navigate(`/jobs/${next.id}`, { replace: true });
  };

  const onSave = () => {
    if (!form.title.trim()) {
      toast('请填写岗位名称', 'error');
      return;
    }
    const key = dedupeKey(form.company, form.title, form.city);
    const same = jobs.find((j) => j.dedupeKey === key && j.id !== form.id);
    if (same) {
      setDup(same);
      return;
    }
    void persist();
  };

  return (
    <div>
      <TopBar
        title={existing ? '编辑岗位' : '添加岗位'}
        subtitle="支持直接粘贴 JD 文本"
        backTo="/jobs"
        right={
          <button type="button" className="btn btn-sm btn-primary" onClick={onSave} disabled={saving}>
            保存
          </button>
        }
      />

      <div className="mt-3 space-y-3">
        <button type="button" className="btn btn-secondary w-full" onClick={() => setPasteOpen(true)}>
          <ClipboardPaste size={16} /> 粘贴 JD 自动识别字段
        </button>

        <section className="card px-4 py-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="公司名称">
              <TextInput value={form.company} onChange={(v) => patch({ company: v })} placeholder="如 字节跳动" />
            </Field>
            <Field label="岗位名称" required>
              <TextInput value={form.title} onChange={(v) => patch({ title: v })} placeholder="如 后端工程师" />
            </Field>
            <Field label="工作城市">
              <TextInput value={form.city} onChange={(v) => patch({ city: v })} placeholder="深圳 / 远程" />
            </Field>
            <Field label="薪资范围">
              <TextInput value={form.salary} onChange={(v) => patch({ salary: v })} placeholder="25-40K·14薪" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="学历要求">
              <Select value={form.education} onChange={(v) => patch({ education: v })} options={EDU_OPTIONS} placeholder="未指定" />
            </Field>
            <Field label="经验要求">
              <Select value={form.experience} onChange={(v) => patch({ experience: v })} options={EXP_OPTIONS} placeholder="未指定" />
            </Field>
          </div>
          <Field label="岗位链接" hint="用于回到原始岗位页面投递">
            <div className="relative">
              <Link2 size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-ink-400)]" />
              <input
                className="input pl-8"
                value={form.url}
                onChange={(e) => patch({ url: e.target.value })}
                placeholder="https://"
                inputMode="url"
              />
            </div>
          </Field>
          <Field label="来源渠道">
            <TextInput value={form.source} onChange={(v) => patch({ source: v })} placeholder="BOSS直聘 / 拉勾 / 内推 / 官网" />
          </Field>
        </section>

        <section className="card px-4 py-3.5">
          <Field label="岗位职责">
            <TextArea value={form.duties} onChange={(v) => patch({ duties: v })} rows={6} placeholder="每行一条职责…" />
          </Field>
          <Field label="任职要求">
            <TextArea value={form.requirements} onChange={(v) => patch({ requirements: v })} rows={6} placeholder="每行一条要求…" />
          </Field>
          <Field label="公司介绍">
            <TextArea value={form.intro} onChange={(v) => patch({ intro: v })} rows={3} />
          </Field>
        </section>

        <div className="action-bar">
          <button type="button" className="btn btn-primary w-full" onClick={onSave} disabled={saving}>
            {saving ? '保存中…' : existing ? '保存修改' : '添加岗位'}
          </button>
        </div>
      </div>

      <Sheet
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="粘贴岗位描述"
        desc="从招聘 App 复制 JD 全文，自动识别公司、岗位、城市、薪资"
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={applyPaste}>
            <Sparkles size={16} /> 识别并填入
          </button>
        }
      >
        <TextArea value={pasteText} onChange={setPasteText} rows={12} placeholder={'公司：XX\n岗位：XX\n城市：深圳\n薪资：25-40K\n\n岗位职责：\n1. …\n\n任职要求：\n1. …'} />
        <p className="mt-2 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
          说明：本工具不抓取招聘网站页面，也不登录任何招聘平台账号。请自行复制公开的 JD 文本。
        </p>
      </Sheet>

      <Sheet
        open={Boolean(dup)}
        onClose={() => setDup(null)}
        title="可能重复的岗位"
        desc={dup ? `已存在：${dup.company || '未填公司'} · ${dup.title} · ${dup.city || '未填城市'}` : ''}
        footer={
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary flex-1" onClick={() => setDup(null)}>
              取消
            </button>
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                setDup(null);
                void persist();
              }}
            >
              仍然保存
            </button>
          </div>
        }
      >
        <p className="text-[13.5px] leading-relaxed text-[var(--color-ink-700)]">
          公司 + 岗位 + 城市 相同，通常说明是同一个岗位的重复记录。建议直接打开已有岗位更新信息，避免匹配分析重复。
        </p>
      </Sheet>
    </div>
  );
}
