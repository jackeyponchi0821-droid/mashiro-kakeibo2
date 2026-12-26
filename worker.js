/**
 * Mashiro AI proxy - Cloudflare Workers (Gemini + Groq + Grok + OpenAI / Vision + Long JSON + Retry)
 * Secrets: GEMINI_API_KEY, GROQ_API_KEY, XAI_API_KEY, OPENAI_API_KEY, MASHIRO_CLIENT_TOKEN, GITHUB_TOKEN
 * Vars:
 *   GEMINI_MODEL       (default: gemini-2.5-flash-lite)
 *   GROQ_MODEL         (default: llama-3.3-70b-versatile)
 *   GROQ_VISION_MODEL  (default: meta-llama/llama-4-scout-17b-16e-instruct)
 *   GROQ_COUNT_USAGE   (default: 0 / set "1" to count Groq tokens toward MONTHLY_BUDGET_JPY)
 *   XAI_MODEL          (default: grok-3-mini)
 *   OPENAI_MODEL       (default: gpt-5.4-mini)
 *   MONTHLY_BUDGET_JPY (default: 800)
 *   USDJPY             (default: 155)
 *   ALLOWED_ORIGIN
 * Binding: USAGE_KV (KV namespace)
 */
const cors = (origin, allowed) => ({
  'Access-Control-Allow-Origin': allowed === '*' ? '*' : (origin === allowed ? origin : allowed),
  'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Vary': 'Origin'
});
const json = (obj, status, headers) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers }
});
const monthKey = () => new Date().toISOString().slice(0, 7);
const safeJson = async r => { try { return await r.json(); } catch { return {}; } };

function normalizeReply(text) {
  const raw = String(text || '').trim();
  const match = raw.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed = JSON.parse(match[0]);
      if (parsed && typeof parsed === 'object') {
        return {
          mood: String(parsed.mood || 'happy'),
          reply: raw,
          parsedObj: parsed
        };
      }
    } catch (_) {}
  }
  return { mood: 'happy', reply: raw, parsedObj: null };
}

function buildDeduplicatedHistory(rawHistory, currentMessage) {
  const list = Array.isArray(rawHistory) ? rawHistory.slice(-12) : [];
  const cur = String(currentMessage || '').trim();
  if (list.length > 0 && cur) {
    const last = list[list.length - 1];
    if (last && last.role === 'user' && String(last.content || '').trim() === cur) {
      return list.slice(0, -1);
    }
  }
  return list;
}

function sanitizeImages(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  return rawImages
    .slice(0, 6)
    .filter(im => im && typeof im.data === 'string' && im.data.length > 10)
    .map(im => ({
      mimeType: String(im.mimeType || 'image/jpeg'),
      data: String(im.data)
    }));
}

// タイムアウト＆自動リトライ付き fetch（429 / 5xx / ネットワーク切断時に再試行）
async function fetchWithRetry(url, options, retries = 1, timeoutMs = 25000) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok || (res.status < 500 && res.status !== 429) || i === retries) {
        return res;
      }
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (i === retries) throw err;
    }
    await new Promise(r => setTimeout(r, 700 * (i + 1)));
  }
  throw lastErr || new Error('Fetch failed');
}

async function callGemini(env, body) {
  if (!env.GEMINI_API_KEY) throw Object.assign(new Error('WorkerにGEMINI_API_KEYが設定されていません'), { status: 503 });
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
  const endpoint = env.GEMINI_ENDPOINT || `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent`;

  const currentMessage = String(body.message || 'おしゃべりしよう').slice(0, 4000);
  const dedupHistory = buildDeduplicatedHistory(body.history, currentMessage);
  const images = sanitizeImages(body.images);

  const contents = [];
  for (const item of dedupHistory) {
    if (!item || !['user', 'assistant'].includes(item.role) || !item.content) continue;
    contents.push({
      role: item.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(item.content).slice(0, 1500) }]
    });
  }

  const userParts = [{ text: currentMessage }];
  for (const im of images) {
    userParts.push({
      inlineData: {
        mimeType: im.mimeType,
        data: im.data
      }
    });
  }
  contents.push({ role: 'user', parts: userParts });

  const requestedTokens = Number(body.maxOutputTokens) || (images.length > 0 ? 2200 : 480);
  const maxTokens = Math.min(2800, Math.max(120, requestedTokens));
  const mimeType = body.responseMimeType === 'text/plain' ? 'text/plain' : 'application/json';

  const r = await fetchWithRetry(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: String(body.systemInstruction || '').slice(0, 15000) }] },
      contents,
      generationConfig: {
        temperature: images.length > 0 ? 0.35 : 0.85,
        maxOutputTokens: maxTokens,
        responseMimeType: mimeType
      }
    })
  });
  const data = await safeJson(r);
  if (!r.ok) throw Object.assign(new Error(data.error?.message || `Gemini API HTTP ${r.status}`), { status: r.status });
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || '';
  const usage = data.usageMetadata || {};
  return {
    ...normalizeReply(text),
    provider: 'gemini',
    model,
    inputTokens: usage.promptTokenCount || 0,
    outputTokens: usage.candidatesTokenCount || 0
  };
}

