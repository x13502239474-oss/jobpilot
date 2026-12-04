import type { InterviewQuestion, Job, Resume } from '@/types';
import { extractSkills, yearsOfExperience } from './localMatch';
import { lines } from './utils';

/**
 * 本地面试题生成（不调用大模型）
 * 只基于 JD 与简历中真实存在的内容出题，答题要点引用简历原文；
 * 找不到可举证经历时，明确提示需要用户自己补充真实案例。
 */
export function localInterviewQuestions(job: Job, resume: Resume): {
  questions: InterviewQuestion[];
  selfIntro: string;
  tips: string[];
} {
  const b = resume.content.basics;
  const years = yearsOfExperience(resume.content);
  const reqSkills = extractSkills(`${job.requirements}\n${job.duties}`);
  const owned = new Set([...extractSkills(JSON.stringify(resume.content)), ...b.skills]);
  const matched = reqSkills.filter((s) => owned.has(s));
  const missing = reqSkills.filter((s) => !owned.has(s));
  const work = resume.content.works[0];
  const project = resume.content.projects[0];

  const questions: InterviewQuestion[] = [];

  questions.push({
    q: '请做一个 1 分钟的自我介绍。',
    points: [
      years > 0 ? `${years} 年经验，方向是${b.headline || b.targetRole || job.title}` : '应届/转行背景，说明与岗位的关联',
      work ? `最近在${work.company}担任${work.title}` : '在校项目或实习经历',
      matched.length ? `与岗位相关的技能：${matched.slice(0, 4).join('、')}` : '可迁移的能力',
      `明确表达对「${job.company || '贵司'} · ${job.title}」的兴趣`,
    ],
    evidence: work ? `${work.company} · ${work.title}` : project?.name,
  });

  if (work) {
    questions.push({
      q: `在${work.company}，你最有成就感的一件事是什么？`,
      points: [
        '用 STAR 结构：背景 → 你的任务 → 具体动作 → 结果',
        work.achievements ? `可用成果：${lines(work.achievements)[0] ?? ''}` : '补充一个可量化的结果（真实数据）',
        '说明你在其中的个人贡献，而不是团队整体',
      ],
      evidence: `${work.company} · ${work.title}`,
    });
  }

  if (project) {
    questions.push({
      q: `介绍一下「${project.name}」这个项目，你在其中负责什么？`,
      points: [
        `角色：${project.role || '（补充你的真实角色）'}`,
        project.content ? `项目内容：${lines(project.content)[0] ?? ''}` : '补充项目背景与你负责的模块',
        project.results ? `结果：${lines(project.results)[0] ?? ''}` : '补充真实结果数据',
        '说明遇到的最大困难与解决方式',
      ],
      evidence: project.name,
    });
  }

  matched.slice(0, 3).forEach((s) => {
    questions.push({
      q: `你对 ${s} 的掌握程度如何？能举一个实际使用的例子吗？`,
      points: [
        '先给结论：熟练 / 了解 / 用过但需复习',
        '举一个简历中真实出现的场景，说明为什么用它、怎么用、效果如何',
        '不会的部分坦白说明，并说明学习计划',
      ],
      evidence: work?.company ?? project?.name,
    });
  });

  if (missing.length) {
    questions.push({
      q: `岗位要求 ${missing.slice(0, 3).join('、')}，你目前没有相关经验，怎么看待这个差距？`,
      points: [
        '不要编造经历',
        '说明你已有的相近能力，以及可迁移的部分',
        '给出具体的学习/上手计划与时间预期',
      ],
    });
  }

  questions.push({
    q: `为什么想来${job.company || '我们公司'}做${job.title}？`,
    points: [
      '公司层面：业务/产品中你真正认可的一点（面试前查一下）',
      '岗位层面：职责中与你经历最匹配的 1-2 条',
      '个人层面：这个岗位能补上你哪块成长',
    ],
  });

  questions.push({
    q: '你未来 3 年的职业规划是什么？',
    points: ['短期：快速上手岗位核心工作', '中期：在某个方向形成可复用的方法论', '与岗位发展路径对齐，避免空泛'],
  });

  questions.push({
    q: '你还有什么想问我们的？',
    points: ['团队当前最急需解决的问题', '这个岗位的考核标准', '技术/业务栈与协作方式'],
  });

  const selfIntro = [
    `面试官好，我是${b.name || '（姓名）'}${years > 0 ? `，有 ${years} 年${b.headline || job.title}相关经验` : ''}。`,
    work ? `最近在${work.company}担任${work.title}${work.achievements ? `，${lines(work.achievements)[0]}` : ''}。` : '',
    project ? `之前做过「${project.name}」${project.results ? `，${lines(project.results)[0]}` : ''}。` : '',
    matched.length ? `我的技术栈包括${matched.slice(0, 5).join('、')}，和这个岗位的要求比较匹配。` : '',
    `所以看到${job.company || '贵司'}的${job.title}岗位时很感兴趣，希望有机会进一步沟通。`,
  ]
    .filter(Boolean)
    .join('');

  return {
    questions,
    selfIntro,
    tips: [
      '所有案例都要能追溯到简历上的真实经历，面试官会追问细节。',
      '每个项目准备一个「最难的点 + 怎么解决 + 结果」的完整故事。',
      '提前查公司业务与岗位所在团队，准备 2 个有针对性的问题。',
      '视频面试提前测试网络、摄像头与麦克风，准备纸笔。',
    ],
  };
}

