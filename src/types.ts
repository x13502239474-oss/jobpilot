/**
 * JobPilot 领域模型
 * 所有实体均带 id / createdAt / updatedAt，统一由仓储层（db/repo.ts）落库。
 */

export type ID = string;

export interface Timestamped {
  createdAt: number;
  updatedAt: number;
}

/* ------------------------------- 个人档案 ------------------------------- */

export interface Basics {
  name: string;
  phone: string;
  email: string;
  city: string;
  /** 一句话定位，例如「5 年前端 / 可视化方向」 */
  headline: string;
  summary: string;
  targetRole: string;
  targetIndustry: string;
  expectedSalary: string;
  website: string;
  portfolio: string;
  skills: string[];
  certificates: string[];
  languages: string[];
}

export interface Education extends Timestamped {
  id: ID;
  school: string;
  degree: string;
  major: string;
  start: string;
  end: string;
  gpa: string;
  honors: string;
  order: number;
}

export interface WorkExperience extends Timestamped {
  id: ID;
  company: string;
  title: string;
  start: string;
  end: string;
  current: boolean;
  duties: string;
  achievements: string;
  order: number;
}

export interface ProjectExperience extends Timestamped {
  id: ID;
  name: string;
  role: string;
  start: string;
  end: string;
  content: string;
  results: string;
  order: number;
}

export interface UserProfile extends Timestamped {
  id: 'me';
  basics: Basics;
  educations: Education[];
  works: WorkExperience[];
  projects: ProjectExperience[];
}

/* -------------------------------- 简历 -------------------------------- */

export type SectionKey = 'basics' | 'summary' | 'educations' | 'works' | 'projects' | 'skills';

export const SECTION_LABELS: Record<SectionKey, string> = {
  basics: '基本信息',
  summary: '个人简介',
  educations: '教育经历',
  works: '工作经历',
  projects: '项目经历',
  skills: '技能证书',
};

export type TemplateId = 'classic' | 'modern' | 'compact';

export interface ResumeContent {
  basics: Basics;
  educations: Education[];
  works: WorkExperience[];
  projects: ProjectExperience[];
  sectionOrder: SectionKey[];
}

export type ResumeSource = 'manual' | 'upload' | 'tailored' | 'copy';

export interface Resume extends Timestamped {
  id: ID;
  title: string;
  template: TemplateId;
  content: ResumeContent;
  source: ResumeSource;
  /** 针对性简历关联的岗位 */
  targetJobId?: ID;
  baseResumeId?: ID;
  /** 简历文件（上传的 PDF/DOCX） */
  fileId?: ID;
  note?: string;
}

export interface ResumeFile extends Timestamped {
  id: ID;
  resumeId?: ID;
  name: string;
  size: number;
  mime: string;
  blob: Blob;
}

/* -------------------------------- 岗位 -------------------------------- */

export type JobStatus = 'inbox' | 'analyzed' | 'applied' | 'archived';

export interface Job extends Timestamped {
  id: ID;
  company: string;
  title: string;
  city: string;
  salary: string;
  education: string;
  experience: string;
  duties: string;
  requirements: string;
  intro: string;
  url: string;
  source: string;
  status: JobStatus;
  /** 去重键：公司+岗位+城市 归一化 */
  dedupeKey: string;
  /** 最近一次匹配分（冗余字段，便于列表排序） */
  matchScore?: number;
  starred?: boolean;
}

/* ------------------------------ 匹配分析 ------------------------------ */

export type AnalysisMode = 'ai' | 'local';

export interface MatchAnalysis extends Timestamped {
  id: ID;
  jobId: ID;
  resumeId: ID;
  mode: AnalysisMode;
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
  /** 模型标识 + 提示词版本，便于回溯 */
  model?: string;
  promptVersion: string;
}

/* ------------------------------ 批量任务 ------------------------------ */

export type BatchItemStatus =
  | 'pending'
  | 'analyzing'
  | 'analyzed'
  | 'reviewed'
  | 'exported'
  | 'failed';

export type BatchStatus = 'draft' | 'running' | 'paused' | 'done';

export interface BatchJob extends Timestamped {
  id: ID;
  name: string;
  resumeId: ID;
  status: BatchStatus;
  /** 使用的模型 / 模式 */
  mode: AnalysisMode;
}

export interface BatchItem extends Timestamped {
  id: ID;
  batchId: ID;
  jobId: ID;
  status: BatchItemStatus;
  analysisId?: ID;
  /** 该岗位生成的针对性简历 */
  resumeId?: ID;
  coverLetter?: string;
  selfIntro?: string;
  /** 修改前后差异说明 */
  diffSummary?: string[];
  error?: string;
  attempts: number;
}

/* ------------------------------ 投递管理 ------------------------------ */

export const APPLICATION_STATUS = [
  '待投递',
  '已投递',
  '已查看',
  '已回复',
  '笔试',
  '面试',
  '录用',
  '拒绝',
  '主动放弃',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUS)[number];

export interface ApplicationEvent {
  at: number;
  status: ApplicationStatus;
  note?: string;
}

export interface Application extends Timestamped {
  id: ID;
  company: string;
  title: string;
  jobId?: ID;
  resumeId?: ID;
  appliedAt: string;
  channel: string;
  salary: string;
  contact: string;
  status: ApplicationStatus;
  notes: string;
  url: string;
  history: ApplicationEvent[];
}

/* ------------------------------ 面试管理 ------------------------------ */

export type InterviewResult = '待面试' | '通过' | '未通过' | '待定' | '已取消';
export type InterviewMode = '现场' | '视频' | '电话';

export interface InterviewQuestion {
  q: string;
  /** 答题要点，来自用户真实经历 */
  points: string[];
  /** 关联到的用户经历 */
  evidence?: string;
}

export interface InterviewPrep extends Timestamped {
  id: ID;
  interviewId: ID;
  selfIntro: string;
  questions: InterviewQuestion[];
  tips: string[];
  mode: AnalysisMode;
  model?: string;
}

export interface Interview extends Timestamped {
  id: ID;
  applicationId?: ID;
  company: string;
  title: string;
  /** ISO 本地时间字符串，例如 2026-05-01T14:30 */
  at: string;
  interviewer: string;
  mode: InterviewMode;
  location: string;
  link: string;
  result: InterviewResult;
}

export interface InterviewNote extends Timestamped {
  id: ID;
  interviewId: ID;
  content: string;
  /** 模拟问答：问题 / 我的回答 / AI 反馈 */
  kind: 'note' | 'mock';
  question?: string;
  answer?: string;
  feedback?: string;
}

/* ------------------------------- AI 任务 ------------------------------- */

export type AIKind =
  | 'resume_parse'
  | 'jd_parse'
  | 'resume_optimize'
  | 'job_match'
  | 'batch_resume'
  | 'cover_letter'
  | 'interview_questions'
  | 'interview_review';

export type AIJobStatus = 'queued' | 'running' | 'success' | 'failed';

export interface AIJob extends Timestamped {
  id: ID;
  kind: AIKind;
  status: AIJobStatus;
  refId?: ID;
  error?: string;
  model?: string;
  promptVersion: string;
  attempts: number;
}

export interface AIUsageLog extends Timestamped {
  id: ID;
  kind: AIKind;
  model: string;
  ok: boolean;
  ms: number;
  inputChars: number;
  outputChars: number;
  error?: string;
}

/* ------------------------------- 草稿 -------------------------------- */

export interface Draft {
  key: string;
  data: unknown;
  savedAt: number;
}
