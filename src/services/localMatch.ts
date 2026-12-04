import type { Job, MatchAnalysis, Resume, ResumeContent } from '@/types';
import { clamp, uid } from './utils';

/**
 * 本地规则匹配引擎（不调用大模型）
 * 设计原则：所有结论必须能追溯到简历 / JD 原文，绝不生成用户没写过的经历。
 * 输出会明确标注 mode='local'，UI 上展示为「本地规则分析」。
 */

const SKILL_DICT: Record<string, string[]> = {
  JavaScript: ['javascript', 'js', 'es6'],
  TypeScript: ['typescript', 'ts'],
  React: ['react', 'react.js', 'reactjs'],
  Vue: ['vue', 'vue.js', 'vue3'],
  Angular: ['angular'],
  'Node.js': ['node', 'node.js', 'nodejs', 'nestjs'],
  Java: ['java', 'spring', 'springboot', 'spring boot'],
  Python: ['python', 'django', 'flask', 'fastapi'],
  Go: ['golang', 'go语言'],
  Rust: ['rust'],
  'C++': ['c++', 'cpp'],
  C: ['c语言'],
  'C#': ['c#', '.net', 'dotnet'],
  PHP: ['php', 'laravel'],
  SQL: ['sql', 'mysql', 'postgres', 'postgresql', 'oracle'],
  Redis: ['redis'],
  Kafka: ['kafka'],
  Docker: ['docker', '容器化'],
  Kubernetes: ['kubernetes', 'k8s'],
  Linux: ['linux', 'unix'],
  Git: ['git', 'gitlab', 'github'],
  'CI/CD': ['ci/cd', 'jenkins', '流水线', '持续集成'],
  AWS: ['aws', '亚马逊云'],
  '阿里云': ['阿里云', 'aliyun'],
  '腾讯云': ['腾讯云'],
  '微服务': ['微服务', 'microservice', '服务治理'],
  '分布式系统': ['分布式', '高并发', '高可用'],
  '数据分析': ['数据分析', '数据建模', '指标体系'],
  '机器学习': ['机器学习', 'machine learning', 'ml'],
  '深度学习': ['深度学习', 'deep learning', '神经网络'],
  PyTorch: ['pytorch'],
  TensorFlow: ['tensorflow'],
  '大模型': ['大模型', 'llm', 'gpt', 'rag', 'prompt', 'agent'],
  '数据可视化': ['数据可视化', 'echarts', 'd3', '图表'],
  Figma: ['figma'],
  Sketch: ['sketch'],
  'UI设计': ['ui设计', '界面设计', '视觉设计'],
  '交互设计': ['交互设计', 'ux'],
  '用户研究': ['用户研究', '用户调研', '访谈'],
  '产品设计': ['产品设计', '需求分析', 'prd', '原型'],
  '项目管理': ['项目管理', '敏捷', 'scrum', 'pm'],
  '运营': ['运营', '用户增长', '活动策划', '内容运营'],
  '市场推广': ['市场推广', '品牌', '投放', 'sem'],
  '销售': ['销售', '客户开发', 'bd'],
  '财务': ['财务', '会计', '报表', '税务'],
  '人力资源': ['人力资源', '招聘', 'hr', '薪酬'],
  Excel: ['excel', 'vlookup', '透视表'],
  PPT: ['ppt', 'powerpoint', '汇报材料'],
  '英语': ['英语', 'english', 'cet-6', 'cet6', '雅思', '托福'],
  '日语': ['日语', 'jlpt'],
  '沟通协作': ['沟通', '协作', '跨部门'],
  '带团队': ['带团队', '团队管理', '管理团队', 'mentor'],
};

const STOP = new Set([
  '的', '了', '和', '与', '及', '或', '在', '对', '为', '是', '有', '并', '等', '中', '上', '下',
  '我们', '公司', '岗位', '职位', '工作', '要求', '负责', '相关', '以上', '具备', '熟悉', '了解',
  '能力', '经验', '优先', '良好', '较强', '以及', '能够', '进行', '通过', '根据', '完成',
]);

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

export function extractSkills(text: string): string[] {
  const t = norm(text);
  const found: string[] = [];
  for (const [canonical, aliases] of Object.entries(SKILL_DICT)) {
    if (aliases.some((a) => t.includes(norm(a)))) found.push(canonical);
  }
  return found;
}

const resumeText = (c: ResumeContent): string =>
  [
    c.basics.headline,
    c.basics.summary,
    c.basics.targetRole,
    c.basics.skills.join(' '),
    c.basics.certificates.join(' '),
    c.basics.languages.join(' '),
    ...c.educations.map((e) => `${e.school} ${e.degree} ${e.major} ${e.honors}`),
    ...c.works.map((w) => `${w.company} ${w.title} ${w.duties} ${w.achievements}`),
    ...c.projects.map((p) => `${p.name} ${p.role} ${p.content} ${p.results}`),
  ]
    .filter(Boolean)
    .join('\n');

