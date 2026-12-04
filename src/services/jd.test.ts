import { describe, expect, it } from 'vitest';
import { buildJob, dedupeKey, parseJobBlock, pickCity, pickExperience, pickSalary, splitJobBlocks } from '@/services/jd';

describe('岗位文本解析', () => {
  it('识别「字段：值」结构', () => {
    const job = parseJobBlock(
      [
        '公司：星野数据',
        '岗位：高级后端工程师',
        '城市：深圳',
        '薪资：35-55K·15薪',
        '学历：本科',
        '经验：5年以上',
        '',
        '岗位职责：',
        '1. 负责核心交易系统开发；',
        '',
        '任职要求：',
        '1. 5 年以上 Java 经验；',
        '2. 熟悉 MySQL、Redis。',
      ].join('\n'),
    );
    expect(job.company).toBe('星野数据');
    expect(job.title).toBe('高级后端工程师');
    expect(job.city).toBe('深圳');
    expect(job.salary).toBe('35-55K·15薪');
    expect(job.education).toBe('本科');
    expect(job.experience).toBe('5年以上');
    expect(job.duties).toContain('核心交易系统');
    expect(job.requirements).toContain('MySQL');
  });

  it('无字段标签时用启发式兜底', () => {
    const job = parseJobBlock('某公司-前端工程师\n深圳 20-30K\n熟悉 React 与 TypeScript');
    expect(job.title).toBe('前端工程师');
    expect(job.company).toBe('某公司');
    expect(job.city).toBe('深圳');
  });

  it('分隔线拆分多个岗位', () => {
    const text = [
      '公司：A\n岗位：后端工程师\n城市：深圳\n职责：负责服务端开发与维护，保障稳定性',
      '---',
      '公司：B\n岗位：前端工程师\n城市：杭州\n职责：负责前端页面开发与性能优化工作',
    ].join('\n');
    const blocks = splitJobBlocks(text);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toContain('A');
    expect(blocks[1]).toContain('B');
  });

  it('「公司：」作为新块起点', () => {
    const text = [
      '公司：A\n岗位：后端工程师\n城市：深圳\n职责：负责服务端开发与维护，保障系统稳定性',
      '公司：B\n岗位：数据分析师\n城市：北京\n职责：负责指标体系搭建与业务分析工作',
    ].join('\n');
    expect(splitJobBlocks(text)).toHaveLength(2);
  });

  it('城市 / 薪资 / 经验抽取', () => {
    expect(pickCity('工作地点：成都')).toBe('成都');
    expect(pickCity('支持远程办公')).toBe('远程');
    expect(pickSalary('薪资 25-40K·14薪')).toBe('25-40K');
    expect(pickExperience('要求 3-5 年经验')).toBe('3-5年');
    expect(pickExperience('欢迎应届毕业生')).toBe('应届/实习');
  });

  it('去重键忽略空格与括号内容', () => {
    expect(dedupeKey('字节跳动', '后端工程师（交易）', '深圳')).toBe(
      dedupeKey('字节 跳动', '后端工程师', '深圳'),
    );
    expect(dedupeKey('A公司', '后端', '深圳')).not.toBe(dedupeKey('B公司', '后端', '深圳'));
  });

  it('buildJob 生成稳定字段', () => {
    const job = buildJob({ company: ' A ', title: ' 后端 ' }, '测试');
    expect(job.company).toBe('A');
    expect(job.title).toBe('后端');
    expect(job.status).toBe('inbox');
    expect(job.source).toBe('测试');
    expect(job.id).toMatch(/^job_/);
  });
});
