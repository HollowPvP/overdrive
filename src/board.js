// Online leaderboard on Firestore's REST API: no SDK, no sign-in. What may be written is decided by firestore.rules.
// The project id is public by design. While it is empty the game simply has no leaderboard.
export const PROJECT = 'overdrive-scores';
export const online = () => !!(PROJECT || globalThis.__board);
export const NAME = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,14}[A-Za-z0-9]$/;
const db = () => `projects/${PROJECT || globalThis.__board}/databases/(default)/documents`, api = 'https://firestore.googleapis.com/v1/';
async function call(path, body) {
  const r = await fetch(api + path, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(9000) });
  if (!r.ok) throw Object.assign(new Error('leaderboard ' + r.status), { status: r.status }); return r.json();
}
const INT = ['score', 'wave', 'kills', 'secs', 'diff'], STR = ['name', 'frame', 'arena'];
export async function post(board, run) {
  const id = [...crypto.getRandomValues(new Uint8Array(12))].map(v => v.toString(16).padStart(2, '0')).join(''), fields = {}; for (const k of INT) fields[k] = { integerValue: String(Math.round(run[k])) }; for (const k of STR) fields[k] = { stringValue: run[k] };
  await call(db() + ':commit', { writes: [{ update: { name: `${db()}/boards/${board}/scores/${id}`, fields }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] });
}
// Best run per name, highest first.
export async function top(board) {
  const rows = await call(`${db()}/boards/${board}:runQuery`, { structuredQuery: { from: [{ collectionId: 'scores' }], orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }], limit: 50 } }), seen = new Set(), out = [];
  for (const { document: d } of rows) { if (!d) continue; const o = {}; for (const k of INT) o[k] = Number(d.fields[k]?.integerValue || 0); for (const k of STR) o[k] = String(d.fields[k]?.stringValue || ''); const n = o.name.toLowerCase(); if (!seen.has(n)) { seen.add(n); out.push(o); } } return out;
}
