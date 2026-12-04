import type { Job } from '@/types';
import { uid } from './utils';

/** 归一化去重键：公司 + 岗位 + 城市 */
export const dedupeKey = (company: string, title: string, city: string): string =>
  [company, title, city]
    .map((s) =>
      (s || '')
        .toLowerCase()
        .replace(/\s+/g, '')
        .replace(/[（(].*?[)）]/g, '')
        .replace(/[·•・\-—_/|,，.。]/g, ''),
    )
    .join('|');

const CITY_LIST = [
  '北京', '上海', '广州', '深圳', '杭州', '成都', '南京', '武汉', '西安', '苏州', '天津', '重庆',
  '长沙', '郑州', '合肥', '青岛', '厦门', '福州', '济南', '东莞', '佛山', '宁波', '无锡', '珠海',
  '大连', '沈阳', '哈尔滨', '长春', '昆明', '贵阳', '南昌', '石家庄', '太原', '兰州', '海口', '乌鲁木齐',
  '香港', '台北', '澳门',
];

export const pickCity = (text: string): string => {
  const hit = CITY_LIST.find((c) => text.includes(c));
  if (hit) return hit;
  if (/远程|remote/i.test(text)) return '远程';
  return '';
};

export const pickSalary = (text: string): string => {
  const m = text.match(/(\d{1,3}(?:\.\d)?\s*[kK千]?\s*[-~－—至]\s*\d{1,3}(?:\.\d)?\s*[kK千万])/);
  if (m) return m[1].replace(/\s+/g, '');
  const m2 = text.match(/(\d{1,3}\s*[kK]\s*[-~－—至]\s*\d{1,3}\s*[kK])/);
  if (m2) return m2[1];
  const m3 = text.match(/(\d{2,4})\s*[-~]\s*(\d{2,4})\s*元?\s*\/?\s*[天日月]/);
  if (m3) return `${m3[1]}-${m3[2]}元`;
  return '';
};

export const pickEducation = (text: string): string => {
  if (/博士/.test(text)) return '博士';
  if (/硕士|研究生/.test(text)) return '硕士';
  if (/本科|学士/.test(text)) return '本科';
  if (/大专|专科/.test(text)) return '大专';
  if (/中专|高中/.test(text)) return '中专/高中';
  return '';
};

export const pickExperience = (text: string): string => {
  const m = text.match(/(\d{1,2})\s*[-~至]\s*(\d{1,2})\s*年/);
  if (m) return `${m[1]}-${m[2]}年`;
  const m2 = text.match(/(\d{1,2})\s*年(?:以上|及以上|\+)/);
  if (m2) return `${m2[1]}年以上`;
  if (/应届|校招|实习/.test(text)) return '应届/实习';
  if (/经验不限|不限经验/.test(text)) return '经验不限';
  return '';
};

const FIELD_LABELS: { key: keyof Job | 'company' | 'title'; re: RegExp }[] = [
  { key: 'company', re: /^(?:公司|公司名称|企业)\s*[:：]\s*(.+)$/ },
  { key: 'title', re: /^(?:岗位|职位|岗位名称|职位名称)\s*[:：]\s*(.+)$/ },
  { key: 'city', re: /^(?:城市|地点|工作地点|base)\s*[:：]\s*(.+)$/i },
  { key: 'salary', re: /^(?:薪资|薪酬|待遇)\s*[:：]\s*(.+)$/ },
  { key: 'education', re: /^(?:学历|学历要求)\s*[:：]\s*(.+)$/ },
  { key: 'experience', re: /^(?:经验|工作经验|经验要求)\s*[:：]\s*(.+)$/ },
  { key: 'url', re: /^(?:链接|岗位链接|投递链接|URL)\s*[:：]\s*(https?:\/\/\S+)$/i },
  { key: 'duties', re: /^(?:岗位职责|工作职责|职责描述|工作内容)\s*[:：]\s*$/ },
  { key: 'requirements', re: /^(?:任职要求|岗位要求|任职资格|职位要求|任职条件)\s*[:：]\s*$/ },
  { key: 'intro', re: /^(?:公司介绍|公司简介|关于我们)\s*[:：]\s*$/ },
];

