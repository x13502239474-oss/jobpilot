/**
 * JD 剪藏（Bookmarklet）
 *
 * 设计边界：
 * - 在用户自己已登录的浏览器里、由用户主动点击触发；
 * - 只读取当前页面上用户能看到的文本，不绕过任何登录、验证码或反爬机制；
 * - 一次一页，不做批量抓取、不做后台轮询。
 * 这相当于「网页剪藏」，而不是爬虫。
 */

export interface ClipPayload {
  /** 页面标题 */
  t: string;
  /** 页面地址 */
  u: string;
  /** 正文文本 */
  x: string;
}

/** 生成可在书签栏保存的 javascript: 链接 */
export function buildBookmarklet(origin: string): string {
  const code =
    "(function(){" +
    "try{" +
    "var sel=String(window.getSelection?window.getSelection():'');" +
    "var node=document.querySelector('main,article,[class*=job-detail],[class*=jobDetail],[class*=position],[id*=main]')||document.body;" +
    "var text=(sel&&sel.length>80)?sel:(node.innerText||'');" +
    "text=text.replace(/\\n{3,}/g,'\\n\\n').trim().slice(0,6000);" +
    "var json=JSON.stringify({t:document.title||'',u:location.href,x:text});" +
    "var b64=btoa(unescape(encodeURIComponent(json)));" +
    "window.open('" +
    origin +
    "/clip?d='+encodeURIComponent(b64),'_blank');" +
    "}catch(e){alert('剪藏失败：'+e.message);}" +
    "})();";
  return `javascript:${code}`;
}

export function encodeClip(payload: ClipPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin);
}

export function decodeClip(raw: string): ClipPayload | null {
  try {
    const bin = atob(raw);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    const data = JSON.parse(json) as Partial<ClipPayload>;
    if (typeof data.x !== 'string') return null;
    return { t: data.t ?? '', u: data.u ?? '', x: data.x };
  } catch {
    return null;
  }
}

/** 从网页标题里去掉站点后缀，例如「高级后端工程师 - BOSS直聘」 */
export function cleanPageTitle(title: string): string {
  return title
    .replace(/[-_|｜—–]\s*(BOSS直聘|拉勾|猎聘|智联招聘|前程无忧|实习僧|脉脉|看准网|职友集|猎萝卜|58同城).*$/i, '')
    .replace(/\s*[-_|｜]\s*招聘.*$/i, '')
    .trim()
    .slice(0, 60);
}

export function sourceFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '');
    const map: Record<string, string> = {
      'zhipin.com': 'BOSS直聘',
      'lagou.com': '拉勾',
      'liepin.com': '猎聘',
      'zhaopin.com': '智联招聘',
      '51job.com': '前程无忧',
      'shixiseng.com': '实习僧',
      'maimai.cn': '脉脉',
      'kanzhun.com': '看准网',
      'jobui.com': '职友集',
      '58.com': '58同城',
    };
    for (const [k, v] of Object.entries(map)) if (host.includes(k)) return v;
    return host;
  } catch {
    return '';
  }
}
