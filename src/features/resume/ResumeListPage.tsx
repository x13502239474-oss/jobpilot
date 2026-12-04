import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Copy,
  FileText,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Eye,
  Target,
  FileUp,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, Segmented, TextInput, Field, cx } from '@/components/ui';
import { Sheet, ConfirmDialog } from '@/components/Sheet';
import { TEMPLATES, cloneResume, newResume } from '@/services/defaults';
import type { Resume, TemplateId } from '@/types';
import { toast } from '@/stores/ui';
import { relTime } from '@/services/utils';
import { deleteOne } from '@/db/idb';
import { useAfterClose } from '@/hooks/useAfterClose';

type Filter = 'all' | 'general' | 'tailored' | 'upload';

export function ResumeListPage() {
  const navigate = useNavigate();
  const { resumes, profile, upsert, remove } = useData();
  const [filter, setFilter] = useState<Filter>('all');
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [template, setTemplate] = useState<TemplateId>('classic');
  const [menuFor, setMenuFor] = useState<Resume | null>(null);
  const [renaming, setRenaming] = useState<Resume | null>(null);
  const [renameText, setRenameText] = useState('');
  const [deleting, setDeleting] = useState<Resume | null>(null);
  const afterClose = useAfterClose();

  const list = useMemo(() => {
    const sorted = [...resumes].sort((a, b) => b.updatedAt - a.updatedAt);
    if (filter === 'all') return sorted;
    if (filter === 'tailored') return sorted.filter((r) => r.source === 'tailored');
    if (filter === 'upload') return sorted.filter((r) => r.source === 'upload');
    return sorted.filter((r) => r.source === 'manual' || r.source === 'copy');
  }, [resumes, filter]);

  const create = async () => {
    if (!profile.basics.name) {
      toast('请先在个人档案里填写姓名', 'error');
      setCreating(false);
      navigate('/profile/edit');
      return;
    }
    if (profile.basics.name && !profile.basics.name.trim()) return;
    const r = newResume(profile, title.trim() || `${profile.basics.name}-${profile.basics.targetRole || '通用'}简历`, template);
    await upsert('resumes', r);
    setCreating(false);
    setTitle('');
    toast('已创建，开始编辑', 'ok');
    afterClose(() => navigate(`/resumes/${r.id}`));
  };

  return (
    <div>
      <TopBar
        title="简历"
        subtitle={`共 ${resumes.length} 份 · 支持多版本管理`}
        right={
          <>
            <button
              type="button"
              onClick={() => navigate('/resumes/upload')}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-ink-700)] active:bg-[#eef1f6]"
              aria-label="上传简历"
            >
              <Upload size={19} />
            </button>
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-brand-600)] active:bg-[var(--color-brand-50)]"
              aria-label="新建简历"
            >
              <Plus size={22} />
            </button>
          </>
        }
      />

      <div className="mt-3">
        <Segmented<Filter>
          value={filter}
          onChange={setFilter}
          size="sm"
          options={[
            { value: 'all', label: '全部' },
            { value: 'general', label: '通用' },
            { value: 'tailored', label: '针对性' },
            { value: 'upload', label: '上传' },
          ]}
        />
      </div>

      <div className="mt-3 space-y-2">
        {list.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={<FileText size={28} />}
              title={resumes.length ? '该分类下暂无简历' : '还没有简历'}
              desc="上传已有 PDF / DOCX 自动解析，或用个人档案一键生成"
              action={
                <div className="flex gap-2">
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
                    新建简历
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => navigate('/resumes/upload')}>
                    上传解析
                  </button>
                </div>
              }
            />
          </div>
        ) : (
          list.map((r) => (
            <div key={r.id} className="card px-4 py-3">
              <button type="button" className="flex w-full items-start gap-3 text-left" onClick={() => navigate(`/resumes/${r.id}`)}>
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#f1f4f8] text-[var(--color-ink-500)]">
                  <FileText size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{r.title}</p>
                  <p className="mt-0.5 text-[12px] text-[var(--color-ink-500)]">
                    {[TEMPLATES.find((t) => t.id === r.template)?.name, `${r.content.works.length} 段工作`, `${r.content.projects.length} 个项目`]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {r.source === 'tailored' && (
                      <Badge tone="brand">
                        <Target size={11} /> 针对性版本
                      </Badge>
                    )}
                    {r.source === 'upload' && (
                      <Badge>
                        <FileUp size={11} /> 上传解析
                      </Badge>
                    )}
                    {r.targetJobId && <Badge tone="neutral">已绑定岗位</Badge>}
                    <span className="text-[11.5px] text-[var(--color-ink-400)]">{relTime(r.updatedAt)}更新</span>
                  </div>
                </div>
                <span className="mt-1 flex h-8 w-8 items-center justify-center rounded-full text-[var(--color-ink-400)]">
                  <MoreHorizontal size={18} />
                </span>
              </button>
              <div className="mt-2.5 flex gap-2 border-t border-[var(--color-line)] pt-2.5">
                <button type="button" className="btn btn-sm btn-secondary flex-1" onClick={() => navigate(`/resumes/${r.id}`)}>
                  <Pencil size={13} /> 编辑
                </button>
                <button type="button" className="btn btn-sm btn-secondary flex-1" onClick={() => navigate(`/resumes/${r.id}/preview`)}>
                  <Eye size={13} /> 预览 / 导出
                </button>
                <button type="button" className="btn btn-sm btn-ghost px-3" onClick={() => setMenuFor(r)} aria-label="更多操作">
                  <MoreHorizontal size={16} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <p className="px-1 pt-4 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
        针对性简历由批量任务生成，每份都是独立副本，改动不会影响其他版本。
      </p>

      {/* 新建 */}
      <Sheet
        open={creating}
        onClose={() => setCreating(false)}
        title="新建简历"
        desc="将从个人档案预填内容，之后可独立修改"
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={create}>
            创建并编辑
          </button>
        }
      >
        <Field label="简历名称">
          <TextInput value={title} onChange={setTitle} placeholder={`${profile.basics.name || '我'}-${profile.basics.targetRole || '通用'}简历`} />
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
      </Sheet>

      {/* 更多操作 */}
      <Sheet open={Boolean(menuFor)} onClose={() => setMenuFor(null)} title={menuFor?.title}>
        <div className="space-y-1">
          <button
            type="button"
            className="row-tap rounded-[8px]"
            onClick={async () => {
              if (!menuFor) return;
              const copy = cloneResume(menuFor);
              await upsert('resumes', copy);
              setMenuFor(null);
              toast('已复制为新版本', 'ok');
              afterClose(() => navigate(`/resumes/${copy.id}`));
            }}
          >
            <Copy size={16} className="text-[var(--color-ink-500)]" /> 复制为新版本
          </button>
          <button
            type="button"
            className="row-tap rounded-[8px]"
            onClick={() => {
              if (!menuFor) return;
              setRenameText(menuFor.title);
              setRenaming(menuFor);
              setMenuFor(null);
            }}
          >
            <Pencil size={16} className="text-[var(--color-ink-500)]" /> 重命名
          </button>
          <button
            type="button"
            className="row-tap rounded-[8px]"
            onClick={() => {
              if (!menuFor) return;
              setDeleting(menuFor);
              setMenuFor(null);
            }}
          >
            <Trash2 size={16} className="text-[var(--color-danger-600)]" />
            <span className="text-[var(--color-danger-600)]">删除简历</span>
          </button>
        </div>
      </Sheet>

      {/* 重命名 */}
      <Sheet
        open={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="重命名简历"
        footer={
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={async () => {
              if (!renaming) return;
              const t = renameText.trim();
              if (!t) {
                toast('名称不能为空', 'error');
                return;
              }
              await upsert('resumes', { ...renaming, title: t, updatedAt: Date.now() });
              setRenaming(null);
              toast('已重命名', 'ok');
            }}
          >
            保存
          </button>
        }
      >
        <TextInput value={renameText} onChange={setRenameText} />
      </Sheet>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="删除这份简历？"
        desc={deleting ? `「${deleting.title}」将被永久删除，包含它关联的上传文件。` : ''}
        confirmText="删除"
        danger
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          if (deleting.fileId) await deleteOne('resumeFiles', deleting.fileId);
          await remove('resumes', deleting.id);
          setDeleting(null);
          toast('已删除', 'ok');
        }}
      />
    </div>
  );
}