/** 解析单个岗位文本块：优先识别「字段：值」结构，其次用启发式规则兜底 */
export function parseJobBlock(raw: string, fallbackTitle = ''): Partial<Job> {
  const text = raw.replace(/\r\n/g, '\n').trim();
  const rows = text.split('\n');
  const out: Partial<Job> = {};
  const buckets: Record<string, string[]> = { duties: [], requirements: [], intro: [] };
  let current: 'duties' | 'requirements' | 'intro' | null = null;

  for (const row of rows) {
    const line = row.trim();
    if (!line) continue;
    let matchedField = false;
    for (const f of FIELD_LABELS) {
      const m = line.match(f.re);
      if (!m) continue;
      matchedField = true;
      if (f.key === 'duties' || f.key === 'requirements' || f.key === 'intro') {
        current = f.key;
      } else {
        const value = (m[1] ?? '').trim();
        if (value) (out as Record<string, unknown>)[f.key] = value;
        current = null;
      }
      break;
    }
    if (matchedField) continue;
    if (current) buckets[current].push(line);
    else buckets.duties.push(line);
  }

  out.duties = buckets.duties.join('\n').trim();
  out.requirements = buckets.requirements.join('\n').trim();
  out.intro = buckets.intro.join('\n').trim();

  // 启发式补全：第一行通常是「公司-岗位」或岗位名
  const head = rows.find((r) => r.trim())?.trim() ?? '';
  if (!out.title) {
    const m = head.match(/^(.+?)[\s|｜·-]{1,3}(.+)$/);
    if (m && /(工程师|经理|专员|设计师|运营|产品|开发|总监|助理|顾问|分析师|主管|架构师|实习生)/.test(m[2])) {
      out.company = out.company || m[1].trim();
      out.title = m[2].trim();
    } else if (/(工程师|经理|专员|设计师|运营|产品|开发|总监|助理|顾问|分析师|主管|架构师|实习生)/.test(head)) {
      out.title = head.slice(0, 40);
    } else {
      out.title = fallbackTitle || '未命名岗位';
    }
  }
  out.company = out.company || '';
  out.city = out.city || pickCity(text);
  out.salary = out.salary || pickSalary(text);
  out.education = out.education || pickEducation(text);
  out.experience = out.experience || pickExperience(text);
  out.url = out.url || (text.match(/https?:\/\/\S+/) ?? [''])[0];
  return out;
}

/**
 * 批量导入拆分：支持
 * 1) 分隔线（---、===、***、___）
 * 2) 「公司：xxx」起始作为新块
 * 3) 空行 + 岗位关键词兜底（仅在未识别到分隔符时）
 */
export function splitJobBlocks(input: string): string[] {
  const text = input.replace(/\r\n/g, '\n').trim();
  if (!text) return [];
  const bySep = text.split(/\n\s*(?:-{3,}|={3,}|\*{3,}|_{3,})\s*\n/);
  if (bySep.length > 1) return bySep.map((s) => s.trim()).filter((s) => s.length > 20);

  const lines = text.split('\n');
  const blocks: string[] = [];
  let buf: string[] = [];
  const isStart = (l: string) =>
    /^(?:公司|公司名称|企业)\s*[:：]/.test(l) ||
    /^(?:岗位|职位)\s*[:：]/.test(l) ||
    /^【.+】$/.test(l.trim());
  for (const l of lines) {
    if (isStart(l) && buf.filter((x) => x.trim()).length > 3) {
      blocks.push(buf.join('\n'));
      buf = [];
    }
    buf.push(l);
  }
  if (buf.length) blocks.push(buf.join('\n'));
  const cleaned = blocks.map((b) => b.trim()).filter((b) => b.length > 20);
  return cleaned.length ? cleaned : [text];
}

export const buildJob = (partial: Partial<Job>, source = '手动录入'): Job => {
  const ts = Date.now();
  const company = (partial.company ?? '').trim();
  const title = (partial.title ?? '').trim() || '未命名岗位';
  const city = (partial.city ?? '').trim();
  return {
    id: uid('job'),
    company,
    title,
    city,
    salary: partial.salary ?? '',
    education: partial.education ?? '',
    experience: partial.experience ?? '',
    duties: partial.duties ?? '',
    requirements: partial.requirements ?? '',
    intro: partial.intro ?? '',
    url: partial.url ?? '',
    source,
    status: 'inbox',
    dedupeKey: dedupeKey(company, title, city),
    createdAt: ts,
    updatedAt: ts,
  };
};
