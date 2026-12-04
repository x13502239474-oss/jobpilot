import type { Resume, SectionKey } from '@/types';
import { lines } from '@/services/utils';

const dash = '—';

function Contact({ r }: { r: Resume }) {
  const b = r.content.basics;
  const items = [b.phone, b.email, b.city, b.website].filter(Boolean);
  return <div className="text-[12.5px] text-[#334155]">{[b.headline, ...items].filter(Boolean).join('  ·  ')}</div>;
}

function Bullets({ text }: { text: string }) {
  const ls = lines(text);
  if (!ls.length) return null;
  if (ls.length === 1) return <p className="whitespace-pre-line">{ls[0]}</p>;
  return (
    <ul>
      {ls.map((l, i) => (
        <li key={i} className="whitespace-pre-line">
          {l}
        </li>
      ))}
    </ul>
  );
}

function SectionTitle({ children, template }: { children: string; template: Resume['template'] }) {
  if (template === 'modern') {
    return (
      <h2 className="!mt-0 !border-0 !pb-0 text-[13px] font-semibold tracking-[0.16em] text-[#1f5ed6]">
        {children}
      </h2>
    );
  }
  return <h2>{children}</h2>;
}

function SectionBody({ r, k }: { r: Resume; k: SectionKey }) {
  const c = r.content;
  switch (k) {
    case 'basics':
      return null;
    case 'summary':
      return c.basics.summary ? <p className="whitespace-pre-line">{c.basics.summary}</p> : null;
    case 'educations':
      return c.educations.length ? (
        <>
          {c.educations.map((e) => (
            <div className="entry" key={e.id}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-medium">
                  {e.school}
                  {e.degree && <span className="ml-2 font-normal text-[#334155]">{e.degree}</span>}
                  {e.major && <span className="ml-2 font-normal text-[#475569]">{e.major}</span>}
                </div>
                <div className="shrink-0 text-[12px] text-[#475569] tnum">
                  {[e.start, e.end].filter(Boolean).join(' – ') || dash}
                </div>
              </div>
              {(e.gpa || e.honors) && (
                <div className="text-[12.5px] text-[#334155]">
                  {[e.gpa && `GPA ${e.gpa}`, e.honors].filter(Boolean).join('；')}
                </div>
              )}
            </div>
          ))}
        </>
      ) : null;
    case 'works':
      return c.works.length ? (
        <>
          {c.works.map((w) => (
            <div className="entry" key={w.id}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-medium">
                  {w.company}
                  {w.title && <span className="ml-2 font-normal text-[#334155]">{w.title}</span>}
                </div>
                <div className="shrink-0 text-[12px] text-[#475569] tnum">
                  {[w.start, w.current ? '至今' : w.end].filter(Boolean).join(' – ') || dash}
                </div>
              </div>
              <Bullets text={[w.duties, w.achievements].filter(Boolean).join('\n')} />
            </div>
          ))}
        </>
      ) : null;
    case 'projects':
      return c.projects.length ? (
        <>
          {c.projects.map((p) => (
            <div className="entry" key={p.id}>
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-medium">
                  {p.name}
                  {p.role && <span className="ml-2 font-normal text-[#334155]">{p.role}</span>}
                </div>
                <div className="shrink-0 text-[12px] text-[#475569] tnum">
                  {[p.start, p.end].filter(Boolean).join(' – ') || dash}
                </div>
              </div>
              <Bullets text={[p.content, p.results].filter(Boolean).join('\n')} />
            </div>
          ))}
        </>
      ) : null;
    case 'skills': {
      const b = c.basics;
      const rows = [
        b.skills.length ? { k: '专业技能', v: b.skills.join('、') } : null,
        b.certificates.length ? { k: '证书', v: b.certificates.join('、') } : null,
        b.languages.length ? { k: '语言', v: b.languages.join('、') } : null,
      ].filter(Boolean) as { k: string; v: string }[];
      if (!rows.length) return null;
      return (
        <div className="space-y-0.5">
          {rows.map((row) => (
            <div key={row.k}>
              <span className="font-medium">{row.k}：</span>
              <span>{row.v}</span>
            </div>
          ))}
        </div>
      );
    }
    default:
      return null;
  }
}

const TITLE: Record<SectionKey, string> = {
  basics: '基本信息',
  summary: '个人简介',
  educations: '教育经历',
  works: '工作经历',
  projects: '项目经历',
  skills: '技能证书',
};

export function ResumePaper({ resume, className = '' }: { resume: Resume; className?: string }) {
  const { basics, sectionOrder } = resume.content;
  const bodyKeys = sectionOrder.filter((k) => k !== 'basics' && k !== 'summary');
  const showSummary = sectionOrder.includes('summary') && basics.summary;

  if (resume.template === 'modern') {
    return (
      <article className={`paper ${className}`}>
        <header className="border-b-2 border-[#1f5ed6] pb-3">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1>{basics.name || '姓名'}</h1>
              {basics.headline && <div className="mt-0.5 text-[13px] text-[#1f5ed6]">{basics.headline}</div>}
            </div>
            <div className="text-right text-[12px] leading-5 text-[#334155]">
              {[basics.phone, basics.email, basics.city, basics.website].filter(Boolean).map((x) => (
                <div key={x}>{x}</div>
              ))}
            </div>
          </div>
        </header>
        {showSummary && (
          <div className="mt-3 grid grid-cols-[92px_1fr] gap-3">
            <SectionTitle template="modern">个人简介</SectionTitle>
            <p className="whitespace-pre-line">{basics.summary}</p>
          </div>
        )}
        {bodyKeys.map((k) => (
          <div className="mt-3 grid grid-cols-[92px_1fr] gap-3" key={k}>
            <SectionTitle template="modern">{TITLE[k]}</SectionTitle>
            <div>
              <SectionBody r={resume} k={k} />
            </div>
          </div>
        ))}
      </article>
    );
  }

  return (
    <article className={`paper ${resume.template === 'compact' ? 'text-[12.5px] leading-[1.55]' : ''} ${className}`}>
      <header className="text-center">
        <h1>{basics.name || '姓名'}</h1>
        {basics.headline && <div className="mt-0.5 text-[13px] text-[#334155]">{basics.headline}</div>}
        <div className="mt-1.5 flex justify-center">
          <Contact r={resume} />
        </div>
      </header>
      {sectionOrder.map((k) => {
        if (k === 'basics') return null;
        if (k === 'summary' && !basics.summary) return null;
        const empty =
          (k === 'educations' && !resume.content.educations.length) ||
          (k === 'works' && !resume.content.works.length) ||
          (k === 'projects' && !resume.content.projects.length);
        if (empty) return null;
        return (
          <section key={k}>
            <SectionTitle template={resume.template}>{TITLE[k]}</SectionTitle>
            <SectionBody r={resume} k={k} />
          </section>
        );
      })}
    </article>
  );
}
