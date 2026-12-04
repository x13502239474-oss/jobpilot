import type { Job, Resume } from '@/types';
import { extractSkills, yearsOfExperience } from './localMatch';
import { lines } from './utils';

/**
 * 招聘平台「第一句打招呼」生成（本地规则）
 * 只使用简历中真实存在的信息，60-100 字，口语、具体、不谄媚。
 */
export function localGreeting(job: Job, resume: Resume): string {
  const b = resume.content.basics;
  const years = yearsOfExperience(resume.content);
  const jd = `${job.requirements}\n${job.duties}`;
  const req = extractSkills(jd);
  const owned = new Set([
    ...b.skills.map((s) => s.toLowerCase()),
    ...extractSkills(JSON.stringify(resume.content)).map((s) => s.toLowerCase()),
  ]);
  const matched = req.filter((s) => owned.has(s.toLowerCase())).slice(0, 3);
  const project = resume.content.projects[0];
  const work = resume.content.works[0];

  const head = `您好，我是${b.name || '（姓名）'}`;
  const exp = years > 0 ? `${years} 年${b.headline || job.title}经验` : b.headline || '';
  const skill = matched.length ? `熟练 ${matched.join('、')}` : '';

  const proofParts: string[] = [];
  if (project) {
    const result = project.results ? lines(project.results)[0] : '';
    proofParts.push(`做过「${project.name}」${result ? `，${result}` : ''}`);
  } else if (work?.achievements) {
    proofParts.push(`在${work.company}，${lines(work.achievements)[0]}`);
  } else if (work) {
    proofParts.push(`在${work.company}做${work.title}`);
  }
  const proof = proofParts.join('');

  const tail = `看到${job.company ? `${job.company}的` : '贵司'}「${job.title}」，想和您聊聊`;

  // 按优先级拼装，控制在 110 字以内，宁可少说一句也不截断半句
  // 顺序即优先级：具体成果 > 技能罗列
  const pieces = [head, exp, proof, skill];
  let text = '';
  for (const p of pieces) {
    if (!p) continue;
    const next = text ? `${text}，${p}` : p;
    if (next.length > 78) break;
    text = next;
  }
  return `${text}，${tail}。`.replace(/，，/g, '，');
}
