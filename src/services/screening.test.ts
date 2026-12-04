import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FILTERS,
  buildRows,
  candidateFacts,
  cityOptions,
  filterRows,
  salaryMinK,
} from '@/services/screening';
import { localGreeting } from '@/services/greeting';
import { emptyBasics } from '@/services/defaults';
import type { Job, MatchAnalysis, Resume, UserProfile } from '@/types';

const mkJob = (over: Partial<Job> = {}): Job => ({
  id: 'job_1',
  company: '星野数据',
  title: '高级后端工程师',
  city: '深圳',
  salary: '35-55K·15薪',
  education: '本科',
  experience: '5年以上',
  duties: '负责交易系统架构',
  requirements: '5 年以上 Java，熟悉 MySQL、Redis、Kafka',
  intro: '',
  url: '',
  source: '测试',
  status: 'inbox',
  dedupeKey: 'k1',
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

const profile: UserProfile = {
  id: 'me',
  basics: { ...emptyBasics(), name: '林知远', city: '深圳', targetRole: '后端工程师' },
  educations: [
    {
      id: 'e1',
      school: '华南理工大学',
      degree: '本科',
      major: '计算机',
      start: '2013.09',
      end: '2017.06',
      gpa: '',
      honors: '',
      order: 0,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  works: [
    {
      id: 'w1',
      company: '某科技',
      title: '后端工程师',
      start: '2019.07',
      end: '',
      current: true,
      duties: '',
      achievements: '',
      order: 0,
      createdAt: 1,
      updatedAt: 1,
    },
  ],
  projects: [],
  createdAt: 1,
  updatedAt: 1,
};

const resume: Resume = {
  id: 'r1',
  title: '林知远-后端',
  template: 'classic',
  source: 'manual',
  createdAt: 1,
  updatedAt: 1,
  content: {
    basics: {
      ...emptyBasics(),
      name: '林知远',
      headline: '后端',
      skills: ['Java', 'MySQL', 'Redis'],
    },
    educations: [],
    works: [
      {
        id: 'w1',
        company: '某科技',
        title: '后端工程师',
        start: '2019.07',
        end: '',
        current: true,
        duties: '负责交易系统',
        achievements: '接口 P99 降到 120ms',
        order: 0,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    projects: [
      {
        id: 'p1',
        name: '订单中台',
        role: '核心开发',
        start: '2020.01',
        end: '2020.12',
        content: '订单服务拆分',
        results: '支撑日均 300 万单',
        order: 0,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    sectionOrder: ['basics', 'summary', 'educations', 'works', 'projects', 'skills'],
  },
};

describe('薪资解析', () => {
  it('常见区间写法', () => {
    expect(salaryMinK('35-55K·15薪')).toBe(35);
    expect(salaryMinK('25~40k')).toBe(25);
    expect(salaryMinK('20K')).toBe(20);
    expect(salaryMinK('1.5-2万')).toBe(15);
    expect(salaryMinK('200元/天')).toBe(4);
    expect(salaryMinK('面议')).toBeNull();
    expect(salaryMinK('')).toBeNull();
  });
});

describe('批量筛选', () => {
  const jobs = [
    mkJob({ id: 'a', title: '后端工程师', city: '深圳', salary: '35-55K' }),
    mkJob({ id: 'b', title: '前端工程师', city: '杭州', salary: '20-30K', education: '硕士', experience: '8年以上', dedupeKey: 'k2' }),
    mkJob({ id: 'c', title: '销售经理', city: '深圳', salary: '10-15K', education: '大专', experience: '经验不限', dedupeKey: 'k3' }),
  ];
  const analyses: MatchAnalysis[] = [
    {
      id: 'an1',
      jobId: 'a',
      resumeId: 'r1',
      mode: 'local',
      overall: 82,
      skillScore: 80,
      experienceScore: 80,
      educationScore: 90,
      dutyScore: 78,
      strengths: [],
      gaps: [],
      missingSkills: [],
      suggestions: [],
      applyAdvice: '',
      promptVersion: 'local-rules-v1',
      createdAt: 10,
      updatedAt: 10,
    },
    {
      id: 'an2',
      jobId: 'b',
      resumeId: 'r1',
      mode: 'local',
      overall: 55,
      skillScore: 50,
      experienceScore: 40,
      educationScore: 60,
      dutyScore: 60,
      strengths: [],
      gaps: [],
      missingSkills: [],
      suggestions: [],
      applyAdvice: '',
      promptVersion: 'local-rules-v1',
      createdAt: 11,
      updatedAt: 11,
    },
  ];
  const facts = candidateFacts(profile);
  const rows = buildRows(jobs, analyses, new Set(['c']), facts);

  it('候选人硬条件计算', () => {
    expect(facts.eduRank).toBe(3);
    expect(facts.years).toBeGreaterThan(5);
  });

  it('硬条件可达性判断', () => {
    const b = rows.find((r) => r.job.id === 'b')!;
    expect(b.reachable).toBe(false);
    const a = rows.find((r) => r.job.id === 'a')!;
    expect(a.reachable).toBe(true);
  });

  it('默认只看未投递', () => {
    const list = filterRows(rows, DEFAULT_FILTERS);
    expect(list.map((r) => r.job.id)).not.toContain('c');
  });

  it('按匹配度阈值 + 城市过滤', () => {
    const list = filterRows(rows, { ...DEFAULT_FILTERS, minScore: 80, only: 'all' });
    expect(list.map((r) => r.job.id)).toEqual(['a']);
    const byCity = filterRows(rows, { ...DEFAULT_FILTERS, city: '杭州', only: 'all' });
    expect(byCity.map((r) => r.job.id)).toEqual(['b']);
  });

  it('薪资下限与排除词', () => {
    const rich = filterRows(rows, { ...DEFAULT_FILTERS, minSalary: 30, only: 'all' });
    expect(rich.map((r) => r.job.id)).toEqual(['a']);
    const noSales = filterRows(rows, { ...DEFAULT_FILTERS, exclude: '销售', only: 'all' });
    expect(noSales.map((r) => r.job.id)).toEqual(['a', 'b']);
  });

  it('只保留够得着的岗位', () => {
    const list = filterRows(rows, { ...DEFAULT_FILTERS, reachableOnly: true, only: 'all' });
    expect(list.map((r) => r.job.id)).toEqual(['a', 'c']);
  });

  it('排序：匹配度优先，无分析排最后', () => {
    const list = filterRows(rows, { ...DEFAULT_FILTERS, only: 'all', sort: 'match' });
    expect(list[0].job.id).toBe('a');
    expect(list[list.length - 1].job.id).toBe('c');
  });

  it('城市选项按数量排序', () => {
    const opts = cityOptions(jobs);
    expect(opts[0].city).toBe('深圳');
    expect(opts[0].count).toBe(2);
  });
});

describe('打招呼语', () => {
  it('只用真实信息且控制长度', () => {
    const text = localGreeting(mkJob(), resume);
    expect(text).toContain('林知远');
    expect(text).toContain('订单中台');
    expect(text.length).toBeLessThanOrEqual(120);
    expect(text).not.toMatch(/贵司平台|非常欣赏|期待加入/);
  });

  it('无项目时退回工作成果', () => {
    const noProject: Resume = { ...resume, content: { ...resume.content, projects: [] } };
    const text = localGreeting(mkJob(), noProject);
    expect(text).toContain('P99');
  });
});