export function yearsFromWorks(works: { start: string; end: string; current: boolean }[]): number {
  let months = 0;
  for (const w of works) {
    const start = parseMonth(w.start);
    const end = w.current ? new Date() : parseMonth(w.end);
    if (!start || !end) continue;
    months += Math.max(0, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
  }
  return Math.round((months / 12) * 10) / 10;
}

export function yearsOfExperience(c: ResumeContent): number {
  return yearsFromWorks(c.works);
}

function parseMonth(v: string): Date | null {
  if (!v) return null;
  const m = v.match(/(\d{4})\D*(\d{1,2})?/);
  if (!m) return null;
  return new Date(Number(m[1]), Math.max(0, Number(m[2] ?? 1) - 1), 1);
}

const EDU_RANK: Record<string, number> = {
  中专: 1, 高中: 1, 大专: 2, 专科: 2, 本科: 3, 学士: 3, 硕士: 4, 研究生: 4, 博士: 5, MBA: 4,
};

export function eduRankOf(text: string): number {
  let best = 0;
  for (const [k, v] of Object.entries(EDU_RANK)) if (text.includes(k)) best = Math.max(best, v);
  return best;
}

const EDU_NAME: Record<number, string> = { 1: '中专/高中', 2: '大专', 3: '本科', 4: '硕士', 5: '博士' };

const bigrams = (text: string): Set<string> => {
  const clean = text.replace(/[\s\p{P}]/gu, '');
  const set = new Set<string>();
  for (let i = 0; i < clean.length - 1; i++) {
    const g = clean.slice(i, i + 2);
    if (!STOP.has(g)) set.add(g);
  }
  return set;
};

const overlap = (a: Set<string>, b: Set<string>): number => {
  if (!a.size || !b.size) return 0;
  let hit = 0;
  a.forEach((x) => {
    if (b.has(x)) hit++;
  });
  return hit / Math.min(a.size, b.size);
};

const requiredYears = (job: Job): number | null => {
  const src = `${job.experience} ${job.requirements}`;
  const range = src.match(/(\d{1,2})\s*[-~至]\s*(\d{1,2})\s*年/);
  if (range) return Number(range[1]);
  const above = src.match(/(\d{1,2})\s*年(?:以上|及以上|\+)/);
  if (above) return Number(above[1]);
  if (/应届|校招|实习|经验不限/.test(src)) return 0;
  return null;
};

export function analyzeLocally(job: Job, resume: Resume): MatchAnalysis {
  const c = resume.content;
  const rText = resumeText(c);
  const jdReq = `${job.requirements}\n${job.duties}`;
  const required = extractSkills(jdReq);
  const owned = new Set([...extractSkills(rText), ...c.basics.skills.map((s) => s.trim())].filter(Boolean));
  const ownedNorm = new Set(Array.from(owned).map(norm));
  const matched = required.filter((s) => ownedNorm.has(norm(s)));
  const missing = required.filter((s) => !ownedNorm.has(norm(s)));

  const skillScore = required.length
    ? clamp(Math.round((matched.length / required.length) * 100))
    : owned.size > 0
      ? 60
      : 0;

  const needYears = requiredYears(job);
  const myYears = yearsOfExperience(c);
  let experienceScore = 60;
  if (needYears === null) experienceScore = myYears > 0 ? 70 : 50;
  else if (needYears === 0) experienceScore = 85;
  else if (myYears >= needYears) experienceScore = clamp(80 + Math.min(20, (myYears - needYears) * 5));
  else experienceScore = clamp(Math.round((myYears / needYears) * 75));

  const myEduRank = eduRankOf(
    c.educations.map((e) => `${e.degree} ${e.major}`).join(' ') || c.basics.summary,
  );
  const needEduRank = eduRankOf(`${job.education} ${job.requirements}`);
  let educationScore = 75;
  if (!needEduRank) educationScore = myEduRank ? 80 : 55;
  else if (myEduRank >= needEduRank) educationScore = 95;
  else if (myEduRank === needEduRank - 1) educationScore = 60;
  else educationScore = 35;

  const dutyScore = clamp(Math.round(overlap(bigrams(job.duties || job.requirements), bigrams(rText)) * 160));

  const overall = clamp(
    Math.round(skillScore * 0.4 + dutyScore * 0.25 + experienceScore * 0.2 + educationScore * 0.15),
  );

  const strengths: string[] = [];
  if (matched.length) strengths.push(`技能覆盖 ${matched.length}/${required.length} 项：${matched.slice(0, 8).join('、')}`);
  if (needYears !== null && myYears >= needYears) strengths.push(`工作经历 ${myYears} 年，满足「${needYears} 年以上」要求`);
  if (needEduRank && myEduRank >= needEduRank) strengths.push(`学历为${EDU_NAME[myEduRank]}，满足岗位学历要求`);
  if (dutyScore >= 55) strengths.push('岗位职责与简历中的项目/工作描述重合度较高');
  if (c.projects.length >= 2) strengths.push(`有 ${c.projects.length} 段项目经历可支撑岗位职责举证`);
  if (!strengths.length) strengths.push('已读取到基础信息，建议先补充技能与项目经历再重新分析');

  const gaps: string[] = [];
  if (missing.length) gaps.push(`JD 提到但简历中未体现：${missing.slice(0, 10).join('、')}`);
  if (needYears !== null && myYears < needYears) gaps.push(`要求 ${needYears} 年经验，简历可核实经历约 ${myYears} 年`);
  if (needEduRank && myEduRank < needEduRank) gaps.push(`岗位要求${EDU_NAME[needEduRank]}，简历为${EDU_NAME[myEduRank] || '未填写'}`);
  if (dutyScore < 40) gaps.push('简历描述与岗位职责关键词重合度偏低，HR 初筛时不易命中');
  if (!c.works.length) gaps.push('未填写工作经历，无法评估经验匹配');

  const suggestions: string[] = [];
  if (missing.length)
    suggestions.push(
      `若你确实具备 ${missing.slice(0, 4).join('、')} 相关经历，请在项目或工作描述中写清具体做法与结果；若不具备，不要虚构，可改为强调可迁移能力`,
    );
  if (dutyScore < 55)
    suggestions.push(`把岗位职责中的核心动词（如「搭建」「优化」「负责」）对应到你真实做过的项目上，逐条改写为「动作 + 方法 + 量化结果」`);
  if (c.basics.summary.length < 40)
    suggestions.push('个人简介偏短，建议用 2-3 句话说明「年限 + 方向 + 代表成果」，与目标岗位对齐');
  if (!c.basics.skills.length) suggestions.push('技能栏为空，建议按「熟练 / 了解」分组列出真实掌握的技能');
  if (c.works.some((w) => !w.achievements.trim())) suggestions.push('部分工作经历只有职责没有成果，建议补充可量化业绩（如性能提升 30%、覆盖用户 10 万）');
  if (!suggestions.length) suggestions.push('整体匹配较好，建议按岗位调整技能顺序与项目排序，把最相关的放在最前');

  const applyAdvice =
    overall >= 80
      ? '匹配度高，建议优先投递；投递前把最相关的 2 个项目提到前面。'
      : overall >= 65
        ? '可以投递，建议先按建议做一轮针对性修改，重点补齐缺失技能的表述。'
        : overall >= 50
          ? '匹配度中等，建议先确认岗位硬性要求（学历/年限）是否可放宽，再决定是否投入时间定制简历。'
          : '匹配度偏低，若岗位硬性条件不满足，建议把精力放在更匹配的岗位上。';

  return {
    id: uid('ana'),
    jobId: job.id,
    resumeId: resume.id,
    mode: 'local',
    overall,
    skillScore,
    experienceScore,
    educationScore,
    dutyScore,
    strengths,
    gaps,
    missingSkills: missing,
    suggestions,
    applyAdvice,
    promptVersion: 'local-rules-v1',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

/** 生成针对性简历时的差异摘要（本地规则） */
export function diffSummary(job: Job, base: Resume, next: Resume): string[] {
  const out: string[] = [];
  const req = extractSkills(`${job.requirements}\n${job.duties}`);
  const baseSkills = new Set(base.content.basics.skills.map(norm));
  const added = next.content.basics.skills.filter((s) => !baseSkills.has(norm(s)));
  if (added.length) out.push(`技能栏前置/补充：${added.slice(0, 6).join('、')}`);
  const orderedWorks = next.content.works.map((w) => w.company).join(' → ');
  if (orderedWorks !== base.content.works.map((w) => w.company).join(' → '))
    out.push('工作经历按与岗位相关度重新排序');
  const hitProjects = next.content.projects.filter((p) =>
    req.some((s) => norm(`${p.name}${p.content}${p.results}`).includes(norm(s))),
  );
  if (hitProjects.length) out.push(`优先展示相关项目：${hitProjects.map((p) => p.name).slice(0, 3).join('、')}`);
  if (next.content.basics.summary !== base.content.basics.summary) out.push('个人简介按岗位方向重写');
  if (next.title !== base.title) out.push(`简历命名：${next.title}`);
  return out.length ? out : ['未做结构性改动，仅调整了标题'];
}
