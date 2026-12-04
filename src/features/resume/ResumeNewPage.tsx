import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Field, TextInput, cx } from '@/components/ui';
import { TEMPLATES, newResume } from '@/services/defaults';
import type { TemplateId } from '@/types';
import { toast } from '@/stores/ui';

export function ResumeNewPage() {
  const navigate = useNavigate();
  const { profile, upsert } = useData();
  const [title, setTitle] = useState(`${profile.basics.name || '我'}-${profile.basics.targetRole || '通用'}简历`);
  const [template, setTemplate] = useState<TemplateId>('classic');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    if (!profile.basics.name) {
      toast('请先在个人档案中填写姓名', 'error');
      navigate('/profile/edit');
      return;
    }
    setBusy(true);
    const r = newResume(profile, title.trim() || '未命名简历', template);
    await upsert('resumes', r);
    setBusy(false);
    navigate(`/resumes/${r.id}`, { replace: true });
  };

  return (
    <div>
      <TopBar title="新建简历" subtitle="从个人档案预填" backTo="/resumes" />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <Field label="简历名称">
            <TextInput value={title} onChange={setTitle} />
          </Field>
          <p className="field-label">模板</p>
          <div className="space-y-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTemplate(t.id)}
                className={cx(
                  'flex w-full items-start gap-3 rounded-[10px] border px-3 py-2.5 text-left',
                  template === t.id ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-50)]' : 'border-[var(--color-line)]',
                )}
              >
                <span
                  className={cx(
                    'mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                    template === t.id ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)]' : 'border-[var(--color-line-strong)]',
                  )}
                >
                  {template === t.id && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[14px] font-medium">{t.name}</span>
                  <span className="block text-[12px] leading-snug text-[var(--color-ink-500)]">{t.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <div className="action-bar">
          <button type="button" className="btn btn-primary w-full" onClick={create} disabled={busy}>
            {busy ? '创建中…' : '创建并编辑'}
          </button>
        </div>
      </div>
    </div>
  );
}
