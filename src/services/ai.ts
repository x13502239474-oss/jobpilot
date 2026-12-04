import { useData } from '@/stores/data';
import type {
  AIKind,
  Basics,
  Education,
  InterviewQuestion,
  Job,
  ProjectExperience,
  Resume,
  ResumeContent,
  WorkExperience,
} from '@/types';
import { uid } from './utils';
import { DEFAULT_SECTION_ORDER } from './defaults';

export const PROMPT_VERSION = 'v1.3';

export class AIUnavailableError extends Error {
  constructor(msg = 'AI 服务未配置') {
    super(msg);
    this.name = 'AIUnavailableError';
  }
}

export interface AIStatus {
  configured: boolean;
  provider: string | null;
  model: string | null;
  /** 服务端是否可用（能否连上 /api） */
  reachable: boolean;
  message?: string;
}

const apiBase = () => useData.getState().settings.apiBase.replace(/\/$/, '');
const url = (p: string) => `${apiBase()}${p}`;

export async function getAIStatus(): Promise<AIStatus> {
  try {
    const res = await fetch(url('/api/ai/status'), { headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      configured: boolean;
      provider: string | null;
      model: string | null;
      message?: string;
    };
    return { ...data, reachable: true };
  } catch {
    return { configured: false, provider: null, model: null, reachable: false };
  }
}

interface CompleteOptions {
  kind: AIKind;
  system: string;
  user: string;
  refId?: string;
  timeoutMs?: number;
  retries?: number;
}

const inflight = new Set<string>();

async function completeJSON<T>(opts: CompleteOptions): Promise<{ data: T; model: string }> {
  const key = `${opts.kind}:${opts.refId ?? ''}`;
  if (inflight.has(key)) throw new Error('该任务正在处理中，请勿重复提交');
  inflight.add(key);
  try {
    return await doComplete<T>(opts);
  } finally {
    inflight.delete(key);
  }
}

async function doComplete<T>(opts: CompleteOptions): Promise<{ data: T; model: string }> {
  const { kind, system, user, refId } = opts;
  const timeoutMs = opts.timeoutMs ?? 90000;
  const retries = opts.retries ?? 2;
  const started = Date.now();

  const jobId = uid('aijob');
  const ts = Date.now();
  await useData.getState().upsert('aiJobs', {
    id: jobId,
    kind,
    status: 'running',
    refId,
    promptVersion: PROMPT_VERSION,
    attempts: 0,
    createdAt: ts,
    updatedAt: ts,
  });

  let lastErr: unknown = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url('/api/ai/complete'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, system, user, promptVersion: PROMPT_VERSION }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const payload = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        data?: T;
        model?: string;
        error?: string;
        code?: string;
      };
      if (!res.ok || !payload.ok) {
        if (res.status === 501 || payload.code === 'AI_NOT_CONFIGURED') {
          throw new AIUnavailableError(payload.error ?? '服务端未配置 AI Key');
        }
        // 4xx（除 429）不重试
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          throw new Error(payload.error ?? `AI 请求失败（HTTP ${res.status}）`);
        }
        throw new Error(payload.error ?? `AI 请求失败（HTTP ${res.status}）`);
      }
      const model = payload.model ?? 'unknown';
      const ms = Date.now() - started;
      await useData.getState().upsert('aiJobs', {
        id: jobId,
        kind,
        status: 'success',
        refId,
        model,
        promptVersion: PROMPT_VERSION,
        attempts: attempt,
        createdAt: ts,
        updatedAt: Date.now(),
      });
      await useData.getState().upsert('aiUsageLogs', {
        id: uid('usage'),
        kind,
        model,
        ok: true,
        ms,
        inputChars: system.length + user.length,
        outputChars: JSON.stringify(payload.data ?? '').length,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      return { data: payload.data as T, model };
    } catch (e) {
      clearTimeout(timer);
      lastErr = e;
      if (e instanceof AIUnavailableError) break;
      const msg = e instanceof Error ? e.message : String(e);
      if (/正在处理中/.test(msg)) break;
      if (attempt === retries) break;
      await new Promise((r) => setTimeout(r, 800 * Math.pow(2, attempt)));
    }
  }

  const message =
    lastErr instanceof Error
      ? lastErr.name === 'AbortError'
        ? 'AI 请求超时，请稍后重试'
        : lastErr.message
      : 'AI 请求失败';
  await useData.getState().upsert('aiJobs', {
    id: jobId,
    kind,
    status: 'failed',
    refId,
    promptVersion: PROMPT_VERSION,
    attempts: retries,
    error: message,
    createdAt: ts,
    updatedAt: Date.now(),
  });
  await useData.getState().upsert('aiUsageLogs', {
    id: uid('usage'),
    kind,
    model: 'unknown',
    ok: false,
    ms: Date.now() - started,
    inputChars: system.length + user.length,
    outputChars: 0,
    error: message,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  if (lastErr instanceof AIUnavailableError) throw lastErr;
  throw new Error(message);
}

/* ------------------------------- 提示词 ------------------------------- */

const GUARD = `硬性规则：
1) 只能使用输入材料中已有的信息，严禁虚构学历、公司、职位、时间、项目、技能、证书、业绩数字。
2) 如果材料缺失某字段，返回空字符串或空数组，不要猜测。
3) 所有输出必须是合法 JSON，不要输出 Markdown 代码块、注释或多余文字。
4) 中文输出，术语保持原样。`;

const resumeDigest = (r: Resume) => ({
  title: r.title,
  basics: r.content.basics,
  educations: r.content.educations.map((e) => ({
    school: e.school, degree: e.degree, major: e.major, start: e.start, end: e.end, honors: e.honors,
  })),
  works: r.content.works.map((w) => ({
    company: w.company, title: w.title, start: w.start, end: w.end, current: w.current,
    duties: w.duties, achievements: w.achievements,
  })),
  projects: r.content.projects.map((p) => ({
    name: p.name, role: p.role, start: p.start, end: p.end, content: p.content, results: p.results,
  })),
});

/* ------------------------------ 简历解析 ------------------------------ */

interface ParsedResumeAI {
  basics?: Partial<Basics>;
  educations?: Partial<Education>[];
  works?: Partial<WorkExperience>[];
  projects?: Partial<ProjectExperience>[];
  skills?: string[];
  certificates?: string[];
  languages?: string[];
  summary?: string;
  notes?: string[];
}

export async function aiParseResume(rawText: string): Promise<{ content: ResumeContent; notes: string[]; model: string }> {
  const system = `你是严谨的中文简历解析器，把简历纯文本转成结构化 JSON。${GUARD}
输出结构：
{"basics":{"name":"","phone":"","email":"","city":"","headline":"","summary":"","website":""},
 "educations":[{"school":"","degree":"","major":"","start":"YYYY.MM","end":"YYYY.MM","gpa":"","honors":""}],
 "works":[{"company":"","title":"","start":"","end":"","current":false,"duties":"","achievements":""}],
 "projects":[{"name":"","role":"","start":"","end":"","content":"","results":""}],
 "skills":[""],"certificates":[""],"languages":[""],"notes":["解析中不确定的点"]}`;
  const user = `简历纯文本如下（可能含排版噪声，请忽略页眉页脚）：\n<<<\n${rawText.slice(0, 12000)}\n>>>`;
  const { data, model } = await completeJSON<ParsedResumeAI>({ kind: 'resume_parse', system, user });

  const ts = Date.now();
  const content: ResumeContent = {
    basics: {
      name: data.basics?.name ?? '',
      phone: data.basics?.phone ?? '',
      email: data.basics?.email ?? '',
      city: data.basics?.city ?? '',
      headline: data.basics?.headline ?? '',
      summary: data.basics?.summary ?? data.summary ?? '',
      targetRole: '',
      targetIndustry: '',
      expectedSalary: '',
      website: data.basics?.website ?? '',
      portfolio: '',
      skills: data.skills ?? [],
      certificates: data.certificates ?? [],
      languages: data.languages ?? [],
    },
    educations: (data.educations ?? []).map((e, i) => ({
      id: uid('edu'),
      school: e.school ?? '',
      degree: e.degree ?? '',
      major: e.major ?? '',
      start: e.start ?? '',
      end: e.end ?? '',
      gpa: e.gpa ?? '',
      honors: e.honors ?? '',
      order: i,
      createdAt: ts,
      updatedAt: ts,
    })),
    works: (data.works ?? []).map((w, i) => ({
      id: uid('wrk'),
      company: w.company ?? '',
      title: w.title ?? '',
      start: w.start ?? '',
      end: w.end ?? '',
      current: Boolean(w.current),
      duties: w.duties ?? '',
      achievements: w.achievements ?? '',
      order: i,
      createdAt: ts,
      updatedAt: ts,
    })),
    projects: (data.projects ?? []).map((p, i) => ({
      id: uid('prj'),
      name: p.name ?? '',
      role: p.role ?? '',
      start: p.start ?? '',
      end: p.end ?? '',
      content: p.content ?? '',
      results: p.results ?? '',
      order: i,
      createdAt: ts,
      updatedAt: ts,
    })),
    sectionOrder: [...DEFAULT_SECTION_ORDER],
  };
  return { content, notes: data.notes ?? [], model };
}

/* ------------------------------ 岗位匹配 ------------------------------ */

export interface AIMatchResult {
  overall: number;
  skillScore: number;
  experienceScore: number;
  educationScore: number;
  dutyScore: number;
  strengths: string[];
  gaps: string[];
  missingSkills: string[];
  suggestions: string[];
  applyAdvice: string;
}

export async function aiMatchJob(job: Job, resume: Resume): Promise<{ result: AIMatchResult; model: string }> {
  const system = `你是资深中文招聘顾问，对「简历」和「岗位 JD」做匹配分析。${GUARD}
评分口径：overall 综合、skillScore 技能、experienceScore 经验、educationScore 学历、dutyScore 职责匹配，均为 0-100 整数。
每条 strengths / gaps 必须引用材料中的具体内容；missingSkills 只列 JD 要求但简历中完全没有的技能。
输出结构：
{"overall":0,"skillScore":0,"experienceScore":0,"educationScore":0,"dutyScore":0,
 "strengths":[""],"gaps":[""],"missingSkills":[""],"suggestions":[""],"applyAdvice":""}
suggestions 必须是可执行动作，且不得建议编造经历。`;
  const user = `【岗位 JD】
公司：${job.company}
岗位：${job.title}
城市：${job.city}｜薪资：${job.salary}｜学历：${job.education}｜经验：${job.experience}
职责：
${job.duties.slice(0, 4000)}
要求：
${job.requirements.slice(0, 4000)}

【简历】
${JSON.stringify(resumeDigest(resume)).slice(0, 9000)}`;
  const { data, model } = await completeJSON<AIMatchResult>({ kind: 'job_match', system, user, refId: job.id });
  const clampScore = (n: unknown) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));
  return {
    model,
    result: {
      overall: clampScore(data.overall),
      skillScore: clampScore(data.skillScore),
      experienceScore: clampScore(data.experienceScore),
      educationScore: clampScore(data.educationScore),
      dutyScore: clampScore(data.dutyScore),
      strengths: data.strengths ?? [],
      gaps: data.gaps ?? [],
      missingSkills: data.missingSkills ?? [],
      suggestions: data.suggestions ?? [],
      applyAdvice: data.applyAdvice ?? '',
    },
  };
}