/** 本地回答评估（不调用大模型）：只看结构、证据与具体性，不做内容编造 */
export function localReviewAnswer(answer: string): { score: number; feedback: string; improved: string } {
  const text = answer.trim();
  const len = text.length;
  const hasNumber = /\d/.test(text);
  const hasStar = /(背景|当时|任务|目标|负责|做法|首先|然后|最后|结果|最终|提升|降低|上线)/.test(text);
  const hasResult = /(结果|最终|提升|降低|增长|减少|上线|交付|完成)/.test(text);
  const tooVague = /(等等|一些|大概|可能|应该是|差不多)/.test(text);

  const notes: string[] = [];
  let score = 40;
  if (len >= 80) {
    score += 15;
  } else {
    notes.push('回答偏短，面试官很难判断你的真实贡献，建议补充背景与具体动作');
  }
  if (len >= 200) score += 5;
  if (hasStar) {
    score += 15;
  } else {
    notes.push('缺少过程结构，建议按「背景 → 任务 → 动作 → 结果」组织');
  }
  if (hasNumber) {
    score += 15;
  } else {
    notes.push('没有量化信息，补充真实的数据（耗时、规模、提升比例）会更有说服力');
  }
  if (hasResult) {
    score += 10;
  } else {
    notes.push('没有说清结果，面试官会怀疑这件事是否真的完成');
  }
  if (tooVague) {
    score -= 10;
    notes.push('出现了「大概/应该/等等」这类模糊表达，换成确定的事实');
  }
  if (/(我们|团队)/.test(text) && !/(我负责|我做了|我设计|我推动)/.test(text)) {
    notes.push('通篇是「我们」，需要明确哪部分是你个人完成的');
  }
  score = Math.max(0, Math.min(100, score));

  const improved = [
    '【按这个结构重写】',
    '1. 背景：当时的业务/项目背景与目标是什么（1 句）',
    '2. 任务：你个人被要求解决的具体问题（1 句）',
    '3. 动作：你采取的 2-3 个关键动作，用了什么方法/技术（2-3 句）',
    '4. 结果：可量化的结果 + 复盘（1-2 句）',
    '注意：只能填你真实做过的事，数据不确定就写「约」并说明口径。',
  ].join('\n');

  return {
    score,
    feedback: notes.length ? notes.map((n) => `· ${n}`).join('\n') : '结构完整，继续保持；可以再补充一个复盘反思。',
    improved,
  };
}
