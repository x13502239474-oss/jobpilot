import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CalendarClock,
  ChevronDown,
  ClipboardList,
  ExternalLink,
  MapPin,
  Pencil,
  Plus,
  Sparkles,
  User,
  Video,
  MessageSquareQuote,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, EmptyState, Field, Spinner, TextArea, cx } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import { INTERVIEW_RESULT_TONE } from '@/services/status';
import { fmtDateTime } from '@/services/utils';
import { localInterviewQuestions, localReviewAnswer } from '@/services/interview';
import { aiInterviewQuestions, aiReviewAnswer, getAIStatus } from '@/services/ai';
import { toast } from '@/stores/ui';
import type { InterviewPrep, Job } from '@/types';
import { uid } from '@/services/utils';

export function InterviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const interview = useData((s) => s.interviews.find((i) => i.id === id));
  const { applications, jobs, resumes, interviewNotes, interviewPreps, upsert, remove } = useData();

  const [generating, setGenerating] = useState(false);
  const [openQ, setOpenQ] = useState<number | null>(0);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [mockOpen, setMockOpen] = useState(false);
  const [mockQ, setMockQ] = useState('');
  const [answer, setAnswer] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [review, setReview] = useState<{ score: number; feedback: string; improved: string } | null>(null);

  const app = applications.find((a) => a.id === interview?.applicationId);
  const job = jobs.find((j) => j.id === app?.jobId);
  const resume = resumes.find((r) => r.id === app?.resumeId) ?? resumes[0];
  const prep = useMemo(
    () => interviewPreps.filter((p) => p.interviewId === id).sort((a, b) => b.createdAt - a.createdAt)[0],
    [interviewPreps, id],
  );
  const notes = interviewNotes.filter((n) => n.interviewId === id).sort((a, b) => b.createdAt - a.createdAt);

  if (!interview) {
    return (
      <div>
        <TopBar title="面试不存在" backTo="/interviews" />
        <div className="card mt-4">
          <EmptyState title="这场面试可能已被删除" />
        </div>
      </div>
    );
  }

  const pseudoJob: Job = job ?? {
    id: 'pseudo',
    company: interview.company,
    title: interview.title,
    city: '',
    salary: '',
    education: '',
    experience: '',
    duties: '',
    requirements: '',
    intro: '',
    url: '',
    source: '',
    status: 'inbox',
    dedupeKey: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const generate = async () => {
    if (!resume) {
      toast('请先创建一份简历', 'error');
      navigate('/resumes/new');
      return;
    }
    setGenerating(true);
    try {
      const status = await getAIStatus();
      let data: { questions: InterviewPrep['questions']; selfIntro: string; tips: string[]; mode: 'ai' | 'local'; model?: string };
      if (status.configured) {
        try {
          const ai = await aiInterviewQuestions(pseudoJob, resume);
          data = { ...ai, mode: 'ai' };
        } catch {
          data = { ...localInterviewQuestions(pseudoJob, resume), mode: 'local' };
          toast('AI 不可用，已改用本地规则生成', 'error');
        }
      } else {
        data = { ...localInterviewQuestions(pseudoJob, resume), mode: 'local' };
      }
      const ts = Date.now();
      const record: InterviewPrep = {
        id: uid('prep'),
        interviewId: interview.id,
        selfIntro: data.selfIntro,
        questions: data.questions,
        tips: data.tips,
        mode: data.mode,
        model: data.model,
        createdAt: ts,
        updatedAt: ts,
      };
      await upsert('interviewPreps', record);
      toast('面试准备已生成', 'ok');
    } catch (e) {
      toast(e instanceof Error ? e.message : '生成失败', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const submitMock = async () => {
    if (!mockQ.trim()) {
      toast('请先选择或输入一个问题', 'error');
      return;
    }
    if (answer.trim().length < 10) {
      toast('回答太短，先写下你的思路', 'error');
      return;
    }
    setReviewing(true);
    try {
      const status = await getAIStatus();
      let result: { score: number; feedback: string; improved: string };
      if (status.configured) {
        try {
          result = await aiReviewAnswer(mockQ, answer, pseudoJob);
        } catch {
          result = localReviewAnswer(answer);
          toast('AI 不可用，已改用本地规则评估', 'error');
        }
      } else {
        result = localReviewAnswer(answer);
      }
      setReview(result);
      const ts = Date.now();
      await upsert('interviewNotes', {
        id: uid('note'),
        interviewId: interview.id,
        content: answer,
        kind: 'mock',
        question: mockQ,
        answer,
        feedback: `${result.score} 分\n${result.feedback}`,
        createdAt: ts,
        updatedAt: ts,
      });
    } finally {
      setReviewing(false);
    }
  };

  return (
    <div>
      <TopBar
        title={`${interview.company || '面试'}`}
        subtitle={interview.title}
        backTo="/interviews"
        right={
          <button type="button" className="flex h-10 w-10 items-center justify-center rounded-full" aria-label="编辑" onClick={() => navigate(`/interviews/${interview.id}/edit`)}>
            <Pencil size={17} className="text-[var(--color-ink-700)]" />
          </button>
        }
      />

      <div className="mt-3 space-y-3">
        <section className="card px-4 py-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Badge tone={INTERVIEW_RESULT_TONE[interview.result]}>{interview.result}</Badge>
              <Badge>{interview.mode}</Badge>
            </div>
            <span className="text-[11.5px] text-[var(--color-ink-400)]">创建于 {fmtDateTime(interview.createdAt)}</span>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-[17px] font-semibold tnum">
            <CalendarClock size={17} className="text-[var(--color-brand-600)]" /> {fmtDateTime(interview.at)}
          </p>
          <div className="mt-2 space-y-1 text-[13px] text-[var(--color-ink-700)]">
            {interview.interviewer && (
              <p className="flex items-center gap-1.5">
                <User size={14} className="text-[var(--color-ink-400)]" /> {interview.interviewer}
              </p>
            )}
            {interview.location && (
              <p className="flex items-start gap-1.5">
                <MapPin size={14} className="mt-0.5 shrink-0 text-[var(--color-ink-400)]" /> {interview.location}
              </p>
            )}
            {interview.link && (
              <a href={interview.link} target="_blank" rel="noreferrer noopener" className="flex items-center gap-1.5 break-all text-[var(--color-brand-600)]">
                <Video size={14} className="shrink-0" /> {interview.link}
              </a>
            )}
          </div>
          <div className="mt-3 flex gap-2">
            {interview.link && (
              <a href={interview.link} target="_blank" rel="noreferrer noopener" className="btn btn-sm btn-secondary flex-1">
                <ExternalLink size={14} /> 进入会议
              </a>
            )}
            {app && (
              <button type="button" className="btn btn-sm btn-secondary flex-1" onClick={() => navigate(`/applications/${app.id}`)}>
                查看投递记录
              </button>
            )}
            <button type="button" className="btn btn-sm btn-secondary flex-1" onClick={() => setNoteOpen(true)}>
              <Plus size={14} /> 记一笔
            </button>
          </div>
        </section>

        {/* 面试准备 */}
        <section className="card px-4 py-3.5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-[14px] font-medium">
              <Sparkles size={15} className="text-[var(--color-brand-600)]" /> AI 面试准备
            </h2>
            {prep && (
              <button type="button" className="text-[12px] text-[var(--color-brand-600)]" onClick={generate} disabled={generating}>
                {generating ? '生成中…' : '重新生成'}
              </button>
            )}
          </div>

          {!prep ? (
            <div className="mt-2">
              <p className="text-[13px] leading-relaxed text-[var(--color-ink-500)]">
                根据岗位 JD 与你的真实简历生成高概率问题、答题要点和自我介绍稿。不会编造你没有的经历。
              </p>
              <button type="button" className="btn btn-primary mt-2.5 w-full" onClick={generate} disabled={generating}>
                {generating ? <><Spinner /> 生成中…</> : <><Sparkles size={16} /> 生成面试准备</>}
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-3">
              <div className="flex items-center gap-1.5">
                <Badge tone={prep.mode === 'ai' ? 'brand' : 'neutral'}>{prep.mode === 'ai' ? 'AI 生成' : '本地规则生成'}</Badge>
                {prep.model && <span className="text-[11px] text-[var(--color-ink-400)]">{prep.model}</span>}
              </div>

              <div className="rounded-[8px] bg-[#f8fafc] px-3 py-2.5">
                <p className="mb-1 text-[12px] font-medium text-[var(--color-ink-500)]">60 秒自我介绍</p>
                <p className="whitespace-pre-line text-[13px] leading-relaxed">{prep.selfIntro}</p>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary mt-2"
                  onClick={() => {
                    void navigator.clipboard.writeText(prep.selfIntro);
                    toast('已复制', 'ok');
                  }}
                >
                  复制
                </button>
              </div>

              <div>
                <p className="mb-1.5 text-[12px] font-medium text-[var(--color-ink-500)]">可能的问题（{prep.questions.length}）</p>
                <div className="divide-y divide-[var(--color-line)] rounded-[8px] border border-[var(--color-line)]">
                  {prep.questions.map((q, i) => (
                    <div key={i}>
                      <button
                        type="button"
                        className="flex w-full items-start gap-2 px-3 py-2.5 text-left"
                        onClick={() => setOpenQ(openQ === i ? null : i)}
                      >
                        <span className="mt-[1px] text-[12px] tnum text-[var(--color-ink-400)]">{i + 1}</span>
                        <span className="min-w-0 flex-1 text-[13.5px] leading-snug">{q.q}</span>
                        <ChevronDown size={15} className={cx('mt-0.5 shrink-0 text-[var(--color-ink-400)] transition-transform', openQ === i && 'rotate-180')} />
                      </button>
                      {openQ === i && (
                        <div className="px-3 pb-3 pl-8">
                          <ul className="list-disc space-y-1 pl-3.5 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">
                            {q.points.map((p, j) => (
                              <li key={j}>{p}</li>
                            ))}
                          </ul>
                          {q.evidence && <p className="mt-1 text-[11.5px] text-[var(--color-ink-400)]">引用经历：{q.evidence}</p>}
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary mt-2"
                            onClick={() => {
                              setMockQ(q.q);
                              setAnswer('');
                              setReview(null);
                              setMockOpen(true);
                            }}
                          >
                            <MessageSquareQuote size={13} /> 模拟回答
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {prep.tips.length > 0 && (
                <div>
                  <p className="mb-1 text-[12px] font-medium text-[var(--color-ink-500)]">准备建议</p>
                  <ul className="list-disc space-y-1 pl-4 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">
                    {prep.tips.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 笔记 */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3">
            <h2 className="text-[13px] font-semibold text-[var(--color-ink-500)]">面试笔记（{notes.length}）</h2>
            <button type="button" className="text-[12.5px] text-[var(--color-brand-600)]" onClick={() => setNoteOpen(true)}>
              <Plus size={13} className="inline align-[-2px]" /> 添加
            </button>
          </div>
          {notes.length === 0 ? (
            <p className="px-4 pb-4 text-[13px] text-[var(--color-ink-500)]">面试后记下面试官的问题和自己的表现，下次会更稳。</p>
          ) : (
            <div className="hairline-list">
              {notes.map((n) => (
                <div key={n.id} className="px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <Badge tone={n.kind === 'mock' ? 'brand' : 'neutral'}>{n.kind === 'mock' ? '模拟问答' : '笔记'}</Badge>
                    <span className="text-[11px] text-[var(--color-ink-400)]">{fmtDateTime(n.createdAt)}</span>
                  </div>
                  {n.question && <p className="mt-1 text-[13px] font-medium">{n.question}</p>}
                  <p className="mt-0.5 whitespace-pre-line text-[13px] leading-relaxed text-[var(--color-ink-700)]">{n.content}</p>
                  {n.feedback && (
                    <div className="mt-1.5 rounded-[8px] bg-[var(--color-brand-50)] px-2.5 py-2 text-[12px] leading-relaxed text-[var(--color-brand-700)]">
                      <p className="mb-0.5 flex items-center gap-1 font-medium"><ClipboardList size={12} /> 反馈</p>
                      <p className="whitespace-pre-line">{n.feedback}</p>
                    </div>
                  )}
                  <button
                    type="button"
                    className="mt-1 text-[11.5px] text-[var(--color-danger-600)]"
                    onClick={async () => {
                      await remove('interviewNotes', n.id);
                      toast('已删除', 'ok');
                    }}
                  >
                    删除
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Sheet
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        title="添加面试笔记"
        footer={
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={async () => {
              if (!noteText.trim()) {
                toast('内容不能为空', 'error');
                return;
              }
              const ts = Date.now();
              await upsert('interviewNotes', {
                id: uid('note'),
                interviewId: interview.id,
                content: noteText.trim(),
                kind: 'note',
                createdAt: ts,
                updatedAt: ts,
              });
              setNoteText('');
              setNoteOpen(false);
              toast('已保存', 'ok');
            }}
          >
            保存
          </button>
        }
      >
        <TextArea value={noteText} onChange={setNoteText} rows={6} placeholder="面试官问了什么、你怎么回答、哪里可以更好…" />
      </Sheet>

      <Sheet
        open={mockOpen}
        onClose={() => setMockOpen(false)}
        title="模拟面试"
        desc="写下你的真实回答，得到结构与证据强度反馈"
        full
        footer={
          <button type="button" className="btn btn-primary w-full" onClick={submitMock} disabled={reviewing}>
            {reviewing ? <><Spinner /> 评估中…</> : '提交评估'}
          </button>
        }
      >
        <Field label="问题">
          <TextArea value={mockQ} onChange={setMockQ} rows={2} />
        </Field>
        <Field label="你的回答" hint="按 STAR 结构写，尽量有真实数据">
          <TextArea value={answer} onChange={setAnswer} rows={7} placeholder="背景是…我负责…我做了…结果是…" />
        </Field>
        {review && (
          <div className="rounded-[10px] border border-[var(--color-line)] bg-[#fbfcfe] px-3 py-2.5">
            <p className="text-[13px] font-medium">
              评估得分 <span className="tnum text-[16px] text-[var(--color-brand-700)]">{review.score}</span>
            </p>
            <p className="mt-1 whitespace-pre-line text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">{review.feedback}</p>
            {review.improved && (
              <>
                <p className="mt-2 text-[12px] font-medium text-[var(--color-ink-500)]">改进方向</p>
                <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">{review.improved}</p>
              </>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
