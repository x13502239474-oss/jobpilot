import type { Job, Resume } from '@/types';
import { analyzeLocally, diffSummary, extractSkills, yearsOfExperience } from './localMatch';
import { cloneResume } from './defaults';
import { uid } from './utils';
import type { TailorResult } from './ai';

/**
 * 针对性简历生成（本地规则版）
 * 只做：排序、取舍、措辞对齐 —— 绝不新增经历、技能或数字。
 */
export function tailorLocally(job: Job, base: Resume): { resume: Resume; diff: string[]; analysisId: string } {
  const next = cloneResume(base, `${base.content.basics.name || '我'}-${job.company || '目标公司'}-${job.title}`);
  next.source = 'tailored';
  next.targetJobId = job.id;
  next.baseResumeId = base.id;

  const jd = `${job.requirements}\n${job.duties}`;
  const req = extractSkills(jd).map((s) => s.toLowerCase());

  const relevance = (text: string) => {
    const t = text.toLowerCase();
    return req.reduce((acc, s) => (t.includes(s) ? acc + 1 : acc), 0);
  };

  // 技能：与 JD 相关的排在前面，其余保持原顺序
  next.content.basics.skills = [...base.content.basics.skills].sort((a, b) => relevance(b) - relevance(a));

  // 工作 / 项目：相关度排序（稳定排序，相关度相同保持原顺序）
  next.content.works = [...base.content.works]
    .map((w, i) => ({ w, i, r: relevance(`${w.company}${w.title}${w.duties}${w.achievements}`) }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .map(({ w }, i) => ({ ...w, order: i }));

  next.content.projects = [...base.content.projects]
    .map((p, i) => ({ p, i, r: relevance(`${p.name}${p.content}${p.results}`) }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .map(({ p }, i) => ({ ...p, order: i }));

  // 模块顺序：项目相关度高时前置
  const topProjectRel = next.content.projects.slice(0, 1).map((p) => relevance(`${p.name}${p.content}${p.results}`))[0] ?? 0;
  if (topProjectRel >= 2) {
    const order = next.content.sectionOrder.filter((k) => k !== 'projects');
    const idx = order.indexOf('works');
    next.content.sectionOrder = idx >= 0 ? [...order.slice(0, idx), 'projects', ...order.slice(idx)] : [...order, 'projects'];
  }

  // 简介：仅在原有信息基础上重写，不添加新事实
  const years = yearsOfExperience(base.content);
  const matched = extractSkills(jd).filter((s) =>
    base.content.basics.skills.some((x) => x.toLowerCase().includes(s.toLowerCase())) ||
    `${base.content.basics.summary}${base.content.works.map((w) => w.duties + w.achievements).join('')}`.toLowerCase().includes(s.toLowerCase()),
  );
  const parts: string[] = [];
  if (base.content.basics.headline) parts.push(base.content.basics.headline);
  else if (years > 0) parts.push(`${years} 年相关经验`);
  if (matched.length) parts.push(`熟悉 ${matched.slice(0, 5).join('、')}`);
  parts.push(`目标岗位：${job.title}${job.company ? `（${job.company}）` : ''}`);
  const summary = parts.filter(Boolean).join('；') + '。';
  next.content.basics.summary = summary.length > 20 ? summary : base.content.basics.summary;
  next.content.basics.targetRole = job.title;

  const analysis = analyzeLocally(job, next);
  return { resume: next, diff: diffSummary(job, base, next), analysisId: analysis.id };
}

/** 把 AI 改写结果应用到简历副本（逐条匹配原文条目，匹配不到就保留原文） */
export function applyAITailor(base: Resume, job: Job, r: TailorResult): Resume {
  const next = cloneResume(base, r.title || `${base.content.basics.name || '我'}-${job.company}-${job.title}`);
  next.source = 'tailored';
  next.targetJobId = job.id;
  next.baseResumeId = base.id;
  if (r.summary) next.content.basics.summary = r.summary;
  if (r.skills?.length) {
    // 只接受原简历中真实存在的技能，防止模型凭空加技能
    const owned = new Set(base.content.basics.skills.map((s) => s.toLowerCase()));
    const filtered = r.skills.filter((s) => owned.has(s.toLowerCase()));
    next.content.basics.skills = filtered.length ? filtered : base.content.basics.skills;
  }
  if (r.workRewrites?.length) {
    next.content.works = base.content.works.map((w) => {
      const hit = r.workRewrites.find((x) => x.company === w.company);
      return hit ? { ...w, duties: hit.duties || w.duties, achievements: hit.achievements || w.achievements } : w;
    });
  }
  if (r.projectRewrites?.length) {
    next.content.projects = base.content.projects.map((p) => {
      const hit = r.projectRewrites.find((x) => x.name === p.name);
      return hit ? { ...p, content: hit.content || p.content, results: hit.results || p.results } : p;
    });
  }
  if (r.workOrder?.length) {
    const idx = new Map(r.workOrder.map((c, i) => [c, i]));
    next.content.works = [...next.content.works].sort(
      (a, b) => (idx.get(a.company) ?? 99) - (idx.get(b.company) ?? 99),
    );
  }
  if (r.projectOrder?.length) {
    const idx = new Map(r.projectOrder.map((c, i) => [c, i]));
    next.content.projects = [...next.content.projects].sort((a, b) => (idx.get(a.name) ?? 99) - (idx.get(b.name) ?? 99));
  }
  return next;
}

export const newAnalysisId = () => uid('ana');

/* ---------------------------- 求职信（本地） ---------------------------- */

/**
 * 本地求职信：只用简历中真实存在的信息拼接，不添加任何未提供的经历或数据。
 */
export function localCoverLetter(job: Job, resume: Resume): string {
  const b = resume.content.basics;
  const years = yearsOfExperience(resume.content);
  const matched = extractSkills(`${job.requirements}\n${job.duties}`).filter((s) =>
    resume.content.basics.skills.some((x) => x.toLowerCase().includes(s.toLowerCase())),
  );
  const latest = resume.content.works[0];
  const line1 = `您好，我是${b.name || '（姓名）'}，${years > 0 ? `有 ${years} 年相关工作经验` : '应届求职'}，看到贵司「${job.title}」岗位后希望应聘。`;
  const line2 = matched.length
    ? `我的经历中与岗位直接相关的是：${matched.slice(0, 5).join('、')}。`
    : latest
      ? `我最近在${latest.company}担任${latest.title}。`
      : '';
  const line3 = latest?.achievements
    ? `在${latest.company}期间的主要成果：${latest.achievements.split('\n')[0]}`
    : resume.content.projects[0]?.results
      ? `在「${resume.content.projects[0].name}」项目中：${resume.content.projects[0].results.split('\n')[0]}`
      : '';
  const line4 = `随信附上针对该岗位调整过的简历，期待有机会进一步沟通。`;
  return [line1, line2, line3, line4].filter(Boolean).join('\n');
}

/* ---------------------------- 批量导出 ---------------------------- */

const resumeToMarkdown = (r: Resume): string => {
  const c = r.content;
  const out: string[] = [`## ${c.basics.name || '姓名'}`, ''];
  const contact = [c.basics.phone, c.basics.email, c.basics.city, c.basics.website].filter(Boolean).join(' · ');
  if (c.basics.headline) out.push(`**${c.basics.headline}**`, '');
  if (contact) out.push(contact, '');
  if (c.basics.summary) out.push('### 个人简介', '', c.basics.summary, '');
  if (c.educations.length) {
    out.push('### 教育经历', '');
    c.educations.forEach((e) => {
      out.push(`**${e.school}** ${[e.degree, e.major].filter(Boolean).join(' · ')}  `);
      out.push(`${[e.start, e.end].filter(Boolean).join(' – ')}${e.honors ? `  \n${e.honors}` : ''}`, '');
    });
  }
  if (c.works.length) {
    out.push('### 工作经历', '');
    c.works.forEach((w) => {
      out.push(`**${w.company}** ${w.title}  `);
      out.push(`${[w.start, w.current ? '至今' : w.end].filter(Boolean).join(' – ')}`, '');
      if (w.duties) out.push(w.duties.split('\n').map((l) => `- ${l}`).join('\n'), '');
      if (w.achievements) out.push(w.achievements.split('\n').map((l) => `- ${l}`).join('\n'), '');
    });
  }
  if (c.projects.length) {
    out.push('### 项目经历', '');
    c.projects.forEach((p) => {
      out.push(`**${p.name}** ${p.role}  `);
      out.push(`${[p.start, p.end].filter(Boolean).join(' – ')}`, '');
      if (p.content) out.push(p.content, '');
      if (p.results) out.push(p.results, '');
    });
  }
  if (c.basics.skills.length) out.push('### 技能', '', c.basics.skills.join('、'), '');
  if (c.basics.certificates.length) out.push('### 证书', '', c.basics.certificates.join('、'), '');
  return out.join('\n');
};

export function batchMarkdown(
  batch: { name: string; createdAt: number },
  items: { jobId: string; resumeId?: string; analysisId?: string; coverLetter?: string; selfIntro?: string; diffSummary?: string[] }[],
  jobs: Job[],
  resumes: Resume[],
  analyses: { id: string; overall: number; skillScore: number; experienceScore: number; educationScore: number; dutyScore: number; applyAdvice: string; missingSkills: string[] }[],
): string {
  const head = [
    `# ${batch.name}`,
    '',
    `> 导出时间：${new Date().toLocaleString('zh-CN')}`,
    `> 共 ${items.length} 份定制简历`,
    '',
    '| # | 公司 | 岗位 | 匹配度 | 简历版本 |',
    '|---|------|------|--------|----------|',
  ];
  items.forEach((it, i) => {
    const j = jobs.find((x) => x.id === it.jobId);
    const a = analyses.find((x) => x.id === it.analysisId);
    const r = resumes.find((x) => x.id === it.resumeId);
    head.push(`| ${i + 1} | ${j?.company ?? '—'} | ${j?.title ?? '—'} | ${a?.overall ?? '—'} | ${r?.title ?? '—'} |`);
  });
  head.push('');

  const body: string[] = [];
  items.forEach((it, i) => {
    const j = jobs.find((x) => x.id === it.jobId);
    const a = analyses.find((x) => x.id === it.analysisId);
    const r = resumes.find((x) => x.id === it.resumeId);
    body.push('---', '', `# ${i + 1}. ${j?.company ?? ''} · ${j?.title ?? ''}`, '');
    if (j) body.push(`- 城市：${j.city || '—'}｜薪资：${j.salary || '—'}｜学历：${j.education || '—'}｜经验：${j.experience || '—'}`);
    if (j?.url) body.push(`- 岗位链接：${j.url}`);
    if (a) {
      body.push(`- 匹配度：${a.overall}（技能 ${a.skillScore} / 经验 ${a.experienceScore} / 学历 ${a.educationScore} / 职责 ${a.dutyScore}）`);
      body.push(`- 投递建议：${a.applyAdvice}`);
      if (a.missingSkills.length) body.push(`- 简历未体现：${a.missingSkills.join('、')}`);
    }
    if (it.diffSummary?.length) body.push(`- 定制改动：${it.diffSummary.join('；')}`);
    body.push('');
    if (it.coverLetter) body.push('## 求职信', '', it.coverLetter, '');
    if (it.selfIntro) body.push('## 自我介绍', '', it.selfIntro, '');
    if (r) body.push('---', '', resumeToMarkdown(r));
  });
  return [...head, ...body].join('\n');
}
