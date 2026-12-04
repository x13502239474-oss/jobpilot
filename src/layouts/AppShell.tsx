import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Briefcase,
  CalendarDays,
  FileText,
  Home,
  Layers,
  Send,
  Settings,
  User,
} from 'lucide-react';
import { useData } from '@/stores/data';
import { cx } from '@/components/ui';

const TABS = [
  { to: '/', label: '首页', icon: Home, exact: true },
  { to: '/resumes', label: '简历', icon: FileText },
  { to: '/jobs', label: '岗位', icon: Briefcase },
  { to: '/applications', label: '投递', icon: Send },
  { to: '/me', label: '我的', icon: User },
];

const SIDE_EXTRA = [
  { to: '/batch', label: '批量处理', icon: Layers },
  { to: '/interviews', label: '面试', icon: CalendarDays },
  { to: '/analytics', label: '数据统计', icon: BarChart3 },
  { to: '/me/settings', label: '设置', icon: Settings },
];

function isActivePath(pathname: string, to: string, exact?: boolean) {
  if (exact) return pathname === to;
  if (to === '/me') return pathname === '/me' || pathname.startsWith('/me/');
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function AppShell() {
  const { pathname } = useLocation();
  const inbox = useData((s) => s.jobs.filter((j) => j.status === 'inbox').length);

  return (
    <div className="app-root">
      {/* 桌面侧边栏 */}
      <aside
        className="fixed left-0 top-0 z-40 hidden h-full w-[var(--sidebar-w)] flex-col border-r border-[var(--color-line)] bg-white lg:flex"
        style={{ paddingTop: 'var(--safe-top)', paddingBottom: 'var(--safe-bottom)' }}
      >
        <div className="flex items-center gap-2 px-5 h-[60px]">
          <div className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[var(--color-brand-600)]">
            <span className="text-[13px] font-bold text-white">J</span>
          </div>
          <div>
            <div className="text-[15px] font-semibold leading-5 tracking-tight">JobPilot</div>
            <div className="text-[11px] leading-3 text-[var(--color-ink-400)]">求职助手</div>
          </div>
        </div>
        <nav className="mt-2 flex-1 overflow-y-auto px-3">
          {TABS.map((t) => {
            const active = isActivePath(pathname, t.to, t.exact);
            return (
              <NavLink
                key={t.to}
                to={t.to}
                className={cx(
                  'mb-0.5 flex h-10 items-center gap-2.5 rounded-[8px] px-2.5 text-[14px]',
                  active
                    ? 'bg-[var(--color-brand-50)] font-medium text-[var(--color-brand-700)]'
                    : 'text-[var(--color-ink-700)] hover:bg-[#f6f8fb]',
                )}
              >
                <t.icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                <span className="flex-1">{t.label}</span>
                {t.to === '/jobs' && inbox > 0 && (
                  <span className="rounded-full bg-[#eef1f6] px-1.5 text-[11px] leading-[18px] text-[var(--color-ink-500)] tnum">
                    {inbox}
                  </span>
                )}
              </NavLink>
            );
          })}
          <div className="my-2 h-px bg-[var(--color-line)]" />
          {SIDE_EXTRA.map((t) => {
            const active = isActivePath(pathname, t.to);
            return (
              <NavLink
                key={t.to}
                to={t.to}
                className={cx(
                  'mb-0.5 flex h-10 items-center gap-2.5 rounded-[8px] px-2.5 text-[14px]',
                  active
                    ? 'bg-[var(--color-brand-50)] font-medium text-[var(--color-brand-700)]'
                    : 'text-[var(--color-ink-700)] hover:bg-[#f6f8fb]',
                )}
              >
                <t.icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                {t.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="px-4 pb-3">
          <p className="text-[11px] leading-relaxed text-[var(--color-ink-400)]">
            数据保存在本机浏览器
            <br />
            支持导出备份与多设备同步
          </p>
        </div>
      </aside>

      <main className="app-main">
        <Outlet />
      </main>

      {/* 手机底部导航 */}
      <nav className="tabbar" aria-label="主导航">
        <div className="mx-auto flex h-[var(--tabbar-h)] max-w-[560px] items-stretch">
          {TABS.map((t) => {
            const active = isActivePath(pathname, t.to, t.exact);
            return (
              <NavLink
                key={t.to}
                to={t.to}
                replace={t.exact}
                className={cx(
                  'relative flex flex-1 flex-col items-center justify-center gap-0.5',
                  active ? 'text-[var(--color-brand-600)]' : 'text-[var(--color-ink-500)]',
                )}
              >
                <span className="relative">
                  <t.icon size={22} strokeWidth={active ? 2.2 : 1.7} />
                  {t.to === '/jobs' && inbox > 0 && !active && (
                    <span className="absolute -right-1.5 -top-1 h-1.5 w-1.5 rounded-full bg-[var(--color-danger-600)]" />
                  )}
                </span>
                <span className={cx('text-[10.5px] leading-3', active && 'font-medium')}>{t.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