/* ---------------------------- 针对性简历生成 ---------------------------- */

export interface TailorResult {
  title: string;
  summary: string;
  skills: string[];
  workOrder: string[];
  projectOrder: string[];
  workRewrites: { company: string; duties: string; achievements: string }[];
  projectRewrites: { name: string; content: string; results: string }[];
  diffSummary: string[];
  coverLetter: string;
  selfIntro: string;
}

export async function aiTailorResume(
  job: Job,
  resume: Resume,
): Promise<{ result: TailorResult; model: string }> {
  const system = `你是中文简历定制专家。基于候选人真实简历，为特定岗位重排与改写表达，使其更贴合 JD。${GUARD}
禁止新增任何未在简历中出现的公司、项目、技能、数字。可以：调整顺序、合并同类表述、把已有职责改写得更贴近 JD 关键词、重写个人简介。
workRewrites / projectRewrites 必须逐条对应原简历中的条目（company / name 必须与原文一致），只改写 duties/achievements/content/results 的措辞。
输出结构：
{"title":"简历文件标题，如 张三-字节跳动-后端工程师","summary":"重写后的个人简介",
 "skills":["按岗位相关度排序的技能，只能来自原简历"],
 "workOrder":["按相关度排序的公司名"],"projectOrder":["按相关度排序的项目名"],
 "workRewrites":[{"company":"","duties":"","achievements":""}],
 "projectRewrites":[{"name":"","content":"","results":""}],
 "diffSummary":["改动点，如：将XX项目提到首位"],
 "coverLetter":"150-250字求职信，只用真实经历","selfIntro":"60秒自我介绍口语稿"}`;
  const user = `【目标岗位】
${job.company} · ${job.title} · ${job.city} · ${job.salary}
职责：${job.duties.slice(0, 3000)}
要求：${job.requirements.slice(0, 3000)}

【候选人真实简历】
${JSON.stringify(resumeDigest(resume)).slice(0, 9000)}`;
  const { data, model } = await completeJSON<TailorResult>({
    kind: 'batch_resume',
    system,
    user,
    refId: job.id,
    timeoutMs: 120000,
  });
  return { result: data, model };
}

