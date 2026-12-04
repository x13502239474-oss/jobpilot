import { useEffect, useRef, useState } from 'react';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/**
 * 自动保存：值变化后 debounce 落库，返回保存状态用于 UI 展示。
 * - 首次渲染不触发
 * - 卸载前若仍在等待，立即落库（避免误触返回丢内容）
 */
export function useAutosave<T>(value: T, save: (v: T) => Promise<void>, delay = 700) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const first = useRef(true);
  const saveRef = useRef(save);
  const valueRef = useRef(value);
  const timerRef = useRef<number | null>(null);
  saveRef.current = save;
  valueRef.current = value;

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setStatus('saving');
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      saveRef.current(valueRef.current)
        .then(() => setStatus('saved'))
        .catch(() => setStatus('error'));
    }, delay);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [value, delay]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        void saveRef.current(valueRef.current);
      }
    };
  }, []);

  return status;
}

/** 离开页面 / 关闭标签页时的未保存提醒 */
export function useBeforeUnload(when: boolean) {
  useEffect(() => {
    if (!when) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [when]);
}

/** 媒体查询（用于桌面/手机差异化渲染） */
export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false,
  );
  useEffect(() => {
    const mq = window.matchMedia(query);
    const handler = () => setMatch(mq.matches);
    handler();
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [query]);
  return match;
}
