import { useCallback, useEffect, useState } from 'react';
import { Outlet, ScrollRestoration, useBlocker } from 'react-router-dom';
import { WifiOff, RefreshCw } from 'lucide-react';
import { ToastHost } from '@/components/ToastHost';
import { useData } from '@/stores/data';
import { useUI, toast } from '@/stores/ui';
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('jobpilot:need-refresh'));
  },
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('jobpilot:offline-ready'));
  },
});

function Splash() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3">
      <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--color-brand-600)]">
        <span className="text-[18px] font-bold text-white">J</span>
      </div>
      <p className="text-[13px] text-[var(--color-ink-500)]">正在加载本地数据…</p>
    </div>
  );
}

export function RootLayout() {
  const ready = useData((s) => s.ready);
  const error = useData((s) => s.error);
  const online = useUI((s) => s.online);
  const setOnline = useUI((s) => s.setOnline);
  const sheetCount = useUI((s) => s.sheetStack.length);
  const [needRefresh, setNeedRefresh] = useState(false);

  useEffect(() => {
    void useData.getState().init();
  }, []);

  useEffect(() => {
    const on = () => {
      setOnline(true);
      toast('网络已恢复', 'ok');
    };
    const off = () => {
      setOnline(false);
      toast('已进入离线模式，改动会保存在本机', 'error');
    };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    const need = () => setNeedRefresh(true);
    window.addEventListener('jobpilot:need-refresh', need);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('jobpilot:need-refresh', need);
    };
  }, [setOnline]);

  // 浏览器返回 / iOS 边缘返回（POP）：优先关闭弹层，而不是退出当前页面。
  // 程序化跳转（PUSH）不拦截，否则「关闭弹层后立即 navigate」会被误挡。
  const shouldBlock = useCallback(
    ({ historyAction }: { historyAction: string }) => sheetCount > 0 && historyAction === 'POP',
    [sheetCount],
  );
  const blocker = useBlocker(shouldBlock);
  useEffect(() => {
    if (blocker.state === 'blocked') {
      useUI.getState().closeTop();
      blocker.reset();
    }
  }, [blocker]);

  if (!ready) return <Splash />;

  return (
    <>
      <ScrollRestoration />
      <Outlet />
      <ToastHost />

      {error && (
        <div className="fixed inset-x-3 top-[calc(var(--safe-top)+8px)] z-50 rounded-[10px] border border-[#f3d2d2] bg-[#fdf3f3] px-3 py-2 text-[13px] text-[var(--color-danger-600)]">
          本地存储异常：{error}。请检查浏览器是否处于无痕模式或存储空间是否已满。
        </div>
      )}

      {/* 顶部状态区：离线提示 / 新版本提示，统一在页头下方堆叠 */}
      {(!online || needRefresh) && (
        <div
          className="fixed inset-x-0 z-40 flex flex-col items-center gap-2 px-3"
          style={{ top: 'calc(var(--safe-top) + 56px)' }}
        >
          {!online && (
            <div className="flex items-center gap-1.5 rounded-full border border-[#f3e0c2] bg-[var(--color-warn-50)] px-3 py-1.5 text-[12px] text-[var(--color-warn-600)] shadow-sm">
              <WifiOff size={12} />
              离线模式 · 数据已保存在本机
            </div>
          )}
          {needRefresh && (
            <div className="flex w-full max-w-[520px] items-center gap-2 rounded-[10px] border border-[var(--color-line)] bg-white px-3 py-2 shadow-[0_8px_24px_rgba(13,21,38,0.14)]">
              <RefreshCw size={15} className="shrink-0 text-[var(--color-brand-600)]" />
              <span className="flex-1 text-[12.5px] text-[var(--color-ink-700)]">有新版本可用</span>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setNeedRefresh(false)}>
                稍后
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => updateSW(true)}>
                立即更新
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