/* ------------------------------ 面试准备 ------------------------------ */

export async function aiInterviewQuestions(
  job: Job,
  resume: Resume,
): Promise<{ questions: InterviewQuestion[]; selfIntro: string; tips: string[]; model: string }> {
  const system = `你是中文面试教练。基于岗位 JD 与候选人真实简历，生成高概率面试题与答题要点。${GUARD}
每个问题必须能从简历中找到可举证的经历；若找不到，points 里要提示「需要你补充真实案例，不要编造」。
输出结构：
{"questions":[{"q":"","points":[""],"evidence":"引用的简历条目"}],"selfIntro":"60秒自我介绍","tips":["面试准备建议"]}`;
  const user = `【岗位】${job.company} · ${job.title}
职责：${job.duties.slice(0, 2500)}
要求：${job.requirements.slice(0, 2500)}

【简历】${JSON.stringify(resumeDigest(resume)).slice(0, 8000)}`;
  const { data, model } = await completeJSON<{
    questions: InterviewQuestion[];
    selfIntro: string;
    tips: string[];
  }>({ kind: 'interview_questions', system, user, refId: job.id });
  return { questions: data.questions ?? [], selfIntro: data.selfIntro ?? '', tips: data.tips ?? [], model };
}

export async function aiReviewAnswer(
  question: string,
  answer: string,
  job: Job,
): Promise<{ feedback: string; improved: string; score: number; model: string }> {
  const system = `你是严格但建设性的中文面试官。评估候选人对面试题的回答，指出逻辑、结构（STAR）、证据强度的问题。${GUARD}
不得替候选人编造经历，改进版本只能使用回答里已有的信息，用【】标注需要候选人自己补充真实数据的位置。
输出结构：{"score":0-100,"feedback":"","improved":""}`;
  const user = `岗位：${job.company} · ${job.title}
问题：${question}
候选人回答：${answer}`;
  const { data, model } = await completeJSON<{ score: number; feedback: string; improved: string }>({
    kind: 'interview_review',
    system,
    user,
    refId: job.id,
  });
  return { ...data, model };
}

