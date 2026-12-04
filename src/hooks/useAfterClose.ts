import { useCallback } from 'react';

/**
 * 弹层关闭后再执行导航。
 * 原因：全局返回拦截（useBlocker）会在任意弹层打开时阻止路由跳转，
 * 因此「关闭弹层 + 立即 navigate」会被拦截。等弹层真正卸载后再跳转。
 */
export function useAfterClose() {
  return useCallback((fn: () => void) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(fn);
    });
  }, []);
}
