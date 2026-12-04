import type { Job, MatchAnalysis, UserProfile } from '@/types';
import { eduRankOf, yearsFromWorks } from './localMatch';

/** 「25-40K·14薪」→ 25；「1.5-2万」→ 15；「200元/天」→ 约 4.35K/月 */
export function salaryMinK(salary: string): number | null {
  if (!salary) return null;
  const s = salary.replace(/\s+/g, '');
  const k = s.match(/(\d+(?:\.\d+)?)[-~至](\d+(?:\.\d+)?)[kK]/);
  if (k) return Math.round(Number(k[1]));
  const k1 = s.match(/(\d+(?:\.\d+)?)[kK]/);
  if (k1) return Math.round(Number(k1[1]));
  const w = s.match(/(\d+(?:\.\d+)?)[-~至](\d+(?:\.\d+)?)万/);
  if (w) return Math.round(Number(w[1]) * 10);
  const w1 = s.match(/(\d+(?:\.\d+)?)万/);
  if (w1) return Math.round(Number(w1[1]) * 10);
  const day = s.match(/(\d+)元\/?[天日]/);
  if (day) return Math.round((Number(day[1]) * 21.75) / 1000);
  return null;
}

export interface CandidateFacts {
  /** 最高学历等级：1 中专 2 大专 3 本科 4 硕士 5 博士；0 未知 */
  eduRank: number;
  /** 累计工作年限 */
  years: number;
}

export function candidateFacts(profile: UserProfile): CandidateFacts {
  const eduText = profile.educations.map((e) => `${e.degree} ${e.major}`).join(' ');
  return {
    eduRank: eduRankOf(eduText),
    years: yearsFromWorks(profile.works),
  };
}

export type ScreenOnly = 'all' | 'unapplied' | 'analyzed' | 'starred' | 'linked';
export type ScreenSort = 'match' | 'recent' | 'salary';

export interface ScreenFilters {
  minScore: number;
  city: string;
  minSalary: number | null;
  /** 只保留学历/经验硬条件够得着的岗位 */
  reachableOnly: boolean;
  include: string;
  exclude: string;
  only: ScreenOnly;
  sort: ScreenSort;
}

export const DEFAULT_FILTERS: ScreenFilters = {
  minScore: 0,
  city: '',
  minSalary: null,
  reachableOnly: false,
  include: '',
  exclude: '',
  only: 'unapplied',
  sort: 'match',
};

export interface ScreenRow {
  job: Job;
  analysis?: MatchAnalysis;
  applied: boolean;
  /** 学历与经验硬条件是否满足（无要求视为满足） */
  reachable: boolean;
  salaryK: number | null;
}

const needYears = (job: Job): number | null => {
  const src = `${job.experience} ${job.requirements}`;
  const range = src.match(/(\d{1,2})\s*[-~至]\s*(\d{1,2})\s*年/);
  if (range) return Number(range[1]);
  const above = src.match(/(\d{1,2})\s*年(?:以上|及以上|\+)/);
  if (above) return Number(above[1]);
  if (/应届|校招|实习|经验不限/.test(src)) return 0;
  return null;
};

export function buildRows(
  jobs: Job[],
  analyses: MatchAnalysis[],
  appliedJobIds: Set<string>,
  facts: CandidateFacts,
): ScreenRow[] {
  const latest = new Map<string, MatchAnalysis>();
  [...analyses]
    .sort((a, b) => a.createdAt - b.createdAt)
    .forEach((a) => latest.set(a.jobId, a));

  return jobs.map((job) => {
    const analysis = latest.get(job.id);
    const jobEdu = eduRankOf(`${job.education} ${job.requirements}`);
    const jobYears = needYears(job);
    const eduOk = !jobEdu || !facts.eduRank || facts.eduRank >= jobEdu;
    const expOk = jobYears === null || jobYears === 0 || facts.years >= jobYears;
    return {
      job,
      analysis,
      applied: appliedJobIds.has(job.id),
      reachable: eduOk && expOk,
      salaryK: salaryMinK(job.salary),
    };
  });
}

export function filterRows(rows: ScreenRow[], f: ScreenFilters): ScreenRow[] {
  const inc = f.include.trim().toLowerCase();
  const ex = f.exclude
    .split(/[,，\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const list = rows.filter((r) => {
    if (r.job.status === 'archived') return false;
    if (f.only === 'unapplied' && r.applied) return false;
    if (f.only === 'analyzed' && !r.analysis) return false;
    if (f.only === 'starred' && !r.job.starred) return false;
    if (f.only === 'linked' && !r.job.url) return false;
    if (f.minScore > 0 && (r.analysis?.overall ?? -1) < f.minScore) return false;
    if (f.city && r.job.city !== f.city) return false;
    if (f.minSalary !== null && (r.salaryK ?? -1) < f.minSalary) return false;
    if (f.reachableOnly && !r.reachable) return false;
    const hay = `${r.job.title}${r.job.company}${r.job.city}${r.job.requirements}${r.job.duties}`.toLowerCase();
    if (inc && !hay.includes(inc)) return false;
    if (ex.length && ex.some((k) => hay.includes(k))) return false;
    return true;
  });

  return list.sort((a, b) => {
    if (f.sort === 'recent') return b.job.updatedAt - a.job.updatedAt;
    if (f.sort === 'salary') return (b.salaryK ?? -1) - (a.salaryK ?? -1);
    return (b.analysis?.overall ?? -1) - (a.analysis?.overall ?? -1);
  });
}

/** 从现有数据里提取可选城市（按岗位数量排序） */
export function cityOptions(jobs: Job[]): { city: string; count: number }[] {
  const map = new Map<string, number>();
  jobs.forEach((j) => {
    if (!j.city) return;
    map.set(j.city, (map.get(j.city) ?? 0) + 1);
  });
  return Array.from(map.entries())
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
}
