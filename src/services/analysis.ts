import { useData } from '@/stores/data';
import type { Job, MatchAnalysis, Resume } from '@/types';
import { analyzeLocally } from './localMatch';
import { aiMatchJob, aiTailorResume, getAIStatus, AIUnavailableError, PROMPT_VERSION } from './ai';
import { applyAITailor, tailorLocally } from './tailor';
import { uid } from './utils';

export interface MatchOutcome {
  analysis: MatchAnalysis;
  fallbackReason?: string;
}

/**
 * 统一匹配入口：
 * - preferAI=true 且服务端已配置 → 调用大模型
 * - 模型不可用 / 失败 → 自动降级为本地规则，并返回降级原因（UI 必须展示）
 */
export async function runMatch(job: Job, resume: Resume, preferAI = true): Promise<MatchOutcome> {
  const data = useData.getState();
  let fallbackReason: string | undefined;

  if (preferAI) {
    const status = await getAIStatus();
    if (status.configured) {
      try {
        const { result, model } = await aiMatchJob(job, resume);
        const analysis: MatchAnalysis = {
          id: uid('ana'),
          jobId: job.id,
          resumeId: resume.id,
          mode: 'ai',
          ...result,
          model,
          promptVersion: PROMPT_VERSION,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        await data.upsert('analyses', analysis);
        await data.upsert('jobs', { ...job, matchScore: analysis.overall, status: job.status === 'inbox' ? 'analyzed' : job.status, updatedAt: Date.now() });
        return { analysis };
      } catch (e) {
        fallbackReason =
          e instanceof AIUnavailableError
            ? '服务端未配置 AI Key，已改用本地规则分析'
            : `AI 分析失败（${e instanceof Error ? e.message : '未知错误'}），已改用本地规则分析`;
      }
    } else {
      fallbackReason = '未检测到可用的 AI 服务，已使用本地规则分析';
    }
  }

  const analysis = analyzeLocally(job, resume);
  await data.upsert('analyses', analysis);
  await data.upsert('jobs', { ...job, matchScore: analysis.overall, status: job.status === 'inbox' ? 'analyzed' : job.status, updatedAt: Date.now() });
  return { analysis, fallbackReason };
}

export interface TailorOutcome {
  resume: Resume;
  diff: string[];
  coverLetter?: string;
  selfIntro?: string;
  mode: 'ai' | 'local';
  fallbackReason?: string;
  analysis: MatchAnalysis;
}

export async function runTailor(job: Job, base: Resume, preferAI = true): Promise<TailorOutcome> {
  const data = useData.getState();

  if (preferAI) {
    const status = await getAIStatus();
    if (status.configured) {
      try {
        const { result } = await aiTailorResume(job, base);
        const resume = applyAITailor(base, job, result);
        resume.createdAt = Date.now();
        resume.updatedAt = Date.now();
        await data.upsert('resumes', resume);
        const analysis = analyzeLocally(job, resume);
        await data.upsert('analyses', analysis);
        return {
          resume,
          diff: result.diffSummary?.length ? result.diffSummary : ['已按岗位重写表述'],
          coverLetter: result.coverLetter,
          selfIntro: result.selfIntro,
          mode: 'ai',
          analysis,
        };
      } catch (e) {
        if (!(e instanceof AIUnavailableError)) {
          // 继续走本地兜底
        }
      }
    }
  }

  const local = tailorLocally(job, base);
  await data.upsert('resumes', local.resume);
  const analysis = analyzeLocally(job, local.resume);
  await data.upsert('analyses', analysis);
  return {
    resume: local.resume,
    diff: local.diff,
    mode: 'local',
    fallbackReason: preferAI ? 'AI 不可用，已使用本地规则生成（仅重排与措辞对齐）' : undefined,
    analysis,
  };
}
