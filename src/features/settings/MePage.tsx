import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ChevronRight,
  Database,
  Download,
  Layers,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
  CalendarDays,
  Scissors,
  Send,
  Filter,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { TopBar } from '@/components/TopBar';
import { Badge, ProgressBar } from '@/components/ui';
import { Sheet } from '@/components/Sheet';
import { estimateUsage } from '@/db/idb';
import { fmtSize } from '@/services/utils';
import { getAIStatus, type AIStatus } from '@/services/ai';

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true);

const isIOS = () =>
  typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

export function MePage() {
  const navigate = useNavigate();
  const { profile, resumes, jobs, applications, interviews } = useData();
  const [installOpen, setInstallOpen] = useState(false);
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [ai, setAi] = useState<AIStatus | null>(null);

  useEffect(() => {
    void estimateUsage().then(setUsage);
    void getAIStatus().then(setAi);
  }, []);

  const b = profile.basics;
  const filled = [
    b.name,
    b.phone,
    b.email,
    b.city,
    b.summary,
    b.targetRole,
    b.skills.length > 0,
    profile.educations.length > 0,
    profile.works.length > 0,
  ].filter(Boolean).length;
  const score = Math.round((filled / 9) * 100);

  const menu = [
    { icon: UserRound, label: '个人档案', desc: '基本信息、经历、技能', to: '/profile' },
    { icon: Send, label: '投递工作台', desc: '按匹配度排队，逐个完成投递', to: '/apply' },
    { icon: Scissors, label: 'JD 剪藏工具', desc: '招聘网站一点，岗位自动入库', to: '/me/clip' },
    { icon: Filter, label: '批量筛选', desc: '按匹配度/城市/硬条件筛岗位', to: '/screening' },
    { icon: Layers, label: '批量处理', desc: '一次处理多个岗位', to: '/batch' },
    { icon: CalendarDays, label: '面试管理', desc: '日程与面试准备', to: '/interviews' },
    { icon: BarChart3, label: '数据统计', desc: '转化率与渠道效果', to: '/analytics' },
    { icon: Sparkles, label: 'AI 配置', desc: ai?.configured ? `已连接 · ${ai.model}` : '未配置（可使用本地规则）', to: '/me/ai' },
    { icon: Database, label: '数据与备份', desc: '导出、导入、清空', to: '/me/data' },
    { icon: Settings, label: '设置', desc: '接口地址、自动分析', to: '/me/settings' },
  ];

  return (
    <div>
      <TopBar title="我的" subtitle="数据保存在本机浏览器" />

      <div className="mt-3 space-y-4">
        <section className="card px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-50)] text-[20px] font-semibold text-[var(--color-brand-700)]">
              {b.name ? b.name.slice(0, 1) : 'J'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[18px] font-semibold">{b.name || '未填写姓名'}</p>
              <p className="truncate text-[12.5px] text-[var(--color-ink-500)]">
                {b.headline || b.targetRole || '完善档案后可一键生成简历'}
              </p>
            </div>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate('/profile/edit')}>
              编辑
            </button>
          </div>

          <div className="mt-3 border-t border-[var(--color-line)] pt-3">
            <div className="mb-1.5 flex items-center justify-between text-[12px]">
              <span className="text-[var(--color-ink-500)]">档案完整度</span>
              <span className="tnum">{score}%</span>
            </div>
            <ProgressBar value={score} tone={score >= 80 ? 'ok' : 'brand'} />
          </div>

          <div className="mt-3 grid grid-cols-4 gap-1 border-t border-[var(--color-line)] pt-3 text-center">
            {[
              { k: '简历', v: resumes.length },
              { k: '岗位', v: jobs.length },
              { k: '投递', v: applications.length },
              { k: '面试', v: interviews.length },
            ].map((s) => (
              <div key={s.k}>
                <p className="text-[17px] font-semibold leading-6 tnum">{s.v}</p>
                <p className="text-[11px] text-[var(--color-ink-500)]">{s.k}</p>
              </div>
            ))}
          </div>
        </section>

        {!isStandalone() && (
          <button
            type="button"
            className="w-full rounded-[12px] border border-[var(--color-brand-100)] bg-[var(--color-brand-50)] px-4 py-3 text-left"
            onClick={() => setInstallOpen(true)}
          >
            <div className="flex items-center gap-2">
              <Smartphone size={17} className="text-[var(--color-brand-700)]" />
              <span className="flex-1 text-[13.5px] font-medium text-[var(--color-brand-700)]">安装到主屏幕，像 App 一样使用</span>
              <ChevronRight size={15} className="text-[var(--color-brand-600)]" />
            </div>
            <p className="mt-0.5 pl-6 text-[11.5px] text-[var(--color-brand-700)]/80">支持离线查看与编辑，无需应用商店</p>
          </button>
        )}

        <section className="card overflow-hidden">
          <div className="hairline-list">
            {menu.map((m) => (
              <button key={m.to} type="button" className="row-tap" onClick={() => navigate(m.to)}>
                <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#f4f6fa] text-[var(--color-ink-700)]">
                  <m.icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14.5px]">{m.label}</span>
                  <span className="block truncate text-[11.5px] text-[var(--color-ink-500)]">{m.desc}</span>
                </span>
                <ChevronRight size={16} className="text-[var(--color-ink-400)]" />
              </button>
            ))}
          </div>
        </section>

        <section className="card px-4 py-3.5">
          <h2 className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--color-ink-500)]">
            <ShieldCheck size={14} /> 数据说明
          </h2>
          <ul className="mt-1.5 space-y-1.5 text-[12.5px] leading-relaxed text-[var(--color-ink-700)]">
            <li>· 简历、岗位、投递、面试等数据默认只保存在本机浏览器（IndexedDB）。</li>
            <li>· 只有在你主动使用 AI 功能时，相关简历/JD 文本才会发送到你自己配置的模型服务。</li>
            <li>· 不登录、不抓取任何招聘网站账号，也不会代你投递。</li>
            <li>· 建议定期在「数据与备份」导出 JSON 备份。</li>
          </ul>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={ai?.configured ? 'ok' : 'neutral'}>{ai?.configured ? 'AI 已配置' : 'AI 未配置'}</Badge>
            <Badge>{isStandalone() ? '独立 App 模式' : '浏览器模式'}</Badge>
            {usage && <Badge>本地占用 {fmtSize(usage.usage)}</Badge>}
          </div>
        </section>

        <p className="pb-2 text-center text-[11px] text-[var(--color-ink-400)]">JobPilot v1.0.0 · 本地优先 · 可离线使用</p>
      </div>

      <Sheet open={installOpen} onClose={() => setInstallOpen(false)} title="安装到主屏幕">
        {isIOS() ? (
          <ol className="list-decimal space-y-2 pl-5 text-[13.5px] leading-relaxed text-[var(--color-ink-700)]">
            <li>用 <b>Safari</b> 打开本页面（微信内打开需要先「在浏览器中打开」）。</li>
            <li>点击底部中间的「分享」按钮（方框向上箭头）。</li>
            <li>向下滑动，选择「添加到主屏幕」。</li>
            <li>确认名称后点「添加」，桌面会出现 JobPilot 图标。</li>
            <li>从主屏幕打开即为独立 App 模式，支持离线使用。</li>
          </ol>
        ) : (
          <ol className="list-decimal space-y-2 pl-5 text-[13.5px] leading-relaxed text-[var(--color-ink-700)]">
            <li>在 Chrome / Edge 中打开本页面。</li>
            <li>点击地址栏右侧的「安装」图标，或菜单中的「安装 JobPilot」。</li>
            <li>确认后即可从桌面/开始菜单启动，窗口独立、支持离线。</li>
          </ol>
        )}
        <p className="mt-3 flex items-start gap-2 rounded-[8px] bg-[#f8fafc] px-3 py-2 text-[12px] leading-relaxed text-[var(--color-ink-500)]">
          <Download size={14} className="mt-0.5 shrink-0" />
          安装后首次打开需要联网加载资源，之后离线也能查看已缓存的页面与本地数据。
        </p>
      </Sheet>
    </div>
  );
}
