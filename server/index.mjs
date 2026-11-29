/**
 * 玄机六爻 · AI 解卦后端
 * - 零依赖，Node ≥ 18（使用内置 fetch）
 * - 默认接阿里云百炼 · 通义千问（OpenAI 兼容模式），也兼容 DeepSeek 等任意 OpenAI 格式接口
 * - 流式返回纯文本，前端边收边显示
 * - 可直接部署为腾讯云 SCF「Web 函数」（见 scf_bootstrap），或在云服务器上 node index.mjs
 *
 * 接口：POST /api/jiegua   { question, topic, chart, reference }
 *       GET  /api/health
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompt.mjs';

// ── 读取 .env（不引入 dotenv 依赖） ──
const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const PORT = Number(process.env.PORT || 9000);
const BASE_URL = (process.env.LLM_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/+$/, '');
const API_KEY = process.env.LLM_API_KEY || process.env.DASHSCOPE_API_KEY || '';
const IS_DASHSCOPE = BASE_URL.includes('dashscope');
const MODEL = process.env.LLM_MODEL || 'qwen-plus';
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || '*';
const RATE_LIMIT = Number(process.env.RATE_LIMIT_PER_HOUR || 20);
const MAX_BODY = 32 * 1024;

// ── 简易限流：每 IP 每小时 N 次 ──
const hits = new Map();
function allow(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  if (list.length >= RATE_LIMIT) {
    hits.set(ip, list);
    return false;
  }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < 3600_000)) hits.delete(k);
  return true;
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOW_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Origin');
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');

async function handleJiegua(req, res) {
  if (!API_KEY) return sendJson(res, 503, { error: '解卦服务尚未配置通义千问密钥（LLM_API_KEY）。' });

  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (!allow(ip)) return sendJson(res, 429, { error: '解卦过于频繁，请稍后再来。一事一占，静心为上。' });

  let body;
  try {
    body = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: '请求格式有误。' });
  }
  const chart = clip(body.chart, 6000);
  if (!chart) return sendJson(res, 400, { error: '缺少排盘数据。' });
  const userPrompt = buildUserPrompt({
    question: clip(body.question, 200),
    topic: clip(body.topic, 20),
    chart,
    reference: clip(body.reference, 3000),
  });

  const ac = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) ac.abort();
  });

  let upstream;
  try {
    upstream = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${API_KEY}` },
      body: JSON.stringify({
        model: MODEL,
        stream: true,
        temperature: 0.7,
        max_tokens: 2000,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        // 通义千问 Qwen3 系列：关闭思考模式，直接输出正文，首字更快
        ...(IS_DASHSCOPE ? { enable_thinking: false } : {}),
      }),
      signal: ac.signal,
    });
  } catch (e) {
    console.error('[jiegua] upstream connect failed:', e?.message);
    return sendJson(res, 502, { error: '无法连接大模型服务，请稍后再试。' });
  }

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => '');
    console.error('[jiegua] upstream error', upstream.status, text.slice(0, 500));
    const msg =
      upstream.status === 401
        ? '大模型密钥无效，请检查 LLM_API_KEY。'
        : upstream.status === 429
          ? '大模型调用过于频繁或额度不足，请稍后再试。'
          : `大模型服务返回错误（${upstream.status}）。`;
    return sendJson(res, 502, { error: msg });
  }

  res.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'X-Accel-Buffering': 'no',
  });

  const decoder = new TextDecoder();
  let buf = '';
  try {
    for await (const chunk of upstream.body) {
      buf += decoder.decode(chunk, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        try {
          const delta = JSON.parse(data).choices?.[0]?.delta?.content;
          if (delta) res.write(delta);
        } catch {
          /* 忽略心跳等非 JSON 行 */
        }
      }
    }
  } catch (e) {
    if (e?.name !== 'AbortError') console.error('[jiegua] stream error:', e?.message);
  }
  res.end();
}

const server = http.createServer(async (req, res) => {
  cors(res);
  const url = new URL(req.url || '/', 'http://localhost');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }
  if (req.method === 'GET' && url.pathname.endsWith('/api/health')) {
    return sendJson(res, 200, { ok: true, model: MODEL, configured: Boolean(API_KEY) });
  }
  if (req.method === 'POST' && url.pathname.endsWith('/api/jiegua')) {
    try {
      return await handleJiegua(req, res);
    } catch (e) {
      console.error('[jiegua] unexpected:', e);
      if (!res.headersSent) return sendJson(res, 500, { error: '解卦服务出错。' });
      return res.end();
    }
  }
  sendJson(res, 404, { error: 'not found' });
});

server.listen(PORT, () => {
  console.log(`[玄机解卦] 监听 :${PORT} · 模型 ${MODEL} · ${API_KEY ? '密钥已配置' : '⚠ 未配置 LLM_API_KEY'}`);
});
