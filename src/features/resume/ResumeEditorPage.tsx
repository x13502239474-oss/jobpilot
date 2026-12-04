import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Eye,
  FileDown,
  ListOrdered,
  Plus,
  Trash2,
  Pencil,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { Badge, ChipInput, EmptyState, Field, TextArea, TextInput, cx } from '@/components/ui';
import { ResumePaper } from './ResumePaper';
import { useAutosave, useBeforeUnload, useMediaQuery } from '@/hooks/useAutosave';
import { SECTION_LABELS, type Education, type ProjectExperience, type Resume, type SectionKey, type TemplateId, type WorkExperience } from '@/types';
import { TEMPLATES } from '@/services/defaults';
import { uid } from '@/services/utils';
import { toast } from '@/stores/ui';

const emptyEdu = (): Education => ({ id: uid('edu'), school: '', degree: '本科', major: '', start: '', end: '', gpa: '', honors: '', order: 0, createdAt: Date.now(), updatedAt: Date.now() });
const emptyWork = (): WorkExperience => ({ id: uid('wrk'), company: '', title: '', start: '', end: '', current: false, duties: '', achievements: '', order: 0, createdAt: Date.now(), updatedAt: Date.now() });
const emptyPrj = (): ProjectExperience => ({ id: uid('prj'), name: '', role: '', start: '', end: '', content: '', results: '', order: 0, createdAt: Date.now(), updatedAt: Date.now() });

function Collapse({ title, count, children, defaultOpen = false }: { title: string; count?: number; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card overflow-hidden">
      <button type="button" className="flex w-full items-center gap-2 px-4 py-3 text-left" onClick={() => setOpen((v) => !v)}>
        <span className="flex-1 text-[14.5px] font-medium">{title}</span>
        {typeof count === 'number' && <span className="text-[12px] text-[var(--color-ink-400)] tnum">{count}</span>}
        <ChevronDown size={16} className={cx('text-[var(--color-ink-400)] transition-transform', open && 'rotate-180')} />
      </button>
      {open && <div className="border-t border-[var(--color-line)] px-4 py-3.5">{children}</div>}
    </section>
  );
}