/* ---------------------------- JD 结构化（批量） ---------------------------- */

export async function aiParseJDs(text: string): Promise<{ jobs: Partial<Job>[]; model: string }> {
  const system = `你是招聘信息抽取器。把用户粘贴的多条岗位文本拆成结构化数组。${GUARD}
输出结构：{"jobs":[{"company":"","title":"","city":"","salary":"","education":"","experience":"","duties":"","requirements":"","intro":"","url":""}]}
按文本顺序输出，一条岗位一个对象，不要合并，不要遗漏。`;
  const { data, model } = await completeJSON<{ jobs: Partial<Job>[] }>({
    kind: 'jd_parse',
    system,
    user: text.slice(0, 12000),
    timeoutMs: 120000,
  });
  return { jobs: data.jobs ?? [], model };
}

/* ---------------------------- 打招呼语（平台首句） ---------------------------- */

export async function aiGreeting(job: Job, resume: Resume): Promise<{ text: string; model: string }> {
  const system = `你是中文求职助手，帮候选人在招聘平台写「第一句打招呼」。${GUARD}
要求：60-100 字；口语化、具体、有信息量；不谄媚、不堆形容词、不写「贵司平台很好」这类空话；
必须包含一个来自简历的真实亮点（项目/成果/技能）；不得虚构任何经历。
输出结构：{"text":""}`;
  const user = `【岗位】${job.company} · ${job.title}
要求：${job.requirements.slice(0, 1800)}

【简历】${JSON.stringify(resumeDigest(resume)).slice(0, 5000)}`;
  const { data, model } = await completeJSON<{ text: string }>({
    kind: 'cover_letter',
    system,
    user,
    refId: job.id,
  });
  return { text: (data.text ?? '').trim(), model };
}
