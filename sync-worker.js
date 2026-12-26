// マシロ家計簿 同期専用Worker
// Secrets: GITHUB_TOKEN（mashiro-kakeibo-data だけ Contents Read and write）, SYNC_TOKEN（アプリに入れる合言葉と同じ値）
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization'
};
const json = (obj, status) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors }
});
const REPO = 'jackeyponchi0821-droid/mashiro-kakeibo-data';
const PATH = 'kakeibo-data.json';

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/health') return json({ ok: true, service: 'mashiro-sync' }, 200);
    if (url.pathname !== '/sync') return json({ error: 'Not found' }, 404);
    if (!env.SYNC_TOKEN || request.headers.get('Authorization') !== 'Bearer ' + env.SYNC_TOKEN) {
      return json({ error: '合言葉が一致しません' }, 401);
    }
    if (!env.GITHUB_TOKEN) return json({ error: 'WorkerにGITHUB_TOKENが設定されていません' }, 503);
    const api = 'https://api.github.com/repos/' + REPO + '/contents/' + PATH;
    const gh = {
      Authorization: 'Bearer ' + env.GITHUB_TOKEN,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'mashiro-kakeibo-sync',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (request.method === 'GET') {
      const r = await fetch(api, { headers: gh });
      if (r.status === 404) return json({ exists: false }, 200);
      if (!r.ok) return json({ error: 'GitHub読み込み失敗 (' + r.status + ')' }, 502);
      const data = await r.json();
      const text = new TextDecoder().decode(Uint8Array.from(atob(String(data.content || '').replace(/\n/g, '')), c => c.charCodeAt(0)));
      let payload = null;
      try { payload = JSON.parse(text); } catch (_) {}
      return json({ exists: true, sha: data.sha, payload }, 200);
    }
    if (request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'リクエストJSONが不正です' }, 400); }
      if (!body || !body.payload || !body.payload.months) return json({ error: '保存するデータの形式が違います' }, 400);
      const bytes = new TextEncoder().encode(JSON.stringify(body.payload));
      let binary = '';
      bytes.forEach(b => { binary += String.fromCharCode(b); });
      const putBody = { message: '家計簿データ同期 ' + new Date().toISOString(), content: btoa(binary) };
      if (body.sha) putBody.sha = body.sha;
      const r = await fetch(api, { method: 'PUT', headers: { ...gh, 'Content-Type': 'application/json' }, body: JSON.stringify(putBody) });
      if (!r.ok) return json({ error: 'GitHub保存失敗 (' + r.status + ')' }, 502);
      const data = await r.json();
      return json({ ok: true, sha: (data.content && data.content.sha) || null }, 200);
    }
    return json({ error: 'Not found' }, 404);
  }
};
