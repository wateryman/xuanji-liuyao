/**
 * AI 解卦客户端：请求后端 /api/jiegua，边收边显示。
 * 部署时若前后端不同域，用环境变量 VITE_JIEGUA_API 指定后端完整地址。
 */
const ENDPOINT: string = (import.meta.env.VITE_JIEGUA_API as string | undefined) || '/api/jiegua';
const CACHE_PREFIX = 'xuanji_jiegua_v1_';

export interface ReadingRequest {
  question: string;
  topic: string;
  chart: string;
  reference: string;
}

export async function streamReading(
  req: ReadingRequest,
  onText: (fullText: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new Error('无法连接解卦服务，请检查网络或稍后再试。');
  }
  if (!res.ok) {
    let msg =
      res.status >= 500 && res.status !== 503
        ? '解卦服务未启动或暂不可用（本地开发请先运行 npm run server）。'
        : `解卦服务出错（${res.status}）`;
    try {
      const j = await res.json();
      if (j?.error) msg = j.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  let text = '';
  if (res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      onText(text);
    }
    text += decoder.decode();
  } else {
    text = await res.text();
  }
  onText(text);
  if (!text.trim()) throw new Error('解卦服务没有返回内容，请重试。');
  return text;
}

export function readingCacheKey(parts: string[]): string {
  // 简单字符串哈希，避免 key 过长
  let h = 5381;
  const s = parts.join('|');
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return CACHE_PREFIX + (h >>> 0).toString(36);
}

export function loadCachedReading(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveCachedReading(key: string, text: string) {
  try {
    localStorage.setItem(key, text);
  } catch {
    /* ignore quota */
  }
}
