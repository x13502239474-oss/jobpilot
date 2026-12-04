import type { ApplicationStatus, InterviewResult } from '@/types';

type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger';

export const APP_STATUS_META: Record<ApplicationStatus, { tone: Tone; stage: number }> = {
  待投递: { tone: 'neutral', stage: 0 },
  已投递: { tone: 'brand', stage: 1 },
  已查看: { tone: 'brand', stage: 2 },
  已回复: { tone: 'ok', stage: 3 },
  笔试: { tone: 'warn', stage: 4 },
  面试: { tone: 'warn', stage: 5 },
  录用: { tone: 'ok', stage: 6 },
  拒绝: { tone: 'danger', stage: -1 },
  主动放弃: { tone: 'neutral', stage: -1 },
};

export const INTERVIEW_RESULT_TONE: Record<InterviewResult, Tone> = {
  待面试: 'brand',
  通过: 'ok',
  未通过: 'danger',
  待定: 'warn',
  已取消: 'neutral',
};

/** 回复率 / 面试率口径：已投递之后的状态才算「已投递」 */
export const isDelivered = (s: ApplicationStatus) => s !== '待投递';
export const isReplied = (s: ApplicationStatus) => ['已回复', '笔试', '面试', '录用'].includes(s);
export const isInterviewed = (s: ApplicationStatus) => ['面试', '录用'].includes(s);
export const isOffer = (s: ApplicationStatus) => s === '录用';
