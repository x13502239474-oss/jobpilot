import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Field, Segmented, Select, TextArea, TextInput } from '@/components/ui';
import { ConfirmDialog } from '@/components/Sheet';
import { toast } from '@/stores/ui';
import { uid } from '@/services/utils';
import type { Interview, InterviewMode, InterviewResult } from '@/types';

const MODES: InterviewMode[] = ['现场', '视频', '电话'];
const RESULTS: InterviewResult[] = ['待面试', '通过', '未通过', '待定', '已取消'];

function defaultAt() {
  const d = new Date(Date.now() + 86400_000);
  d.setHours(10, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function InterviewEditPage() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { interviews, applications, upsert, remove } = useData();

  const existing = useMemo(() => interviews.find((i) => i.id === id), [interviews, id]);
  const presetAppId = params.get('applicationId') ?? '';
  const presetApp = applications.find((a) => a.id === presetAppId);

  const [form, setForm] = useState<Interview>(() => {
    if (existing) return existing;
    const ts = Date.now();
    return {
      id: uid('itv'),
      applicationId: presetApp?.id,
      company: presetApp?.company ?? '',
      title: presetApp?.title ?? '',
      at: defaultAt(),
      interviewer: '',
      mode: '视频',
      location: '',
      link: '',
      result: '待面试',
      createdAt: ts,
      updatedAt: ts,
    };
  });
  const [delOpen, setDelOpen] = useState(false);

  const patch = (p: Partial<Interview>) => setForm((f) => ({ ...f, ...p }));

  const save = async () => {
    if (!form.company.trim() && !form.title.trim()) {
      toast('请至少填写公司或岗位', 'error');
      return;
    }
    if (!form.at) {
      toast('请选择面试时间', 'error');
      return;
    }
    await upsert('interviews', { ...form, updatedAt: Date.now() });
    toast(existing ? '已保存' : '面试已创建', 'ok');
    navigate(`/interviews/${form.id}`, { replace: true });
  };

  return (
    <div>
      <TopBar
        title={existing ? '编辑面试' : '新建面试'}
        backTo="/interviews"
        right={<button type="button" className="btn btn-sm btn-primary" onClick={save}>保存</button>}
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          {applications.length > 0 && !existing && (
            <Field label="关联投递记录" hint="选择后自动带出公司与岗位">
              <Select
                value={form.applicationId ?? ''}
                onChange={(v) => {
                  const a = applications.find((x) => x.id === v);
                  patch({ applicationId: v || undefined, company: a?.company ?? form.company, title: a?.title ?? form.title });
                }}
                options={applications.map((a) => ({ value: a.id, label: `${a.company} · ${a.title}（${a.status}）` }))}
                placeholder="不关联"
              />
            </Field>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="公司">
              <TextInput value={form.company} onChange={(v) => patch({ company: v })} />
            </Field>
            <Field label="岗位">
              <TextInput value={form.title} onChange={(v) => patch({ title: v })} />
            </Field>
          </div>

          <Field label="面试时间" required>
            <input
              type="datetime-local"
              className="input"
              value={form.at}
              onChange={(e) => patch({ at: e.target.value })}
            />
          </Field>

          <Field label="面试方式">
            <Segmented value={form.mode} onChange={(v) => patch({ mode: v })} options={MODES.map((m) => ({ value: m, label: m }))} />
          </Field>

          <Field label="面试官" hint="姓名 / 职位">
            <TextInput value={form.interviewer} onChange={(v) => patch({ interviewer: v })} />
          </Field>

          <Field label="面试地址">
            <TextArea value={form.location} onChange={(v) => patch({ location: v })} rows={2} placeholder="现场地址或楼层会议室" />
          </Field>

          <Field label="会议链接">
            <TextInput value={form.link} onChange={(v) => patch({ link: v })} inputMode="url" placeholder="腾讯会议 / 飞书 / Zoom 链接" />
          </Field>

          <Field label="面试结果">
            <Select value={form.result} onChange={(v) => patch({ result: v as InterviewResult })} options={RESULTS.map((r) => ({ value: r, label: r }))} />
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
        title="删除这场面试？"
        desc="面试备注与准备内容会一并删除。"
        confirmText="删除"
        danger
        onCancel={() => setDelOpen(false)}
        onConfirm={async () => {
          if (!existing) return;
          await remove('interviews', existing.id);
          setDelOpen(false);
          toast('已删除', 'ok');
          navigate('/interviews', { replace: true });
        }}
      />
    </div>
  );
}
