import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, Plus, Trash2, Pencil, ArrowUp, ArrowDown } from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { ChipInput, Field, TextArea, TextInput, cx } from '@/components/ui';
import { useAutosave, useBeforeUnload } from '@/hooks/useAutosave';
import { toast } from '@/stores/ui';
import type { Education, ProjectExperience, UserProfile, WorkExperience } from '@/types';
import { uid } from '@/services/utils';

const SKILL_SUGGESTIONS = ['沟通协作', '项目管理', '数据分析', 'Excel', 'Python', 'SQL', '英语'];

function Section({
  title,
  count,
  children,
  defaultOpen = true,
}: {
  title: string;
  count?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center gap-2 px-4 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex-1 text-[14.5px] font-medium">{title}</span>
        {typeof count === 'number' && <span className="text-[12px] text-[var(--color-ink-400)] tnum">{count}</span>}
        <ChevronDown size={16} className={cx('text-[var(--color-ink-400)] transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-[var(--color-line)] px-4 py-3.5">{children}</div>}
    </section>
  );
}

const emptyEdu = (): Education => ({
  id: uid('edu'),
  school: '',
  degree: '本科',
  major: '',
  start: '',
  end: '',
  gpa: '',
  honors: '',
  order: 0,
  createdAt: Date.now(),
  updatedAt: Date.now(),
});
const emptyWork = (): WorkExperience => ({
  id: uid('wrk'),
  company: '',
  title: '',
  start: '',
  end: '',
  current: false,
  duties: '',
  achievements: '',
  order: 0,
  createdAt: Date.now(),
  updatedAt: Date.now(),
});
const emptyProject = (): ProjectExperience => ({
  id: uid('prj'),
  name: '',
  role: '',
  start: '',
  end: '',
  content: '',
  results: '',
  order: 0,
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

export function ProfileEditPage() {
  const navigate = useNavigate();
  const profile = useData((s) => s.profile);
  const saveProfile = useData((s) => s.saveProfile);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const status = useAutosave(draft, async (v) => saveProfile({ ...v, updatedAt: Date.now() }), 600);
  useBeforeUnload(status === 'saving');

  const [edu, setEdu] = useState<Education | null>(null);
  const [work, setWork] = useState<WorkExperience | null>(null);
  const [project, setProject] = useState<ProjectExperience | null>(null);
  const [confirmDel, setConfirmDel] = useState<{ kind: 'edu' | 'work' | 'prj'; id: string } | null>(null);

  const patchBasics = (patch: Partial<UserProfile['basics']>) =>
    setDraft((d) => ({ ...d, basics: { ...d.basics, ...patch } }));

  const move = <T extends { id: string; order: number }>(list: T[], id: string, dir: -1 | 1): T[] => {
    const idx = list.findIndex((x) => x.id === id);
    const next = idx + dir;
    if (idx < 0 || next < 0 || next >= list.length) return list;
    const copy = [...list];
    [copy[idx], copy[next]] = [copy[next], copy[idx]];
    return copy.map((x, i) => ({ ...x, order: i }));
  };

  const statusText =
    status === 'saving' ? '保存中…' : status === 'saved' ? '已自动保存' : status === 'error' ? '保存失败' : '';

  return (
    <div>
      <TopBar
        title="编辑个人档案"
        subtitle="修改会自动保存在本机"
        backTo="/profile"
        right={<span className="pr-2 text-[12px] text-[var(--color-ink-400)]">{statusText}</span>}
      />

      <div className="mt-3 space-y-3">
        <Section title="基本信息">
          <Field label="姓名" required>
            <TextInput value={draft.basics.name} onChange={(v) => patchBasics({ name: v })} placeholder="张三" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="手机号">
              <TextInput
                value={draft.basics.phone}
                onChange={(v) => patchBasics({ phone: v })}
                inputMode="tel"
                autoComplete="tel"
                placeholder="13800000000"
              />
            </Field>
            <Field label="邮箱">
              <TextInput
                value={draft.basics.email}
                onChange={(v) => patchBasics({ email: v })}
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="所在城市">
              <TextInput value={draft.basics.city} onChange={(v) => patchBasics({ city: v })} placeholder="深圳" />
            </Field>
            <Field label="期望薪资">
              <TextInput
                value={draft.basics.expectedSalary}
                onChange={(v) => patchBasics({ expectedSalary: v })}
                placeholder="25-35K"
              />
            </Field>
          </div>
          <Field label="一句话定位" hint="例如：5 年后端开发 / 高并发与稳定性方向">
            <TextInput value={draft.basics.headline} onChange={(v) => patchBasics({ headline: v })} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="目标岗位">
              <TextInput value={draft.basics.targetRole} onChange={(v) => patchBasics({ targetRole: v })} placeholder="后端工程师" />
            </Field>
            <Field label="期望行业">
              <TextInput
                value={draft.basics.targetIndustry}
                onChange={(v) => patchBasics({ targetIndustry: v })}
                placeholder="互联网 / 企业服务"
              />
            </Field>
          </div>
          <Field label="个人简介" hint="2-4 句话：年限 + 方向 + 代表成果，避免空话">
            <TextArea value={draft.basics.summary} onChange={(v) => patchBasics({ summary: v })} rows={4} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="个人网站">
              <TextInput value={draft.basics.website} onChange={(v) => patchBasics({ website: v })} placeholder="https://" />
            </Field>
            <Field label="作品集">
              <TextInput value={draft.basics.portfolio} onChange={(v) => patchBasics({ portfolio: v })} placeholder="链接或说明" />
            </Field>
          </div>
        </Section>

        <Section title="技能与证书">
          <Field label="专业技能">
            <ChipInput value={draft.basics.skills} onChange={(v) => patchBasics({ skills: v })} suggestions={SKILL_SUGGESTIONS} />
          </Field>
          <Field label="证书">
            <ChipInput value={draft.basics.certificates} onChange={(v) => patchBasics({ certificates: v })} placeholder="如 CET-6、软考中级" />
          </Field>
          <Field label="语言能力">
            <ChipInput value={draft.basics.languages} onChange={(v) => patchBasics({ languages: v })} placeholder="如 英语（流利）" />
          </Field>
        </Section>

        <Section title="工作经历" count={draft.works.length}>
          <div className="space-y-2">
            {draft.works.map((w) => (
              <div key={w.id} className="rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{w.company || '未填写公司'}</p>
                    <p className="truncate text-[12px] text-[var(--color-ink-500)]">
                      {[w.title, `${w.start || '?'} – ${w.current ? '至今' : w.end || '?'}`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <button type="button" className="p-2 text-[var(--color-ink-500)]" aria-label="编辑" onClick={() => setWork({ ...w })}>
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="p-2 text-[var(--color-ink-500)]"
                    aria-label="上移"
                    onClick={() => setDraft((d) => ({ ...d, works: move(d.works, w.id, -1) }))}
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="p-2 text-[var(--color-ink-500)]"
                    aria-label="下移"
                    onClick={() => setDraft((d) => ({ ...d, works: move(d.works, w.id, 1) }))}
                  >
                    <ArrowDown size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => setWork(emptyWork())}>
            <Plus size={14} /> 添加工作经历
          </button>
        </Section>

        <Section title="教育经历" count={draft.educations.length}>
          <div className="space-y-2">
            {draft.educations.map((e) => (
              <div key={e.id} className="flex items-center gap-2 rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{e.school || '未填写学校'}</p>
                  <p className="truncate text-[12px] text-[var(--color-ink-500)]">
                    {[e.degree, e.major, `${e.start || '?'} – ${e.end || '?'}`].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <button type="button" className="p-2 text-[var(--color-ink-500)]" aria-label="编辑" onClick={() => setEdu({ ...e })}>
                  <Pencil size={15} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => setEdu(emptyEdu())}>
            <Plus size={14} /> 添加教育经历
          </button>
        </Section>

        <Section title="项目经历" count={draft.projects.length}>
          <div className="space-y-2">
            {draft.projects.map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{p.name || '未填写项目名'}</p>
                  <p className="truncate text-[12px] text-[var(--color-ink-500)]">
                    {[p.role, [p.start, p.end].filter(Boolean).join(' – ')].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <button type="button" className="p-2 text-[var(--color-ink-500)]" aria-label="编辑" onClick={() => setProject({ ...p })}>
                  <Pencil size={15} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => setProject(emptyProject())}>
            <Plus size={14} /> 添加项目经历
          </button>
        </Section>

        <div className="action-bar">
          <button type="button" className="btn btn-primary w-full" onClick={() => navigate('/profile')}>
            完成
          </button>
        </div>
      </div>

      {/* 工作经历编辑 */}
      <Sheet
        open={Boolean(work)}
        onClose={() => setWork(null)}
        title={work && draft.works.some((w) => w.id === work.id) ? '编辑工作经历' : '添加工作经历'}
        footer={
          <div className="flex gap-2">
            {work && draft.works.some((w) => w.id === work.id) && (
              <button
                type="button"
                className="btn btn-danger px-3"
                aria-label="删除"
                onClick={() => {
                  setConfirmDel({ kind: 'work', id: work.id });
                }}
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                if (!work) return;
                if (!work.company.trim()) {
                  toast('请填写公司名称', 'error');
                  return;
                }
                setDraft((d) => {
                  const exists = d.works.some((w) => w.id === work.id);
                  const item = { ...work, updatedAt: Date.now() };
                  const works = exists ? d.works.map((w) => (w.id === work.id ? item : w)) : [...d.works, { ...item, order: d.works.length }];
                  return { ...d, works };
                });
                setWork(null);
              }}
            >
              保存
            </button>
          </div>
        }
      >
        {work && (
          <>
            <Field label="公司名称" required>
              <TextInput value={work.company} onChange={(v) => setWork({ ...work, company: v })} />
            </Field>
            <Field label="职位">
              <TextInput value={work.title} onChange={(v) => setWork({ ...work, title: v })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="开始时间" hint="如 2021.07">
                <TextInput value={work.start} onChange={(v) => setWork({ ...work, start: v })} placeholder="2021.07" />
              </Field>
              <Field label="结束时间">
                <TextInput
                  value={work.current ? '至今' : work.end}
                  onChange={(v) => setWork({ ...work, end: v })}
                  placeholder="2024.06"
                  disabled={work.current}
                />
              </Field>
            </div>
            <label className="mb-3.5 flex items-center gap-2 text-[13.5px]">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={work.current}
                onChange={(e) => setWork({ ...work, current: e.target.checked })}
              />
              目前仍在职
            </label>
            <Field label="工作职责" hint="每行一条，写清做了什么">
              <TextArea value={work.duties} onChange={(v) => setWork({ ...work, duties: v })} rows={4} />
            </Field>
            <Field label="工作成果" hint="尽量量化：性能提升 40%、覆盖 10 万用户等">
              <TextArea value={work.achievements} onChange={(v) => setWork({ ...work, achievements: v })} rows={3} />
            </Field>
          </>
        )}
      </Sheet>

      {/* 教育经历编辑 */}
      <Sheet
        open={Boolean(edu)}
        onClose={() => setEdu(null)}
        title="教育经历"
        footer={
          <div className="flex gap-2">
            {edu && draft.educations.some((e) => e.id === edu.id) && (
              <button
                type="button"
                className="btn btn-danger px-3"
                aria-label="删除"
                onClick={() => setConfirmDel({ kind: 'edu', id: edu.id })}
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                if (!edu) return;
                if (!edu.school.trim()) {
                  toast('请填写学校名称', 'error');
                  return;
                }
                setDraft((d) => {
                  const exists = d.educations.some((e) => e.id === edu.id);
                  const item = { ...edu, updatedAt: Date.now() };
                  return {
                    ...d,
                    educations: exists ? d.educations.map((e) => (e.id === edu.id ? item : e)) : [...d.educations, item],
                  };
                });
                setEdu(null);
              }}
            >
              保存
            </button>
          </div>
        }
      >
        {edu && (
          <>
            <Field label="学校" required>
              <TextInput value={edu.school} onChange={(v) => setEdu({ ...edu, school: v })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="学历">
                <TextInput value={edu.degree} onChange={(v) => setEdu({ ...edu, degree: v })} placeholder="本科 / 硕士" />
              </Field>
              <Field label="专业">
                <TextInput value={edu.major} onChange={(v) => setEdu({ ...edu, major: v })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="入学时间">
                <TextInput value={edu.start} onChange={(v) => setEdu({ ...edu, start: v })} placeholder="2017.09" />
              </Field>
              <Field label="毕业时间">
                <TextInput value={edu.end} onChange={(v) => setEdu({ ...edu, end: v })} placeholder="2021.06" />
              </Field>
            </div>
            <Field label="GPA / 成绩">
              <TextInput value={edu.gpa} onChange={(v) => setEdu({ ...edu, gpa: v })} placeholder="3.8/4.0 或 专业前 10%" />
            </Field>
            <Field label="荣誉奖项">
              <TextArea value={edu.honors} onChange={(v) => setEdu({ ...edu, honors: v })} rows={2} />
            </Field>
          </>
        )}
      </Sheet>

      {/* 项目经历编辑 */}
      <Sheet
        open={Boolean(project)}
        onClose={() => setProject(null)}
        title="项目经历"
        footer={
          <div className="flex gap-2">
            {project && draft.projects.some((p) => p.id === project.id) && (
              <button
                type="button"
                className="btn btn-danger px-3"
                aria-label="删除"
                onClick={() => setConfirmDel({ kind: 'prj', id: project.id })}
              >
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                if (!project) return;
                if (!project.name.trim()) {
                  toast('请填写项目名称', 'error');
                  return;
                }
                setDraft((d) => {
                  const exists = d.projects.some((p) => p.id === project.id);
                  const item = { ...project, updatedAt: Date.now() };
                  return {
                    ...d,
                    projects: exists ? d.projects.map((p) => (p.id === project.id ? item : p)) : [...d.projects, item],
                  };
                });
                setProject(null);
              }}
            >
              保存
            </button>
          </div>
        }
      >
        {project && (
          <>
            <Field label="项目名称" required>
              <TextInput value={project.name} onChange={(v) => setProject({ ...project, name: v })} />
            </Field>
            <Field label="项目角色">
              <TextInput value={project.role} onChange={(v) => setProject({ ...project, role: v })} placeholder="核心开发 / 负责人" />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="开始时间">
                <TextInput value={project.start} onChange={(v) => setProject({ ...project, start: v })} />
              </Field>
              <Field label="结束时间">
                <TextInput value={project.end} onChange={(v) => setProject({ ...project, end: v })} />
              </Field>
            </div>
            <Field label="项目内容" hint="背景 + 你的具体动作 + 技术/方法">
              <TextArea value={project.content} onChange={(v) => setProject({ ...project, content: v })} rows={4} />
            </Field>
            <Field label="项目成果" hint="只写真实数据">
              <TextArea value={project.results} onChange={(v) => setProject({ ...project, results: v })} rows={3} />
            </Field>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(confirmDel)}
        title="删除这条经历？"
        desc="删除后无法恢复，已生成的简历副本不受影响。"
        confirmText="删除"
        danger
        onCancel={() => setConfirmDel(null)}
        onConfirm={() => {
          if (!confirmDel) return;
          setDraft((d) => {
            if (confirmDel.kind === 'work') return { ...d, works: d.works.filter((w) => w.id !== confirmDel.id) };
            if (confirmDel.kind === 'edu') return { ...d, educations: d.educations.filter((e) => e.id !== confirmDel.id) };
            return { ...d, projects: d.projects.filter((p) => p.id !== confirmDel.id) };
          });
          setConfirmDel(null);
          setWork(null);
          setEdu(null);
          setProject(null);
        }}
      />
    </div>
  );
}