async function callGroq(env, body) {
  if (!env.GROQ_API_KEY) throw Object.assign(new Error('WorkerにGROQ_API_KEYが設定されていません'), { status: 503 });

  const currentMessage = String(body.message || 'おしゃべりしよう').slice(0, 4000);
  const dedupHistory = buildDeduplicatedHistory(body.history, currentMessage);
  // Groq Visionの上限に合わせ最大5枚までに制限
  const images = sanitizeImages(body.images).slice(0, 5);
  const model = images.length > 0
    ? (env.GROQ_VISION_MODEL || 'meta-llama/llama-4-scout-17b-16e-instruct')
    : (env.GROQ_MODEL || 'llama-3.3-70b-versatile');

  const jsonHint = body.responseMimeType === 'text/plain' ? '' : '\nJSONオブジェクトのみを返してください。';
  const messages = [
    { role: 'system', content: String(body.systemInstruction || '').slice(0, 15000) + jsonHint }
  ];

  for (const item of dedupHistory) {
    if (!item || !['user', 'assistant'].includes(item.role) || !item.content) continue;
    messages.push({ role: item.role, content: String(item.content).slice(0, 1500) });
  }

  if (images.length > 0) {
    const userContent = [{ type: 'text', text: currentMessage }];
    for (const im of images) {
      userContent.push({
        type: 'image_url',
        image_url: { url: `data:${im.mimeType};base64,${im.data}` }
      });
    }
    messages.push({ role: 'user', content: userContent });
  } else {
    messages.push({ role: 'user', content: currentMessage });
  }

  const requestedTokens = Number(body.maxOutputTokens) || (images.length > 0 ? 2200 : 480);
  const maxTokens = Math.min(2800, Math.max(120, requestedTokens));

  const r = await fetchWithRetry('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.GROQ_API_KEY}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: images.length > 0 ? 0.35 : 0.80,
      max_tokens: maxTokens
    })
  });
  const data = await safeJson(r);
  if (!r.ok) throw Object.assign(new Error(data.error?.message || `Groq API HTTP ${r.status}`), { status: r.status });
  const text = data.choices?.[0]?.message?.content || '';
  return {
    ...normalizeReply(text),
    provider: 'groq',
    model,
    inputTokens: data.usage?.prompt_tokens || 0,
    outputTokens: data.usage?.completion_tokens || 0
  };
}

async function callGrok(env, body) {
  if (!env.XAI_API_KEY) throw Object.assign(new Error('WorkerにXAI_API_KEYが設定されていません'), { status: 503 });
  const model = env.XAI_MODEL || 'grok-3-mini';

  const currentMessage = String(body.message || 'おしゃべりしよう').slice(0, 4000);
  const dedupHistory = buildDeduplicatedHistory(body.history, currentMessage);
  const images = sanitizeImages(body.images);

  const jsonHint = body.responseMimeType === 'text/plain' ? '' : '\nJSONオブジェクトのみを返してください。';
  const messages = [
    { role: 'system', content: String(body.systemInstruction || '').slice(0, 15000) + jsonHint }
  ];

  for (const item of dedupHistory) {
    if (!item || !['user', 'assistant'].includes(item.role) || !item.content) continue;
    messages.push({ role: item.role, content: String(item.content).slice(0, 1500) });
  }

  if (images.length > 0) {
    const userContent = [{ type: 'text', text: currentMessage }];
    for (const im of images) {
      userContent.push({
        type: 'image_url',
        image_url: { url: `data:${im.mimeType};base64,${im.data}` }
      });
    }
    messages.push({ role: 'user', content: userContent });
  } else {
    messages.push({ role: 'user', content: currentMessage });
  }

  const requestedTokens = Number(body.maxOutputTokens) || (images.length > 0 ? 2200 : 480);
  const maxTokens = Math.min(2800, Math.max(120, requestedTokens));

  const r = await fetchWithRetry('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.XAI_API_KEY}` },
    body: JSON.stringify({
      model,
      messages,
      temperature: images.length > 0 ? 0.35 : 0.85,
      max_tokens: maxTokens
    })
  });
  const data = await safeJson(r);
  if (!r.ok) throw Object.assign(new Error(data.error?.message || `Grok API HTTP ${r.status}`), { status: r.status });
  const text = data.choices?.[0]?.message?.content || '';
  return {
    ...normalizeReply(text),
    provider: 'grok',
    model,
    inputTokens: data.usage?.prompt_tokens || 0,
    outputTokens: data.usage?.completion_tokens || 0
  };
}

