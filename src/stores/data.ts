import { create } from 'zustand';
import {
  clearStore,
  getAll,
  getOne,
  putMany,
  putOne,
  deleteOne,
  type StoreName,
} from '@/db/idb';
import type {
  AIJob,
  AIUsageLog,
  Application,
  BatchItem,
  BatchJob,
  Interview,
  InterviewNote,
  InterviewPrep,
  Job,
  MatchAnalysis,
  Resume,
  UserProfile,
} from '@/types';
import { emptyProfile } from '@/services/defaults';

export interface AppSettings {
  apiBase: string;
  onboarded: boolean;
  lastSyncAt: number | null;
  lastBackupAt: number | null;
  autoAnalyze: boolean;
  syncToken: string;
}

const DEFAULT_SETTINGS: AppSettings = {
  apiBase: '',
  onboarded: false,
  lastSyncAt: null,
  lastBackupAt: null,
  autoAnalyze: true,
  syncToken: '',
};

interface Collections {
  resumes: Resume[];
  jobs: Job[];
  analyses: MatchAnalysis[];
  batches: BatchJob[];
  batchItems: BatchItem[];
  applications: Application[];
  interviews: Interview[];
  interviewNotes: InterviewNote[];
  interviewPreps: InterviewPrep[];
  aiJobs: AIJob[];
  aiUsageLogs: AIUsageLog[];
}

const STORE_OF: Record<keyof Collections, StoreName> = {
  resumes: 'resumes',
  jobs: 'jobs',
  analyses: 'analyses',
  batches: 'batches',
  batchItems: 'batchItems',
  applications: 'applications',
  interviews: 'interviews',
  interviewNotes: 'interviewNotes',
  interviewPreps: 'interviewPreps',
  aiJobs: 'aiJobs',
  aiUsageLogs: 'aiUsageLogs',
};

type CollectionItem<K extends keyof Collections> = Collections[K][number];

interface DataState extends Collections {
  profile: UserProfile;
  settings: AppSettings;
  ready: boolean;
  error: string | null;
  init: () => Promise<void>;
  saveProfile: (p: UserProfile) => Promise<void>;
  upsert: <K extends keyof Collections>(key: K, item: CollectionItem<K>) => Promise<void>;
  upsertMany: <K extends keyof Collections>(key: K, items: CollectionItem<K>[]) => Promise<void>;
  remove: <K extends keyof Collections>(key: K, id: string) => Promise<void>;
  saveSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetAll: () => Promise<void>;
  exportSnapshot: () => Record<string, unknown>;
  importSnapshot: (snap: Record<string, unknown>) => Promise<void>;
}

const sortByUpdated = <T extends { updatedAt: number }>(arr: T[]) =>
  [...arr].sort((a, b) => b.updatedAt - a.updatedAt);

