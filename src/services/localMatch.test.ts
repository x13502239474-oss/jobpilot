import { describe, expect, it } from 'vitest';
import { analyzeLocally, extractSkills, yearsOfExperience } from '@/services/localMatch';
import { localCoverLetter, tailorLocally } from '@/services/tailor';
import { emptyBasics } from '@/services/defaults';
import type { Job, Resume } from '@/types';

const job: Job = {
  id: 'job_1',
  company: '星野数据',
  title: '高级后端工程师',
  city: '深圳',
  salary: '35-55K',
  education: '本科',
  experience: '5年以上',
  duties: '负责核心交易系统架构设计与高并发性能优化',
  requirements: '5 年以上 Java 经验，熟悉 Spring Boot、MySQL、Redis、Kafka，有 Kubernetes 经验优先',
  intro: '',
  url: '',
  source: '测试',
  status: 'inbox',
  dedupeKey: 'x',
  createdAt: Date.now(),
  updatedAt: Date.now(),
};

const base: Resume = {
  id: 'res_1',
  title: '林知远-后端',
  template: 'classic',
  source: 'manual',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  content: {
    basics: {
      ...emptyBasics(),
      name: '林知远',
      phone: '13800138000',
      email: 'a@b.com',
      city: '深圳',
      headline: '6 年后端开发',
      summary: '6 年后端经验，做高并发交易系统。',
      skills: ['Java', 'Spring Boot', 'MySQL', 'Redis'],
    },
    educations: [
      {
        id: 'edu_1',
        school: '华南理工大学',
        degree: '本科',
        major: '计算机科学与技术',
        start: '2013.09',
        end: '2017.06',
        gpa: '',
        honors: '',
        order: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    works: [
      {
        id: 'wrk_1',
        company: '深圳某科技',
        title: '高级后端工程师',
        start: '2021.03',
        end: '',
        current: true,
        duties: '负责交易核心链路设计与开发',
        achievements: '接口 P99 从 480ms 降到 120ms',
        order: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    projects: [
      {
        id: 'prj_1',
        name: '订单中台',
        role: '核心开发',
        start: '2019.05',
        end: '2020.01',
        content: '负责订单服务拆分与高并发改造',
        results: '支撑日均 300 万订单',
        order: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    sectionOrder: ['basics', 'summary', 'educations', 'works', 'projects', 'skills'],
  },
};

describe('本地规则匹配', () => {
  it('技能抽取识别同义词', () => {
    const skills = extractSkills('熟悉 springboot、k8s 与 mysql');
    expect(skills).toContain('Java');
    expect(skills).toContain('Kubernetes');
    expect(skills).toContain('SQL');
  });

  it('工作年限按月份累加', () => {
    const years = yearsOfExperience(base.content);
    expect(years).toBeGreaterThan(4);
    expect(years).toBeLessThan(7);
  });

  it('四维评分在 0-100 且总体加权合理', () => {
    const a = analyzeLocally(job, base);
    for (const v of [a.overall, a.skillScore, a.experienceScore, a.educationScore, a.dutyScore]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(a.overall).toBeGreaterThan(55);
    expect(a.missingSkills).toContain('Kafka');
    expect(a.mode).toBe('local');
    expect(a.promptVersion).toBe('local-rules-v1');
  });

  it('缺失技能只提示、不编造经历', () => {
    const a = analyzeLocally(job, base);
    const all = [...a.strengths, ...a.gaps, ...a.suggestions, a.applyAdvice].join(' ');
    expect(all).toContain('Kafka');
    expect(all).not.toMatch(/精通 Kafka|已有 Kafka 经验/);
    // 建议里必须包含「不要虚构」类约束
    expect(a.suggestions.join(' ')).toMatch(/虚构|不要编造/);
  });

  it('低匹配岗位给出保守投递建议', () => {
    const hardJob: Job = {
      ...job,
      title: '算法专家',
      education: '博士',
      experience: '10年以上',
      requirements: '10 年以上机器学习经验，精通 PyTorch、TensorFlow、大模型训练',
      duties: '负责大模型预训练与分布式训练框架',
    };
    const a = analyzeLocally(hardJob, base);
    expect(a.overall).toBeLessThan(65);
    expect(a.applyAdvice).toMatch(/匹配度偏低|中等/);
    expect(a.missingSkills.length).toBeGreaterThan(0);
  });
});

describe('针对性简历生成', () => {
  it('只重排与改写，不新增技能', () => {
    const { resume, diff } = tailorLocally(job, base);
    const before = new Set(base.content.basics.skills);
    for (const s of resume.content.basics.skills) expect(before.has(s)).toBe(true);
    expect(resume.source).toBe('tailored');
    expect(resume.targetJobId).toBe(job.id);
    expect(resume.id).not.toBe(base.id);
    expect(diff.length).toBeGreaterThan(0);
  });

  it('不修改原简历（深拷贝）', () => {
    const snapshot = JSON.stringify(base);
    tailorLocally(job, base);
    expect(JSON.stringify(base)).toBe(snapshot);
  });

  it('求职信只使用真实信息', () => {
    const letter = localCoverLetter(job, base);
    expect(letter).toContain('林知远');
    expect(letter).not.toMatch(/毕业于清华|曾任职腾讯|获得过/);
  });
});
