import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Scissors } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { EmptyState, Field, TextArea, TextInput } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import { buildJob, dedupeKey, parseJobBlock } from '@/services/jd';
import { cleanPageTitle, decodeClip, sourceFromUrl } from '@/services/clip';
import { toast } from '@/stores/ui';
import type { Job } from '@/types';

/**
 * 剪藏落地页：接收书签工具传来的页面标题 / 地址 / 正文，
 * 自动识别字段后由用户确认保存。不做任何后台抓取。
 */
export function JobClipPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { jobs, upsert } = useData();
  const [dup, setDup] = useState<Job | null>(null);
  const [saving, setSaving] = useState(false);

  const payload = useMemo(() => {
    const raw = params.get('d');
    return raw ? decodeClip(raw) : null;
  }, [params]);

  const parsed = useMemo(() => (payload ? parseJobBlock(payload.x, cleanPageTitle(payload.t)) : null), [payload]);

  const [form, setForm] = useState<Job | null>(() => {
    if (!parsed || !payload) return null;
    return buildJob(
      {
        ...parsed,
        title: parsed.title || cleanPageTitle(payload.t) || '未命名岗位',
        url: parsed.url || payload.u,
        source: sourceFromUrl(payload.u),
      },
      sourceFromUrl(payload.u) || '网页剪藏',
    );
  });

  if (!payload || !form) {
    return (
      <div>
        <TopBar title="剪藏岗位" backTo="/jobs" />
        <div className="card mt-4">
          <EmptyState
            icon={<Scissors size={26} />}
            title="没有收到页面内容"
            desc="请从「JD 剪藏工具」页面把按钮拖到书签栏，在招聘网站岗位页点击它；也可以直接复制 JD 文本手动粘贴。"
            action={
              <div className="flex gap-2">
                <button type="button" className="btn btn-sm btn-primary" onClick={() => navigate('/me/clip')}>
                  打开剪藏工具
                </button>
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate('/jobs/new')}>
                  手动录入
                </button>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const patch = (p: Partial<Job>) => setForm((f) => (f ? { ...f, ...p } : f));

  const persist = async () => {
    if (!form) return;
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
    };
    await upsert('jobs', next);
    setSaving(false);
    toast('已保存到岗位库', 'ok');
    navigate(`/jobs/${next.id}`, { replace: true });
  };

  const onSave = () => {
    if (!form.title.trim()) {
      toast('请填写岗位名称', 'error');
      return;
    }
    const key = dedupeKey(form.company, form.title, form.city);
    const same = jobs.find((j) => j.dedupeKey === key);
    if (same) {
      setDup(same);
      return;
    }
    void persist();
  };

  return (
    <div>
      <TopBar
        title="确认剪藏内容"
        subtitle={`来自 ${sourceFromUrl(payload.u) || '网页'}`}
        backTo="/jobs"
        right={
          <button type="button" className="btn btn-sm btn-primary" onClick={onSave} disabled={saving}>
            保存
          </button>
        }
      />

      <div className="mt-3 space-y-3">
        <div className="rounded-[10px] border border-[var(--color-brand-100)] bg-[var(--color-brand-50)] px-3 py-2 text-[12.5px] leading-relaxed text-[var(--color-brand-700)]">
          只读取了当前页面的可见文本，未登录任何平台、未绕过任何限制。请核对字段后保存。
        </div>

        <section className="card px-4 py-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="公司">
              <TextInput value={form.company} onChange={(v) => patch({ company: v })} />
            </Field>
            <Field label="岗位" required>
              <TextInput value={form.title} onChange={(v) => patch({ title: v })} />
            </Field>
            <Field label="城市">
              <TextInput value={form.city} onChange={(v) => patch({ city: v })} />
            </Field>
            <Field label="薪资">
              <TextInput value={form.salary} onChange={(v) => patch({ salary: v })} />
            </Field>
            <Field label="学历">
              <TextInput value={form.education} onChange={(v) => patch({ education: v })} />
            </Field>
            <Field label="经验">
              <TextInput value={form.experience} onChange={(v) => patch({ experience: v })} />
            </Field>
          </div>
          <Field label="岗位链接">
            <TextInput value={form.url} onChange={(v) => patch({ url: v })} inputMode="url" />
          </Field>
        </section>

        <section className="card px-4 py-3.5">
          <Field label="岗位职责" hint="识别结果可能有偏差，可直接修改">
            <TextArea value={form.duties} onChange={(v) => patch({ duties: v })} rows={7} />
          </Field>
          <Field label="任职要求">
            <TextArea value={form.requirements} onChange={(v) => patch({ requirements: v })} rows={7} />
          </Field>
        </section>

        <div className="action-bar">
          <button type="button" className="btn btn-primary w-full" onClick={onSave} disabled={saving}>
            {saving ? '保存中…' : '保存到岗位库'} <ArrowRight size={16} />
          </button>
        </div>
      </div>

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
        <p className="flex items-start gap-2 text-[13.5px] leading-relaxed text-[var(--color-ink-700)]">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[var(--color-warn-600)]" />
          公司 + 岗位 + 城市 相同，通常说明是同一个岗位。建议直接打开已有岗位更新信息，避免匹配分析重复。
        </p>
      </Sheet>
    </div>
  );
}
