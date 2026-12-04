import type { Basics, Resume, ResumeContent, SectionKey, TemplateId, UserProfile } from '@/types';
import { uid } from './utils';

export const emptyBasics = (): Basics => ({
  name: '',
  phone: '',
  email: '',
  city: '',
  headline: '',
  summary: '',
  targetRole: '',
  targetIndustry: '',
  expectedSalary: '',
  website: '',
  portfolio: '',
  skills: [],
  certificates: [],
  languages: [],
});

export const emptyProfile = (): UserProfile => ({
  id: 'me',
  basics: emptyBasics(),
  educations: [],
  works: [],
  projects: [],
  createdAt: Date.now(),
  updatedAt: Date.now(),
});

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  'basics',
  'summary',
  'educations',
  'works',
  'projects',
  'skills',
];

export const contentFromProfile = (p: UserProfile): ResumeContent => ({
  basics: { ...p.basics },
  educations: p.educations.map((e) => ({ ...e })),
  works: p.works.map((w) => ({ ...w })),
  projects: p.projects.map((x) => ({ ...x })),
  sectionOrder: [...DEFAULT_SECTION_ORDER],
});

export const newResume = (p: UserProfile, title: string, template: TemplateId = 'classic'): Resume => {
  const ts = Date.now();
  return {
    id: uid('res'),
    title: title || '未命名简历',
    template,
    content: contentFromProfile(p),
    source: 'manual',
    createdAt: ts,
    updatedAt: ts,
  };
};

export const cloneResume = (r: Resume, title?: string): Resume => {
  const ts = Date.now();
  return {
    ...r,
    id: uid('res'),
    title: title ?? `${r.title} 副本`,
    source: 'copy',
    baseResumeId: r.id,
    createdAt: ts,
    updatedAt: ts,
    content: {
      ...r.content,
      basics: { ...r.content.basics },
      educations: r.content.educations.map((e) => ({ ...e, id: uid('edu') })),
      works: r.content.works.map((w) => ({ ...w, id: uid('wrk') })),
      projects: r.content.projects.map((x) => ({ ...x, id: uid('prj') })),
      sectionOrder: [...r.content.sectionOrder],
    },
  };
};

export const TEMPLATES: { id: TemplateId; name: string; desc: string }[] = [
  { id: 'classic', name: '标准中文', desc: '单栏、细线分隔，最通用，适合国企/大厂网申' },
  { id: 'modern', name: '现代简约', desc: '左侧标题栏 + 右侧内容，重点突出' },
  { id: 'compact', name: '紧凑一页', desc: '字号紧凑、信息密度高，适合 5 年以上' },
];

export const emptyResumeContent = (): ResumeContent => ({
  basics: emptyBasics(),
  educations: [],
  works: [],
  projects: [],
  sectionOrder: [...DEFAULT_SECTION_ORDER],
});
