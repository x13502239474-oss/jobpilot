import type { Basics, Education, ProjectExperience, ResumeContent, WorkExperience } from '@/types';
import { emptyBasics, DEFAULT_SECTION_ORDER } from './defaults';
import { uid } from './utils';

/**
 * 本地简历文本结构化（不调用大模型）
 * 用于「AI 未配置」时也能完成上传解析，或在 AI 结果基础上做兜底补全。
 * 只从文本中抽取，不补写任何不存在的内容。
 */

const SECTION_MAP: { re: RegExp; key: string }[] = [
  { re: /^(个人信息|基本信息|个人资料)/, key: 'basics' },
  { re: /^(教育经历|教育背景|学习经历)/, key: 'educations' },
  { re: /^(工作经历|工作经验|职业经历|实习经历)/, key: 'works' },
  { re: /^(项目经历|项目经验|项目实践)/, key: 'projects' },
  { re: /^(专业技能|技能特长|技能|技能证书|证书)/, key: 'skills' },
  { re: /^(自我评价|个人简介|个人总结|自我介绍)/, key: 'summary' },
  { re: /^(荣誉奖项|获奖情况|荣誉)/, key: 'honors' },
];

const DATE_RE =
  /((?:19|20)\d{2}\s*[.\-/年]?\s*(?:0?[1-9]|1[0-2])?\s*月?)\s*[-~—–－至到]{1,2}\s*((?:19|20)\d{2}\s*[.\-/年]?\s*(?:0?[1-9]|1[0-2])?\s*月?|至今|现在|目前|present)/i;

const isHeading = (line: string): string | null => {
  const t = line.replace(/[\s:：|｜]/g, '');
  if (t.length > 14) return null;
  for (const s of SECTION_MAP) if (s.re.test(t)) return s.key;
  return null;
};

const clean = (s: string) => s.replace(/^[•·▪◦\-*—–\s]+/, '').trim();

export interface ParsedResume {
  content: ResumeContent;
  notes: string[];
  rawText: string;
}

