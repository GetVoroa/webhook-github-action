// Starts a GitHub Actions workflow when a Voroa deploy goes live.
// Your GitHub token stays in this service; Voroa never sees it.
import http from 'node:http';
import { verifyVoroaWebhook } from './verify.js';

const PORT = process.env.PORT || 3000;
const SECRET = process.env.VOROA_WEBHOOK_SECRET;
const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_WORKFLOW, GITHUB_REF = 'main', SERVICE_ID } = process.env;
const seen = new Set(); // webhook-id values already handled (a retry keeps the same id)

async function dispatch(event) {
  if (event.type !== 'deploy.succeeded') return;
  if (SERVICE_ID && event.data?.service_id !== SERVICE_ID) return;
  const url = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/actions/workflows/${GITHUB_WORKFLOW}/dispatches`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      ref: GITHUB_REF,
      inputs: {
        service_name: String(event.data?.service_name ?? ''),
        commit: String(event.data?.commit ?? ''),
        dashboard_url: String(event.data?.dashboard_url ?? ''),
      },
    }),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}: ${await res.text()}`);
  console.log(`workflow ${GITHUB_WORKFLOW} started for ${event.data?.service_name}`);
}

http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') { res.writeHead(200); return res.end('ok'); }
  if (req.method !== 'POST' || req.url !== '/webhook') { res.writeHead(404); return res.end(); }

  let raw = '';
  req.setEncoding('utf8');
  req.on('data', (chunk) => { raw += chunk; if (raw.length > 1e6) req.destroy(); });
  req.on('end', () => {
    const check = verifyVoroaWebhook(SECRET, req.headers, raw);
    if (!check.ok) { console.warn('rejected:', check.reason); res.writeHead(401); return res.end(); }
    res.writeHead(200); res.end(); // answer first, call GitHub afterwards
    if (seen.has(check.id)) return;
    seen.add(check.id);
    if (seen.size > 10000) seen.delete(seen.values().next().value);
    let event;
    try { event = JSON.parse(raw); } catch { console.error('body is not JSON'); return; }
    dispatch(event).catch((e) => console.error('dispatch failed:', e.message));
  });
}).listen(PORT, () => console.log(`listening on ${PORT}`));
