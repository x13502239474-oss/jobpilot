import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Field, Select, TextArea, TextInput } from '@/components/ui';
import { ConfirmDialog } from '@/components/Sheet';
import { toast } from '@/stores/ui';
import { APPLICATION_STATUS, type Application } from '@/types';
import { uid } from '@/services/utils';

const CHANNELS = ['BOSS直聘', '拉勾', '猎聘', '智联招聘', '前程无忧', '内推', '官网', '邮箱', '其他'];

export function ApplicationEditPage() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { applications, jobs, resumes, upsert, remove } = useData();

  const existing = useMemo(() => applications.find((a) => a.id === id), [applications, id]);
  const presetJobId = params.get('jobId') ?? '';
  const presetJob = jobs.find((j) => j.id === presetJobId);

  const [form, setForm] = useState<Application>(() => {
    if (existing) return existing;
    const ts = Date.now();
    return {
      id: uid('app'),
      company: presetJob?.company ?? '',
      title: presetJob?.title ?? '',
      jobId: presetJob?.id,
      resumeId: resumes[0]?.id,
      appliedAt: new Date().toISOString().slice(0, 10),
      channel: presetJob?.source ?? '',
      salary: presetJob?.salary ?? '',
      contact: '',
      status: '已投递',
      notes: '',
      url: presetJob?.url ?? '',
      history: [],
      createdAt: ts,
      updatedAt: ts,
    };
  });
  const [delOpen, setDelOpen] = useState(false);

  const patch = (p: Partial<Application>) => setForm((f) => ({ ...f, ...p }));

  const save = async () => {
    if (!form.title.trim()) {
      toast('请填写岗位名称', 'error');
      return;
    }
    const ts = Date.now();
    const statusChanged = existing ? existing.status !== form.status : true;
    const next: Application = {
      ...form,
      title: form.title.trim(),
      company: form.company.trim(),
      updatedAt: ts,
      history: statusChanged
        ? [...form.history, { at: ts, status: form.status, note: existing ? '状态更新' : '创建记录' }]
        : form.history,
    };
    await upsert('applications', next);
    if (next.jobId && statusChanged && ['已投递', '笔试', '面试', '录用', '拒绝'].includes(next.status)) {
      const job = jobs.find((j) => j.id === next.jobId);
      if (job) await upsert('jobs', { ...job, status: 'applied', updatedAt: ts });
    }
    toast(existing ? '已保存' : '已创建投递记录', 'ok');
    navigate(`/applications/${next.id}`, { replace: true });
  };

  return (
    <div>
      <TopBar
        title={existing ? '编辑投递' : '新增投递'}
        backTo="/applications"
        right={
          <button type="button" className="btn btn-sm btn-primary" onClick={save}>
            保存
          </button>
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="公司">
              <TextInput value={form.company} onChange={(v) => patch({ company: v })} />
            </Field>
            <Field label="岗位" required>
              <TextInput value={form.title} onChange={(v) => patch({ title: v })} />
            </Field>
            <Field label="投递日期">
              <input
                type="date"
                className="input"
                value={form.appliedAt}
                onChange={(e) => patch({ appliedAt: e.target.value })}
              />
            </Field>
            <Field label="薪资">
              <TextInput value={form.salary} onChange={(v) => patch({ salary: v })} placeholder="25-40K" />
            </Field>
          </div>

          <Field label="当前状态">
            <Select
              value={form.status}
              onChange={(v) => patch({ status: v as Application['status'] })}
              options={APPLICATION_STATUS.map((s) => ({ value: s, label: s }))}
            />
          </Field>

          <Field label="投递渠道">
            <Select
              value={form.channel}
              onChange={(v) => patch({ channel: v })}
              options={CHANNELS.map((c) => ({ value: c, label: c }))}
              placeholder="未指定"
            />
          </Field>

          <Field label="使用的简历版本">
            <Select
              value={form.resumeId ?? ''}
              onChange={(v) => patch({ resumeId: v || undefined })}
              options={resumes.map((r) => ({ value: r.id, label: r.title }))}
              placeholder="未指定"
            />
          </Field>

          <Field label="联系人" hint="HR 姓名 / 邮箱 / 微信，方便后续跟进">
            <TextInput value={form.contact} onChange={(v) => patch({ contact: v })} />
          </Field>

          <Field label="岗位链接">
            <TextInput value={form.url} onChange={(v) => patch({ url: v })} inputMode="url" placeholder="https://" />
          </Field>

          <Field label="备注">
            <TextArea value={form.notes} onChange={(v) => patch({ notes: v })} rows={3} placeholder="面试反馈、跟进时间、薪资谈判要点…" />
          </Field>
        </section>

        <div className="action-bar">
          <div className="flex gap-2">
            {existing && (
              <button type="button" className="btn btn-danger px-3" onClick={() => setDelOpen(true)} aria-label="删除">
                <Trash2 size={16} />
              </button>
            )}
            <button type="button" className="btn btn-primary flex-1" onClick={save}>
              保存
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={delOpen}
        title="删除这条投递记录？"
        desc="历史状态与备注会一并删除，无法恢复。"
        confirmText="删除"
        danger
        onCancel={() => setDelOpen(false)}
        onConfirm={async () => {
          if (!existing) return;
          await remove('applications', existing.id);
          setDelOpen(false);
          toast('已删除', 'ok');
          navigate('/applications', { replace: true });
        }}
      />
    </div>
  );
}