export const useData = create<DataState>((set, get) => ({
  profile: emptyProfile(),
  settings: DEFAULT_SETTINGS,
  resumes: [],
  jobs: [],
  analyses: [],
  batches: [],
  batchItems: [],
  applications: [],
  interviews: [],
  interviewNotes: [],
  interviewPreps: [],
  aiJobs: [],
  aiUsageLogs: [],
  ready: false,
  error: null,

  init: async () => {
    try {
      const [
        profileRows,
        resumes,
        jobs,
        analyses,
        batches,
        batchItems,
        applications,
        interviews,
        interviewNotes,
        interviewPreps,
        aiJobs,
        aiUsageLogs,
        settingsRow,
      ] = await Promise.all([
        getAll<UserProfile>('profile'),
        getAll<Resume>('resumes'),
        getAll<Job>('jobs'),
        getAll<MatchAnalysis>('analyses'),
        getAll<BatchJob>('batches'),
        getAll<BatchItem>('batchItems'),
        getAll<Application>('applications'),
        getAll<Interview>('interviews'),
        getAll<InterviewNote>('interviewNotes'),
        getAll<InterviewPrep>('interviewPreps'),
        getAll<AIJob>('aiJobs'),
        getAll<AIUsageLog>('aiUsageLogs'),
        getOne<{ k: string; v: AppSettings }>('meta', 'settings'),
      ]);
      set({
        profile: profileRows[0] ?? emptyProfile(),
        settings: { ...DEFAULT_SETTINGS, ...(settingsRow?.v ?? {}) },
        resumes: sortByUpdated(resumes),
        jobs: sortByUpdated(jobs),
        analyses,
        batches: sortByUpdated(batches),
        batchItems,
        applications: sortByUpdated(applications),
        interviews: [...interviews].sort((a, b) => a.at.localeCompare(b.at)),
        interviewNotes,
        interviewPreps,
        aiJobs: sortByUpdated(aiJobs),
        aiUsageLogs: sortByUpdated(aiUsageLogs),
        ready: true,
        error: null,
      });
    } catch (e) {
      set({ ready: true, error: e instanceof Error ? e.message : '本地数据库初始化失败' });
    }
  },

  saveProfile: async (p) => {
    const next = { ...p, updatedAt: Date.now() };
    set({ profile: next });
    await putOne('profile', next);
  },

  upsert: async (key, item) => {
    const list = get()[key] as CollectionItem<typeof key>[];
    const idx = list.findIndex((x) => (x as { id: string }).id === (item as { id: string }).id);
    const next = idx >= 0 ? list.map((x, i) => (i === idx ? item : x)) : [item, ...list];
    set({ [key]: next } as unknown as Partial<DataState>);
    await putOne(STORE_OF[key], item);
  },

  upsertMany: async (key, items) => {
    if (!items.length) return;
    const list = get()[key] as CollectionItem<typeof key>[];
    const map = new Map(list.map((x) => [(x as { id: string }).id, x]));
    for (const it of items) map.set((it as { id: string }).id, it);
    set({ [key]: Array.from(map.values()) } as unknown as Partial<DataState>);
    await putMany(STORE_OF[key], items);
  },

  remove: async (key, id) => {
    const list = get()[key] as CollectionItem<typeof key>[];
    set({ [key]: list.filter((x) => (x as { id: string }).id !== id) } as unknown as Partial<DataState>);
    await deleteOne(STORE_OF[key], id);
  },

  saveSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await putOne('meta', { k: 'settings', v: next });
  },

  resetAll: async () => {
    const stores: StoreName[] = [
      'profile',
      'resumes',
      'resumeFiles',
      'jobs',
      'analyses',
      'batches',
      'batchItems',
      'applications',
      'interviews',
      'interviewNotes',
      'interviewPreps',
      'aiJobs',
      'aiUsageLogs',
      'drafts',
    ];
    for (const s of stores) await clearStore(s);
    set({
      profile: emptyProfile(),
      resumes: [],
      jobs: [],
      analyses: [],
      batches: [],
      batchItems: [],
      applications: [],
      interviews: [],
      interviewNotes: [],
      aiJobs: [],
      aiUsageLogs: [],
    });
  },

  exportSnapshot: () => {
    const s = get();
    return {
      app: 'jobpilot',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: s.profile,
      resumes: s.resumes,
      jobs: s.jobs,
      analyses: s.analyses,
      batches: s.batches,
      batchItems: s.batchItems,
      applications: s.applications,
      interviews: s.interviews,
      interviewNotes: s.interviewNotes,
      interviewPreps: s.interviewPreps,
    };
  },

  importSnapshot: async (snap) => {
    const take = <T,>(k: string): T[] => (Array.isArray(snap[k]) ? (snap[k] as T[]) : []);
    const profile = (snap.profile as UserProfile | undefined) ?? emptyProfile();
    const resumes = take<Resume>('resumes');
    const jobs = take<Job>('jobs');
    const analyses = take<MatchAnalysis>('analyses');
    const batches = take<BatchJob>('batches');
    const batchItems = take<BatchItem>('batchItems');
    const applications = take<Application>('applications');
    const interviews = take<Interview>('interviews');
    const interviewNotes = take<InterviewNote>('interviewNotes');
    const interviewPreps = take<InterviewPrep>('interviewPreps');

    await putOne('profile', profile);
    await putMany('resumes', resumes);
    await putMany('jobs', jobs);
    await putMany('analyses', analyses);
    await putMany('batches', batches);
    await putMany('batchItems', batchItems);
    await putMany('applications', applications);
    await putMany('interviews', interviews);
    await putMany('interviewNotes', interviewNotes);
    await putMany('interviewPreps', interviewPreps);

    set({
      profile,
      resumes,
      jobs,
      analyses,
      batches,
      batchItems,
      applications,
      interviews,
      interviewNotes,
      interviewPreps,
    });
  },
}));

/* ------------------------------ 便捷选择器 ------------------------------ */

export const selectResume = (id?: string) => (s: DataState) => s.resumes.find((r) => r.id === id);
export const selectJob = (id?: string) => (s: DataState) => s.jobs.find((j) => j.id === id);
export const selectAnalysisByJob = (jobId?: string) => (s: DataState) =>
  s.analyses.filter((a) => a.jobId === jobId).sort((a, b) => b.createdAt - a.createdAt)[0];