async function callOpenAI(env, body) {
  if (!env.OPENAI_API_KEY) throw Object.assign(new Error('WorkerにOPENAI_API_KEYが設定されていません'), { status: 503 });
  const model = env.OPENAI_MODEL || 'gpt-5.4-mini';

  const currentMessage = String(body.message || 'おしゃべりしよう').slice(0, 4000);
  const dedupHistory = buildDeduplicatedHistory(body.history, currentMessage);
  const images = sanitizeImages(body.images);

  const input = [];
  for (const item of dedupHistory) {
    if (!item || !['user', 'assistant'].includes(item.role) || !item.content) continue;
    input.push({ role: item.role, content: String(item.content).slice(0, 1500) });
  }

  if (images.length > 0) {
    const userContent = [{ type: 'input_text', text: currentMessage }];
    for (const im of images) {
      userContent.push({
        type: 'input_image',
        image_url: `data:${im.mimeType};base64,${im.data}`
      });
    }
    input.push({ role: 'user', content: userContent });
  } else {
    input.push({ role: 'user', content: currentMessage });
  }

  const requestedTokens = Number(body.maxOutputTokens) || (images.length > 0 ? 2200 : 480);
  const maxTokens = Math.min(2800, Math.max(120, requestedTokens));
  const jsonHint = body.responseMimeType === 'text/plain' ? '' : '\nJSONオブジェクトのみを返してください。';

  const r = await fetchWithRetry('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.OPENAI_API_KEY}` },
    body: JSON.stringify({
      model,
      instructions: String(body.systemInstruction || '').slice(0, 15000) + jsonHint,
      input,
      max_output_tokens: maxTokens
    })
  });
  const data = await safeJson(r);
  if (!r.ok) throw Object.assign(new Error(data.error?.message || `OpenAI API HTTP ${r.status}`), { status: r.status });
  const text = data.output?.flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('') || data.output_text || '';
  return {
    ...normalizeReply(text),
    provider: 'openai',
    model,
    inputTokens: data.usage?.input_tokens || 0,
    outputTokens: data.usage?.output_tokens || 0
  };
}

async function getUsage(env) {
  if (!env.USAGE_KV) return { yen: 0, warning: 'USAGE_KV未接続：予算計測なし' };
  return await env.USAGE_KV.get(`usage:${monthKey()}`, 'json') || { yen: 0, calls: 0 };
}

async function addUsage(env, result) {
  if (!env.USAGE_KV) return;
  const key = `usage:${monthKey()}`;
  const current = await env.USAGE_KV.get(key, 'json') || { yen: 0, calls: 0 };
  const countGroq = String(env.GROQ_COUNT_USAGE || '0') === '1';
  const rateTable = {
    gemini: { input: 0.10, output: 0.40 },
    groq:   countGroq ? { input: 0.59, output: 0.79 } : { input: 0, output: 0 },
    grok:   { input: 0.30, output: 0.50 },
    openai: { input: 0.75, output: 4.50 }
  };
  const rates = rateTable[result.provider] || rateTable.openai;
  const usd = (result.inputTokens * rates.input + result.outputTokens * rates.output) / 1_000_000;
  const yen = usd * Number(env.USDJPY || 155);
  const next = {
    yen: Math.round((Number(current.yen || 0) + yen) * 10000) / 10000,
    calls: Number(current.calls || 0) + 1,
    updatedAt: new Date().toISOString()
  };
  await env.USAGE_KV.put(key, JSON.stringify(next), { expirationTtl: 60 * 60 * 24 * 45 });
  return next;
}

