import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  Download,
  FilePlus2,
  GraduationCap,
  Mail,
  MapPin,
  Pencil,
  Phone,
  FolderKanban,
  Globe,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, ProgressBar } from '@/components/ui';
import { newResume } from '@/services/defaults';
import { toast } from '@/stores/ui';

function completeness(name: string, parts: boolean[]) {
  const score = Math.round(((parts.filter(Boolean).length + (name ? 1 : 0)) / (parts.length + 1)) * 100);
  return score;
}

export function ProfilePage() {
  const navigate = useNavigate();
  const profile = useData((s) => s.profile);
  const saveResume = useData((s) => s.upsert);

  const b = profile.basics;
  const score = completeness(b.name, [
    Boolean(b.phone),
    Boolean(b.email),
    Boolean(b.city),
    Boolean(b.summary),
    Boolean(b.targetRole),
    b.skills.length > 0,
    profile.educations.length > 0,
    profile.works.length > 0,
    profile.projects.length > 0,
  ]);

  const createResume = async () => {
    if (!b.name) {
      toast('请先填写姓名', 'error');
      navigate('/profile/edit');
      return;
    }
    const r = newResume(profile, `${b.name}-${b.targetRole || '通用'}简历`, 'classic');
    await saveResume('resumes', r);
    toast('已根据档案生成简历', 'ok');
    navigate(`/resumes/${r.id}`);
  };

  const exportProfile = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobpilot-profile-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast('档案已导出', 'ok');
  };

  return (
    <div>
      <TopBar
        title="个人档案"
        subtitle="填一次，所有简历与匹配分析复用"
        right={
          <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate('/profile/edit')}>
            <Pencil size={14} /> 编辑
          </button>
        }
      />

      <div className="mt-3 space-y-4">
        <section className="card px-4 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-50)] text-[18px] font-semibold text-[var(--color-brand-700)]">
              {b.name ? b.name.slice(0, 1) : '未'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="truncate text-[18px] font-semibold">{b.name || '未填写姓名'}</h2>
                {b.targetRole && <Badge tone="brand">{b.targetRole}</Badge>}
              </div>
              <p className="mt-0.5 text-[13px] text-[var(--color-ink-500)]">{b.headline || '还没有一句话定位'}</p>
            </div>
          </div>

          <div className="mt-3 grid gap-1.5 text-[13px] text-[var(--color-ink-700)]">
            {b.phone && (
              <div className="flex items-center gap-2">
                <Phone size={14} className="text-[var(--color-ink-400)]" /> {b.phone}
              </div>
            )}
            {b.email && (
              <div className="flex items-center gap-2">
                <Mail size={14} className="text-[var(--color-ink-400)]" /> {b.email}
              </div>
            )}
            {b.city && (
              <div className="flex items-center gap-2">
                <MapPin size={14} className="text-[var(--color-ink-400)]" /> {b.city}
              </div>
            )}
            {b.website && (
              <div className="flex items-center gap-2 truncate">
                <Globe size={14} className="shrink-0 text-[var(--color-ink-400)]" /> {b.website}
              </div>
            )}
          </div>

          <div className="mt-3 border-t border-[var(--color-line)] pt-3">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="text-[var(--color-ink-500)]">档案完整度</span>
              <span className="tnum font-medium">{score}%</span>
            </div>
            <ProgressBar value={score} tone={score >= 80 ? 'ok' : score >= 50 ? 'brand' : 'warn'} />
          </div>
        </section>

        <div className="grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-primary" onClick={createResume}>
            <FilePlus2 size={16} /> 用档案生成简历
          </button>
          <button type="button" className="btn btn-secondary" onClick={exportProfile}>
            <Download size={16} /> 导出档案 JSON
          </button>
        </div>

        <section className="card px-4 py-3.5">
          <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">求职意向</h2>
          <dl className="mt-2 grid grid-cols-2 gap-y-2 text-[13.5px]">
            <dt className="text-[var(--color-ink-500)]">目标岗位</dt>
            <dd>{b.targetRole || '—'}</dd>
            <dt className="text-[var(--color-ink-500)]">期望行业</dt>
            <dd>{b.targetIndustry || '—'}</dd>
            <dt className="text-[var(--color-ink-500)]">期望薪资</dt>
            <dd>{b.expectedSalary || '—'}</dd>
            <dt className="text-[var(--color-ink-500)]">所在城市</dt>
            <dd>{b.city || '—'}</dd>
          </dl>
        </section>

        {b.summary && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">个人简介</h2>
            <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed">{b.summary}</p>
          </section>
        )}

        {(b.skills.length > 0 || b.certificates.length > 0 || b.languages.length > 0) && (
          <section className="card px-4 py-3.5">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">技能与证书</h2>
            {b.skills.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {b.skills.map((s) => (
                  <span key={s} className="chip">
                    {s}
                  </span>
                ))}
              </div>
            )}
            {b.certificates.length > 0 && (
              <p className="mt-2 text-[13px] text-[var(--color-ink-700)]">证书：{b.certificates.join('、')}</p>
            )}
            {b.languages.length > 0 && (
              <p className="mt-1 text-[13px] text-[var(--color-ink-700)]">语言：{b.languages.join('、')}</p>
            )}
          </section>
        )}

        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">工作经历</h2>
            <span className="text-[12px] text-[var(--color-ink-400)]">{profile.works.length} 段</span>
          </div>
          <div className="card overflow-hidden">
            {profile.works.length === 0 ? (
              <EmptyState
                icon={<Briefcase size={24} />}
                title="还没有工作经历"
                desc="匹配分析会依据工作经历判断年限与经验匹配度"
                action={
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate('/profile/edit')}>
                    去添加
                  </button>
                }
              />
            ) : (
              <div className="hairline-list">
                {profile.works.map((w) => (
                  <div key={w.id} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[14.5px] font-medium">{w.company}</p>
                      <span className="shrink-0 text-[12px] text-[var(--color-ink-500)] tnum">
                        {w.start} – {w.current ? '至今' : w.end}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[var(--color-ink-500)]">{w.title}</p>
                    {w.achievements && (
                      <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] text-[var(--color-ink-700)]">
                        {w.achievements}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">教育经历</h2>
            <span className="text-[12px] text-[var(--color-ink-400)]">{profile.educations.length} 段</span>
          </div>
          <div className="card overflow-hidden">
            {profile.educations.length === 0 ? (
              <EmptyState icon={<GraduationCap size={24} />} title="还没有教育经历" />
            ) : (
              <div className="hairline-list">
                {profile.educations.map((e) => (
                  <div key={e.id} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[14.5px] font-medium">{e.school}</p>
                      <span className="shrink-0 text-[12px] text-[var(--color-ink-500)] tnum">
                        {e.start} – {e.end}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[var(--color-ink-500)]">
                      {[e.degree, e.major, e.gpa && `GPA ${e.gpa}`].filter(Boolean).join(' · ')}
                    </p>
                    {e.honors && <p className="mt-0.5 text-[12.5px] text-[var(--color-ink-700)]">{e.honors}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">项目经历</h2>
            <span className="text-[12px] text-[var(--color-ink-400)]">{profile.projects.length} 段</span>
          </div>
          <div className="card overflow-hidden">
            {profile.projects.length === 0 ? (
              <EmptyState icon={<FolderKanban size={24} />} title="还没有项目经历" desc="项目是证明能力最直接的材料" />
            ) : (
              <div className="hairline-list">
                {profile.projects.map((p) => (
                  <div key={p.id} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[14.5px] font-medium">{p.name}</p>
                      <span className="shrink-0 text-[12px] text-[var(--color-ink-500)] tnum">
                        {[p.start, p.end].filter(Boolean).join(' – ')}
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[var(--color-ink-500)]">{p.role}</p>
                    {p.results && (
                      <p className="mt-1 line-clamp-2 whitespace-pre-line text-[13px] text-[var(--color-ink-700)]">
                        {p.results}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <p className="px-1 pb-2 text-[11.5px] leading-relaxed text-[var(--color-ink-400)]">
          档案只保存在本机浏览器。只有在使用 AI 功能时，才会把与任务相关的档案内容发送给你配置的模型服务。
        </p>
      </div>
    </div>
  );
}
