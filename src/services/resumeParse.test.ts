import { describe, expect, it } from 'vitest';
import { parseResumeText } from '@/services/resumeParse';

const SAMPLE = `张三
后端工程师 | 13800138000 | zhangsan@example.com | 深圳 | https://github.com/zhangsan

个人简介
6 年后端开发经验，主要做高并发交易系统。

教育经历
2013.09-2017.06  华南理工大学  本科  计算机科学与技术
GPA 3.7/4.0，获校一等奖学金

工作经历
2021.03-至今  深圳某科技有限公司  高级后端工程师
负责交易核心链路的设计与开发
接口 P99 从 480ms 降到 120ms

项目经历
2019.05-2020.01  订单中台  核心开发
负责订单服务拆分与高并发改造
支撑日均 300 万订单

专业技能
Java、Spring Boot、MySQL、Redis、Kafka
`;

describe('本地简历解析', () => {
  const parsed = parseResumeText(SAMPLE);

  it('识别姓名与联系方式', () => {
    expect(parsed.content.basics.name).toBe('张三');
    expect(parsed.content.basics.phone).toBe('13800138000');
    expect(parsed.content.basics.email).toBe('zhangsan@example.com');
    expect(parsed.content.basics.city).toBe('深圳');
  });

  it('识别教育经历并拆分学校/学历/专业', () => {
    expect(parsed.content.educations).toHaveLength(1);
    const e = parsed.content.educations[0];
    expect(e.school).toBe('华南理工大学');
    expect(e.degree).toBe('本科');
    expect(e.major).toBe('计算机科学与技术');
    expect(e.start).toBe('2013.09');
    expect(e.end).toBe('2017.06');
  });

  it('识别工作经历与时间', () => {
    expect(parsed.content.works).toHaveLength(1);
    const w = parsed.content.works[0];
    expect(w.company).toBe('深圳某科技有限公司');
    expect(w.title).toBe('高级后端工程师');
    expect(w.start).toBe('2021.03');
    expect(w.current).toBe(true);
    expect(w.duties).toContain('交易核心链路');
    expect(w.achievements).toContain('480ms');
  });

  it('识别项目经历', () => {
    expect(parsed.content.projects).toHaveLength(1);
    expect(parsed.content.projects[0].name).toBe('订单中台');
    expect(parsed.content.projects[0].role).toBe('核心开发');
  });

  it('技能按分隔符拆分', () => {
    expect(parsed.content.basics.skills).toEqual(['Java', 'Spring Boot', 'MySQL', 'Redis', 'Kafka']);
  });

  it('空文本不抛错且不编造内容', () => {
    const empty = parseResumeText('');
    expect(empty.content.basics.name).toBe('');
    expect(empty.content.works).toHaveLength(0);
    expect(empty.notes.length).toBeGreaterThan(0);
  });

  it('只有噪声文本时安全降级', () => {
    const noise = parseResumeText('第 1 页 / 共 2 页\n\n\n');
    expect(noise.content.works).toHaveLength(0);
    expect(noise.content.educations).toHaveLength(0);
  });
});