// 家計簿データ同期: 非公開リポジトリ mashiro-kakeibo-data の kakeibo-data.json を読み書きする
const SYNC_REPO = 'jackeyponchi0821-droid/mashiro-kakeibo-data';
const SYNC_PATH = 'kakeibo-data.json';
async function githubSync(request, env, headers) {
  if (!env.GITHUB_TOKEN) return json({ error: 'WorkerにGITHUB_TOKENが設定されていません' }, 503, headers);
  const api = `https://api.github.com/repos/${SYNC_REPO}/contents/${SYNC_PATH}`;
  const ghHeaders = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'mashiro-kakeibo-sync',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (request.method === 'GET') {
    const r = await fetch(api, { headers: ghHeaders });
    if (r.status === 404) return json({ exists: false }, 200, headers);
    if (!r.ok) return json({ error: `GitHub読み込み失敗 (${r.status})` }, 502, headers);
    const data = await r.json();
    const text = new TextDecoder().decode(Uint8Array.from(atob(String(data.content || '').replace(/\n/g, '')), c => c.charCodeAt(0)));
    let payload = null;
    try { payload = JSON.parse(text); } catch (_) {}
    return json({ exists: true, sha: data.sha, payload }, 200, headers);
  }
  if (request.method === 'POST') {
    let body;
    try { body = await request.json(); } catch { return json({ error: 'リクエストJSONが不正です' }, 400, headers); }
    if (!body || typeof body !== 'object' || !body.payload || !body.payload.months) {
      return json({ error: '保存するデータの形式が違います' }, 400, headers);
    }
    const text = JSON.stringify(body.payload);
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    bytes.forEach(b => { binary += String.fromCharCode(b); });
    const putBody = {
      message: `家計簿データ同期 ${new Date().toISOString()}`,
      content: btoa(binary)
    };
    if (body.sha) putBody.sha = body.sha;
    const r = await fetch(api, { method: 'PUT', headers: { ...ghHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify(putBody) });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      return json({ error: `GitHub保存失敗 (${r.status})`, detail: detail.slice(0, 200) }, 502, headers);
    }
    const data = await r.json();
    return json({ ok: true, sha: data.content?.sha || null }, 200, headers);
  }
  return json({ error: 'Not found' }, 404, headers);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN || '*';
    const headers = cors(origin, allowed);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true, service: 'mashiro-ai-proxy', providers: ['gemini', 'groq', 'grok', 'openai'] }, 200, headers);
    }
    if (!((request.method === 'POST' && url.pathname === '/chat') || url.pathname === '/sync')) return json({ error: 'Not found' }, 404, headers);
    if (!env.MASHIRO_CLIENT_TOKEN || request.headers.get('Authorization') !== `Bearer ${env.MASHIRO_CLIENT_TOKEN}`) {
      return json({ error: '接続トークンが一致しません' }, 401, headers);
    }
    if (url.pathname === '/sync') return githubSync(request, env, headers);

    let body;
    try { body = await request.json(); } catch { return json({ error: 'リクエストJSONが不正です' }, 400, headers); }

    const budget = Number(env.MONTHLY_BUDGET_JPY || 800);
    const usage = await getUsage(env);
    if (Number(usage.yen || 0) >= budget) {
      return json({ error: `月額予算の目安 ${budget}円に達したため停止しました`, usage }, 429, headers);
    }

    const preference = ['gemini', 'groq', 'grok', 'openai'].includes(body.provider) ? body.provider : 'auto';
    const orderMap = {
      auto:   ['gemini', 'groq', 'grok', 'openai'],
      gemini: ['gemini', 'groq', 'grok', 'openai'],
      groq:   ['groq', 'gemini', 'grok', 'openai'],
      grok:   ['grok', 'gemini', 'groq', 'openai'],
      openai: ['openai', 'gemini', 'groq', 'grok']
    };
    const order = orderMap[preference];
    const errors = [];
    let lastError;

    for (let i = 0; i < order.length; i++) {
      const provider = order[i];
      try {
        const result =
          provider === 'gemini' ? await callGemini(env, body) :
          provider === 'groq'   ? await callGroq(env, body) :
          provider === 'grok'   ? await callGrok(env, body) :
                                  await callOpenAI(env, body);
        const newUsage = await addUsage(env, result);
        return json({
          mood: result.mood,
          reply: result.reply,
          provider: result.provider,
          model: result.model,
          usage: newUsage || usage
        }, 200, headers);
      } catch (e) {
        lastError = e;
        errors.push(`${provider}: ${e.message || e}`);
        const status = Number(e.status || 500);
        // キー未設定(503)や一時エラー(429/5xx)、タイムアウトは次へフォールバック
        const retryable = status === 429 || status >= 500 || e.name === 'AbortError';
        if (!retryable || i === order.length - 1) break;
      }
    }

    return json({
      error: String(lastError?.message || 'AI接続に失敗しました').slice(0, 220),
      details: errors,
      status: lastError?.status || 500
    }, lastError?.status === 429 ? 429 : 502, headers);
  }
};