export function ResumeEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const resume = useData((s) => s.resumes.find((r) => r.id === id));
  const upsert = useData((s) => s.upsert);
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const [draft, setDraft] = useState<Resume | null>(resume ?? null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [orderOpen, setOrderOpen] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [edu, setEdu] = useState<Education | null>(null);
  const [work, setWork] = useState<WorkExperience | null>(null);
  const [prj, setPrj] = useState<ProjectExperience | null>(null);
  const [del, setDel] = useState<{ kind: 'edu' | 'work' | 'prj'; id: string } | null>(null);

  const status = useAutosave(
    draft,
    async (v) => {
      if (!v) return;
      await upsert('resumes', { ...v, updatedAt: Date.now() });
    },
    650,
  );
  useBeforeUnload(status === 'saving');

  const statusText = useMemo(
    () => (status === 'saving' ? '保存中…' : status === 'saved' ? '已自动保存' : status === 'error' ? '保存失败，请重试' : ''),
    [status],
  );

  if (!draft) {
    return (
      <div>
        <TopBar title="简历不存在" backTo="/resumes" />
        <div className="card mt-4">
          <EmptyState title="这份简历可能已被删除" action={<button type="button" className="btn btn-primary btn-sm" onClick={() => navigate('/resumes')}>返回简历列表</button>} />
        </div>
      </div>
    );
  }

  const patch = (fn: (d: Resume) => Resume) => setDraft((d) => (d ? fn(d) : d));
  const patchBasics = (p: Partial<Resume['content']['basics']>) =>
    patch((d) => ({ ...d, content: { ...d.content, basics: { ...d.content.basics, ...p } } }));

  const moveSection = (k: SectionKey, dir: -1 | 1) =>
    patch((d) => {
      const arr = [...d.content.sectionOrder];
      const i = arr.indexOf(k);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return d;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...d, content: { ...d.content, sectionOrder: arr } };
    });

  const saveEdu = () =>
    edu &&
    patch((d) => {
      const exists = d.content.educations.some((e) => e.id === edu.id);
      const item = { ...edu, updatedAt: Date.now() };
      return {
        ...d,
        content: {
          ...d.content,
          educations: exists ? d.content.educations.map((e) => (e.id === edu.id ? item : e)) : [...d.content.educations, { ...item, order: d.content.educations.length }],
        },
      };
    });

  const saveWork = () =>
    work &&
    patch((d) => {
      const exists = d.content.works.some((w) => w.id === work.id);
      const item = { ...work, updatedAt: Date.now() };
      return {
        ...d,
        content: {
          ...d.content,
          works: exists ? d.content.works.map((w) => (w.id === work.id ? item : w)) : [...d.content.works, { ...item, order: d.content.works.length }],
        },
      };
    });

  const savePrj = () =>
    prj &&
    patch((d) => {
      const exists = d.content.projects.some((p) => p.id === prj.id);
      const item = { ...prj, updatedAt: Date.now() };
      return {
        ...d,
        content: {
          ...d.content,
          projects: exists ? d.content.projects.map((p) => (p.id === prj.id ? item : p)) : [...d.content.projects, { ...item, order: d.content.projects.length }],
        },
      };
    });

  const editor = (
    <div className="space-y-3">
      <div className="card px-4 py-3">
        <div className="flex items-center gap-2">
          <input
            className="min-w-0 flex-1 border-0 bg-transparent text-[16px] font-semibold outline-none"
            value={draft.title}
            onChange={(e) => patch((d) => ({ ...d, title: e.target.value }))}
            aria-label="简历名称"
          />
          <span className="shrink-0 text-[11.5px] text-[var(--color-ink-400)]">{statusText}</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone="brand">{TEMPLATES.find((t) => t.id === draft.template)?.name}</Badge>
          {draft.targetJobId && <Badge>已绑定岗位</Badge>}
          <button type="button" className="chip" onClick={() => setTplOpen(true)}>切换模板</button>
          <button type="button" className="chip" onClick={() => setOrderOpen(true)}>
            <ListOrdered size={12} /> 模块排序
          </button>
        </div>
      </div>

      <Collapse title="基本信息" defaultOpen>
        <div className="grid grid-cols-2 gap-3">
          <Field label="姓名">
            <TextInput value={draft.content.basics.name} onChange={(v) => patchBasics({ name: v })} />
          </Field>
          <Field label="一句话定位">
            <TextInput value={draft.content.basics.headline} onChange={(v) => patchBasics({ headline: v })} />
          </Field>
          <Field label="手机号">
            <TextInput value={draft.content.basics.phone} onChange={(v) => patchBasics({ phone: v })} inputMode="tel" />
          </Field>
          <Field label="邮箱">
            <TextInput value={draft.content.basics.email} onChange={(v) => patchBasics({ email: v })} inputMode="email" />
          </Field>
          <Field label="城市">
            <TextInput value={draft.content.basics.city} onChange={(v) => patchBasics({ city: v })} />
          </Field>
          <Field label="个人网站">
            <TextInput value={draft.content.basics.website} onChange={(v) => patchBasics({ website: v })} />
          </Field>
        </div>
        <Field label="个人简介">
          <TextArea value={draft.content.basics.summary} onChange={(v) => patchBasics({ summary: v })} rows={3} />
        </Field>
      </Collapse>

      <Collapse title="教育经历" count={draft.content.educations.length}>
        <div className="space-y-2">
          {draft.content.educations.map((e) => (
            <div key={e.id} className="flex items-center gap-2 rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{e.school || '未填写'}</p>
                <p className="truncate text-[12px] text-[var(--color-ink-500)]">{[e.degree, e.major, `${e.start}–${e.end}`].filter(Boolean).join(' · ')}</p>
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
      </Collapse>

      <Collapse title="工作经历" count={draft.content.works.length} defaultOpen>
        <div className="space-y-2">
          {draft.content.works.map((w) => (
            <div key={w.id} className="rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-medium">{w.company || '未填写'}</p>
                  <p className="truncate text-[12px] text-[var(--color-ink-500)]">{[w.title, `${w.start || '?'}–${w.current ? '至今' : w.end || '?'}`].filter(Boolean).join(' · ')}</p>
                </div>
                <button type="button" className="p-2 text-[var(--color-ink-500)]" aria-label="编辑" onClick={() => setWork({ ...w })}>
                  <Pencil size={15} />
                </button>
              </div>
              {w.achievements && <p className="mt-1 line-clamp-2 whitespace-pre-line text-[12.5px] text-[var(--color-ink-700)]">{w.achievements}</p>}
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => setWork(emptyWork())}>
          <Plus size={14} /> 添加工作经历
        </button>
      </Collapse>

      <Collapse title="项目经历" count={draft.content.projects.length}>
        <div className="space-y-2">
          {draft.content.projects.map((p) => (
            <div key={p.id} className="flex items-center gap-2 rounded-[10px] border border-[var(--color-line)] px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-medium">{p.name || '未填写'}</p>
                <p className="truncate text-[12px] text-[var(--color-ink-500)]">{[p.role, [p.start, p.end].filter(Boolean).join('–')].filter(Boolean).join(' · ')}</p>
              </div>
              <button type="button" className="p-2 text-[var(--color-ink-500)]" aria-label="编辑" onClick={() => setPrj({ ...p })}>
                <Pencil size={15} />
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-sm mt-2 w-full" onClick={() => setPrj(emptyPrj())}>
          <Plus size={14} /> 添加项目经历
        </button>
      </Collapse>

      <Collapse title="技能与证书" count={draft.content.basics.skills.length}>
        <Field label="专业技能">
          <ChipInput value={draft.content.basics.skills} onChange={(v) => patchBasics({ skills: v })} />
        </Field>
        <Field label="证书">
          <ChipInput value={draft.content.basics.certificates} onChange={(v) => patchBasics({ certificates: v })} />
        </Field>
        <Field label="语言">
          <ChipInput value={draft.content.basics.languages} onChange={(v) => patchBasics({ languages: v })} />
        </Field>
      </Collapse>
    </div>
  );

  return (
    <div>
      <TopBar
        title="编辑简历"
        backTo="/resumes"
        right={
          <>
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-ink-700)] active:bg-[#eef1f6]"
              aria-label="预览"
              onClick={() => (isDesktop ? navigate(`/resumes/${draft.id}/preview`) : setPreviewOpen(true))}
            >
              <Eye size={19} />
            </button>
            <button
              type="button"
              className="flex h-10 items-center gap-1 rounded-full px-3 text-[13px] text-[var(--color-brand-600)] active:bg-[var(--color-brand-50)]"
              onClick={() => navigate(`/resumes/${draft.id}/preview`)}
            >
              <FileDown size={17} /> 导出
            </button>
          </>
        }
      />

      <div className={cx('mt-3', isDesktop && 'grid grid-cols-[minmax(0,1fr)_460px] gap-6 items-start')}>
        <div>
          {editor}
          <div className="action-bar lg:hidden">
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary flex-1" onClick={() => setPreviewOpen(true)}>
                <Eye size={16} /> 预览
              </button>
              <button type="button" className="btn btn-primary flex-1" onClick={() => navigate(`/resumes/${draft.id}/preview`)}>
                <FileDown size={16} /> 导出 PDF
              </button>
            </div>
          </div>
        </div>

        {isDesktop && (
          <aside className="sticky top-[72px]">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="text-[12px] text-[var(--color-ink-500)]">实时预览</span>
              <button type="button" className="text-[12px] text-[var(--color-brand-600)]" onClick={() => navigate(`/resumes/${draft.id}/preview`)}>
                全屏 / 导出
              </button>
            </div>
            <div className="max-h-[calc(100dvh-140px)] overflow-auto rounded-[10px] border border-[var(--color-line)] bg-[#eef1f6] p-3">
              {/* zoom 会同时缩放布局尺寸，避免 transform 造成的溢出与高度错位 */}
              <div
                className="mx-auto shadow-[0_2px_10px_rgba(13,21,38,0.10)]"
                style={{ zoom: 0.52 } as React.CSSProperties}
              >
                <ResumePaper resume={draft} />
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* 预览 */}
      <Sheet open={previewOpen} onClose={() => setPreviewOpen(false)} title="预览" full>
        <div className="overflow-auto bg-[#eef1f6] -mx-4 -mt-3.5 p-3">
          <div className="mx-auto w-full max-w-[794px] shadow-[0_2px_12px_rgba(13,21,38,0.12)]">
            <ResumePaper resume={draft} />
          </div>
        </div>
        <div className="sticky bottom-0 -mx-4 mt-3 flex gap-2 border-t border-[var(--color-line)] bg-white px-4 py-3">
          <button type="button" className="btn btn-secondary flex-1" onClick={() => setPreviewOpen(false)}>
            继续编辑
          </button>
          <button
            type="button"
            className="btn btn-primary flex-1"
            onClick={() => {
              setPreviewOpen(false);
              navigate(`/resumes/${draft.id}/preview`);
            }}
          >
            <FileDown size={16} /> 导出 PDF
          </button>
        </div>
      </Sheet>

      {/* 模板 */}
      <Sheet open={tplOpen} onClose={() => setTplOpen(false)} title="切换模板" desc="切换不会改变内容，只改变排版">
        <div className="space-y-2">
          {TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                patch((d) => ({ ...d, template: t.id as TemplateId }));
                setTplOpen(false);
              }}
              className={cx(
                'flex w-full items-start gap-3 rounded-[10px] border px-3 py-2.5 text-left',
                draft.template === t.id ? 'border-[var(--color-brand-500)] bg-[var(--color-brand-50)]' : 'border-[var(--color-line)]',
              )}
            >
              <div className="min-w-0">
                <p className="text-[14px] font-medium">{t.name}</p>
                <p className="text-[12px] leading-snug text-[var(--color-ink-500)]">{t.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </Sheet>

      {/* 模块排序 */}
      <Sheet open={orderOpen} onClose={() => setOrderOpen(false)} title="模块排序" desc="基本信息固定在顶部，其余可调整顺序">
        <div className="space-y-1.5">
          {draft.content.sectionOrder.filter((k) => k !== 'basics').map((k, i, arr) => (
            <div key={k} className="flex items-center gap-2 rounded-[10px] border border-[var(--color-line)] px-3 py-2">
              <span className="w-4 text-[12px] text-[var(--color-ink-400)] tnum">{i + 1}</span>
              <span className="flex-1 text-[14px]">{SECTION_LABELS[k]}</span>
              <button type="button" className="p-2 disabled:opacity-30" disabled={i === 0} onClick={() => moveSection(k, -1)} aria-label="上移">
                <ArrowUp size={15} />
              </button>
              <button type="button" className="p-2 disabled:opacity-30" disabled={i === arr.length - 1} onClick={() => moveSection(k, 1)} aria-label="下移">
                <ArrowDown size={15} />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
          空白模块不会出现在导出结果中。针对性简历建议把「项目经历」放在「工作经历」之前。
        </p>
      </Sheet>

      {/* 工作经历 */}
      <Sheet
        open={Boolean(work)}
        onClose={() => setWork(null)}
        title="工作经历"
        footer={
          <div className="flex gap-2">
            {work && draft.content.works.some((w) => w.id === work.id) && (
              <button type="button" className="btn btn-danger px-3" aria-label="删除" onClick={() => setDel({ kind: 'work', id: work.id })}>
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                if (!work) return;
                if (!work.company.trim()) return toast('请填写公司名称', 'error');
                saveWork();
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
            <Field label="公司" required><TextInput value={work.company} onChange={(v) => setWork({ ...work, company: v })} /></Field>
            <Field label="职位"><TextInput value={work.title} onChange={(v) => setWork({ ...work, title: v })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="开始"><TextInput value={work.start} onChange={(v) => setWork({ ...work, start: v })} placeholder="2021.07" /></Field>
              <Field label="结束"><TextInput value={work.current ? '至今' : work.end} onChange={(v) => setWork({ ...work, end: v })} disabled={work.current} placeholder="2024.06" /></Field>
            </div>
            <label className="mb-3.5 flex items-center gap-2 text-[13.5px]">
              <input type="checkbox" className="h-4 w-4" checked={work.current} onChange={(e) => setWork({ ...work, current: e.target.checked })} /> 至今
            </label>
            <Field label="工作职责" hint="每行一条"><TextArea value={work.duties} onChange={(v) => setWork({ ...work, duties: v })} rows={4} /></Field>
            <Field label="工作成果" hint="量化结果更有说服力"><TextArea value={work.achievements} onChange={(v) => setWork({ ...work, achievements: v })} rows={3} /></Field>
          </>
        )}
      </Sheet>

      {/* 教育 */}
      <Sheet
        open={Boolean(edu)}
        onClose={() => setEdu(null)}
        title="教育经历"
        footer={
          <div className="flex gap-2">
            {edu && draft.content.educations.some((e) => e.id === edu.id) && (
              <button type="button" className="btn btn-danger px-3" aria-label="删除" onClick={() => setDel({ kind: 'edu', id: edu.id })}>
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                if (!edu) return;
                if (!edu.school.trim()) return toast('请填写学校', 'error');
                saveEdu();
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
            <Field label="学校" required><TextInput value={edu.school} onChange={(v) => setEdu({ ...edu, school: v })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="学历"><TextInput value={edu.degree} onChange={(v) => setEdu({ ...edu, degree: v })} /></Field>
              <Field label="专业"><TextInput value={edu.major} onChange={(v) => setEdu({ ...edu, major: v })} /></Field>
              <Field label="入学"><TextInput value={edu.start} onChange={(v) => setEdu({ ...edu, start: v })} placeholder="2017.09" /></Field>
              <Field label="毕业"><TextInput value={edu.end} onChange={(v) => setEdu({ ...edu, end: v })} placeholder="2021.06" /></Field>
            </div>
            <Field label="GPA"><TextInput value={edu.gpa} onChange={(v) => setEdu({ ...edu, gpa: v })} /></Field>
            <Field label="荣誉"><TextArea value={edu.honors} onChange={(v) => setEdu({ ...edu, honors: v })} rows={2} /></Field>
          </>
        )}
      </Sheet>

      {/* 项目 */}
      <Sheet
        open={Boolean(prj)}
        onClose={() => setPrj(null)}
        title="项目经历"
        footer={
          <div className="flex gap-2">
            {prj && draft.content.projects.some((p) => p.id === prj.id) && (
              <button type="button" className="btn btn-danger px-3" aria-label="删除" onClick={() => setDel({ kind: 'prj', id: prj.id })}>
                <Trash2 size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={() => {
                if (!prj) return;
                if (!prj.name.trim()) return toast('请填写项目名称', 'error');
                savePrj();
                setPrj(null);
              }}
            >
              保存
            </button>
          </div>
        }
      >
        {prj && (
          <>
            <Field label="项目名称" required><TextInput value={prj.name} onChange={(v) => setPrj({ ...prj, name: v })} /></Field>
            <Field label="角色"><TextInput value={prj.role} onChange={(v) => setPrj({ ...prj, role: v })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="开始"><TextInput value={prj.start} onChange={(v) => setPrj({ ...prj, start: v })} /></Field>
              <Field label="结束"><TextInput value={prj.end} onChange={(v) => setPrj({ ...prj, end: v })} /></Field>
            </div>
            <Field label="项目内容"><TextArea value={prj.content} onChange={(v) => setPrj({ ...prj, content: v })} rows={4} /></Field>
            <Field label="项目成果"><TextArea value={prj.results} onChange={(v) => setPrj({ ...prj, results: v })} rows={3} /></Field>
          </>
        )}
      </Sheet>

      <ConfirmDialog
        open={Boolean(del)}
        title="删除这条经历？"
        confirmText="删除"
        danger
        onCancel={() => setDel(null)}
        onConfirm={() => {
          if (!del) return;
          patch((d) => ({
            ...d,
            content: {
              ...d.content,
              educations: del.kind === 'edu' ? d.content.educations.filter((x) => x.id !== del.id) : d.content.educations,
              works: del.kind === 'work' ? d.content.works.filter((x) => x.id !== del.id) : d.content.works,
              projects: del.kind === 'prj' ? d.content.projects.filter((x) => x.id !== del.id) : d.content.projects,
            },
          }));
          setDel(null);
          setEdu(null);
          setWork(null);
          setPrj(null);
        }}
      />
    </div>
  );
}