export function parseResumeText(raw: string): ParsedResume {
  const text = raw.replace(/\r\n?/g, '\n');
  const allLines = text.split('\n').map((l) => l.trimEnd());
  const notes: string[] = [];

  /* 联系方式 */
  const phone = (text.match(/(?<!\d)(1[3-9]\d{9})(?!\d)/) ?? [])[1] ?? '';
  const email = (text.match(/[\w.+-]+@[\w-]+\.[\w.]+/) ?? [])[0] ?? '';
  const cityMatch = text.match(/(北京|上海|广州|深圳|杭州|成都|南京|武汉|西安|苏州|天津|重庆|长沙|合肥|厦门|青岛|郑州|济南|大连|沈阳|宁波|无锡)/);
  const linkMatch = text.match(/https?:\/\/(?:www\.)?[\w./-]+/);

  /* 姓名：首屏前 8 行里，2-4 个中文字符且不含关键词 */
  let name = '';
  for (const line of allLines.slice(0, 8)) {
    const t = line.trim();
    if (/^[\u4e00-\u9fa5]{2,4}$/.test(t) && !/(简历|个人|求职|应聘)/.test(t)) {
      name = t;
      break;
    }
  }

  /* 分段 */
  const sections: Record<string, string[]> = { header: [] };
  let current = 'header';
  for (const line of allLines) {
    const key = isHeading(line);
    if (key) {
      current = key;
      sections[current] = sections[current] ?? [];
      continue;
    }
    sections[current] = sections[current] ?? [];
    sections[current].push(line);
  }

  const headerText = sections.header.join('\n');
  const headline =
    headerText
      .split('\n')
      .map((l) => l.trim())
      .find((l) => /(工程师|经理|专员|设计师|运营|产品|开发|总监|助理|顾问|分析师|主管|架构师|实习)/.test(l) && l.length < 40) ?? '';

  const basics: Basics = {
    ...emptyBasics(),
    name,
    phone,
    email,
    city: cityMatch?.[1] ?? '',
    headline: clean(headline).slice(0, 60),
    summary: (sections.summary ?? []).map(clean).filter(Boolean).join('\n'),
    website: linkMatch?.[0] ?? '',
    skills: [],
  };

  /* 技能：中英逗号 / 顿号 / 空格分隔 */
  const skillLines = (sections.skills ?? []).map(clean).filter(Boolean);
  const skills = new Set<string>();
  for (const l of skillLines) {
    l.replace(/^(专业技能|技能特长|技能)[:：]?/, '')
      .split(/[,，、;；/|｜]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length <= 24)
      .forEach((s) => skills.add(s));
  }
  basics.skills = Array.from(skills).slice(0, 40);
  if (!basics.skills.length) notes.push('未识别到技能栏，可手动补充');

  /* 教育 */
  const educations: Education[] = [];
  const eduLines = (sections.educations ?? []).filter((l) => l.trim());
  for (const entry of groupEntries(eduLines)) {
    const { range, rest } = splitRange(entry.lines);
    // 中文简历常见「学校  学历  专业」写在一行，按连续空格 / 竖线拆分
    const parts = (rest[0] ?? '').split(/\s{2,}|[|｜]+/).map((x) => x.trim()).filter(Boolean);
    const school = parts[0] ?? rest[0] ?? '';
    const degreeLine = rest.find((l) => /(本科|硕士|博士|大专|专科|学士|研究生|MBA|高中)/.test(l)) ?? parts[1] ?? rest[1] ?? '';
    const degree = (degreeLine.match(/(本科|硕士|博士|大专|专科|学士|研究生|MBA|高中)/) ?? [])[1] ?? '';
    const majorCandidates = parts.filter((x) => x !== school && x !== degree && !/(本科|硕士|博士|大专|专科|学士|研究生|MBA|高中)/.test(x));
    const major = majorCandidates[0] ?? degreeLine.replace(degree, '').replace(/^[\s·|｜]+/, '').trim();
    if (!school) continue;
    educations.push({
      id: uid('edu'),
      school: school.slice(0, 40),
      degree,
      major: major.slice(0, 40),
      start: range?.[1] ?? '',
      end: range?.[2] ?? '',
      gpa: (entry.lines.join(' ').match(/(?:GPA|绩点)[:：]?\s*([\d.]+\/?[\d.]*)/i) ?? [])[1] ?? '',
      honors: entry.lines.filter((l) => /(奖学金|优秀|荣誉|奖项)/.test(l)).join(' ').slice(0, 120),
      order: educations.length,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }

  /* 工作 */
  const works: WorkExperience[] = [];
  for (const entry of groupEntries((sections.works ?? []).filter((l) => l.trim()))) {
    const { range, rest } = splitRange(entry.lines);
    const parts = (rest[0] ?? '').split(/\s{2,}|[|｜]+/).map((x) => x.trim()).filter(Boolean);
    const company = parts[0] ?? rest[0] ?? '';
    const title = parts[1] ?? rest[1] ?? '';
    // 公司/职位写在同一行时，正文从 rest[1] 开始；分成两行时从 rest[2] 开始
    const body = rest.slice(parts[1] ? 1 : 2).map(clean).filter(Boolean);
    if (!company) continue;
    const achievements = body.filter((l) => /\d/.test(l)).join('\n');
    const duties = body.filter((l) => !/\d/.test(l)).join('\n') || body.join('\n');
    works.push({
      id: uid('wrk'),
      company: company.slice(0, 40),
      title: title.slice(0, 40),
      start: range?.[1] ?? '',
      end: range?.[2] ?? '',
      current: /至今|现在|目前|present/i.test(range?.[2] ?? ''),
      duties: duties.slice(0, 1200),
      achievements: achievements.slice(0, 800),
      order: works.length,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }

  /* 项目 */
  const projects: ProjectExperience[] = [];
  for (const entry of groupEntries((sections.projects ?? []).filter((l) => l.trim()))) {
    const { range, rest } = splitRange(entry.lines);
    const nameParts = (rest[0] ?? '').split(/\s{2,}|[|｜]+/).map((x) => x.trim()).filter(Boolean);
    const nameLine = nameParts[0] ?? rest[0] ?? '';
    const body = rest.slice(1).map(clean).filter(Boolean);
    if (!nameLine) continue;
    projects.push({
      id: uid('prj'),
      name: nameLine.slice(0, 50),
      role: (nameParts[1] ?? body.find((l) => /(负责|角色|担任)/.test(l)) ?? rest[1] ?? '').slice(0, 40),
      start: range?.[1] ?? '',
      end: range?.[2] ?? '',
      content: body.join('\n').slice(0, 1200),
      results: body.filter((l) => /\d/.test(l)).join('\n').slice(0, 600),
      order: projects.length,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }

  if (!educations.length) notes.push('未识别到教育经历');
  if (!works.length) notes.push('未识别到工作经历');
  if (!projects.length) notes.push('未识别到项目经历');

  return {
    content: {
      basics,
      educations,
      works,
      projects,
      sectionOrder: [...DEFAULT_SECTION_ORDER],
    },
    notes,
    rawText: text,
  };
}

interface Group {
  lines: string[];
}

/** 以「出现日期区间」为分界，把连续行聚合成一条经历 */
function groupEntries(lines: string[]): Group[] {
  const groups: Group[] = [];
  let buf: string[] = [];
  for (const line of lines) {
    const hasDate = DATE_RE.test(line);
    if (hasDate && buf.filter((l) => l.trim()).length >= 1) {
      // 日期行如果是新条目开头（上一组已有内容），先提交上一组
      const prevHasDate = buf.some((l) => DATE_RE.test(l));
      if (prevHasDate) {
        groups.push({ lines: buf });
        buf = [];
      }
    }
    buf.push(line);
  }
  if (buf.filter((l) => l.trim()).length) groups.push({ lines: buf });
  return groups;
}

function splitRange(lines: string[]): { range: RegExpMatchArray | null; rest: string[] } {
  let range: RegExpMatchArray | null = null;
  const rest: string[] = [];
  for (const l of lines) {
    const m = l.match(DATE_RE);
    if (m && !range) {
      range = m;
      const remain = l.replace(DATE_RE, '').trim();
      if (remain) rest.push(remain);
      continue;
    }
    if (l.trim()) rest.push(l.trim());
  }
  if (range) {
    range = [range[0], (range[1] ?? '').trim(), (range[2] ?? '').trim()] as unknown as RegExpMatchArray;
  }
  return { range, rest };
}
