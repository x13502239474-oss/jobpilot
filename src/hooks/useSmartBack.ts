import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * 智能返回：
 * 1) 有真实历史记录（history.state.idx > 0）→ 返回上一页
 * 2) 无历史（直接打开/刷新深层链接）→ 回到所属一级页面，避免出现空白页
 */
export function useSmartBack(fallback: string) {
  const navigate = useNavigate();
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(fallback, { replace: true });
  }, [navigate, fallback]);
}
