// Co-op transport: a direct browser-to-browser WebRTC link. Firestore only carries the two short handshake messages,
// in a room document that can be fetched by its code but never listed, and is deleted once the players are connected.
import { PROJECT } from './board.js';
const api = 'https://firestore.googleapis.com/v1/', base = `projects/${PROJECT}/databases/(default)/documents`, AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }], wait = ms => new Promise(r => setTimeout(r, ms));
export const CODE = /^[A-HJ-NP-Z2-9]{6}$/, newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map(v => AB[v & 31]).join('');
const fail = (why, m) => Object.assign(new Error(m || why), { why });
async function req(path, method, body, keep) { let r; try { r = await fetch(api + path, { method, keepalive: !!keep, body: body && JSON.stringify(body), signal: AbortSignal.timeout(9000) }); } catch { throw fail('offline'); } if (r.status === 404) return null; if (!r.ok) throw fail(r.status === 429 ? 'quota' : 'refused', 'rooms ' + r.status); return r.json(); }
const S = v => ({ stringValue: v });
const cloud = {
  put: (c, offer) => req(base + ':commit', 'POST', { writes: [{ update: { name: `${base}/rooms/${c}`, fields: { offer: S(offer) } }, updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }], currentDocument: { exists: false } }] }),
  answer: (c, a) => req(base + ':commit', 'POST', { writes: [{ update: { name: `${base}/rooms/${c}`, fields: { answer: S(a) } }, updateMask: { fieldPaths: ['answer'] }, currentDocument: { exists: true } }] }),
  get: async c => { const d = await req(`${base}/rooms/${c}`, 'GET'); return d && { offer: d.fields.offer?.stringValue, answer: d.fields.answer?.stringValue }; },
  del: c => req(`${base}/rooms/${c}`, 'DELETE', undefined, true).catch(() => { }),
};
// Same-machine rooms for playtests: ?dev&rooms=local
const local = { put: async (c, offer) => localStorage.setItem('room.' + c, JSON.stringify({ offer })), answer: async (c, answer) => localStorage.setItem('room.' + c, JSON.stringify({ ...await local.get(c), answer })), get: async c => JSON.parse(localStorage.getItem('room.' + c) || 'null'), del: async c => localStorage.removeItem('room.' + c) };
const rooms = () => /[?&]rooms=local/.test(location.search) ? local : cloud;
export const coopReady = () => !!PROJECT && typeof RTCPeerConnection === 'function';
export class Link {
  constructor() { this.pc = new RTCPeerConnection({ iceServers: ICE }); this.up = false; this.dead = false; this.onmsg = this.onup = this.ondown = null; this.pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(this.pc.connectionState)) this.down(); }; addEventListener('pagehide', this.bye = () => { if (this.code) rooms().del(this.code); this.close(); }); }
  wire(ch) { this[ch.label] = ch; ch.onmessage = e => this.onmsg?.(e.data); ch.onclose = () => this.down(); ch.onopen = () => { if (this.ev?.readyState === 'open' && this.st?.readyState === 'open' && !this.up) { this.up = true; this.onup?.(); } }; if (ch.readyState === 'open') ch.onopen(); }
  gathered() { return Promise.race([wait(2500), new Promise(r => { if (this.pc.iceGatheringState === 'complete') r(); else this.pc.addEventListener('icegatheringstatechange', () => this.pc.iceGatheringState === 'complete' && r()); })]); }
  // One link carries one guest. The host opens the next one under the same code as soon as somebody has joined.
  async host(onCode, code) {
    const pc = this.pc, R = rooms(), c = code || newCode(); this.wire(pc.createDataChannel('ev')); this.wire(pc.createDataChannel('st', { ordered: false, maxRetransmits: 0 })); await pc.setLocalDescription(); await this.gathered(); if (this.dead) return; for (let i = 0; ; i++) try { await R.put(c, pc.localDescription.sdp); break; } catch (e) { if (e.why !== 'refused' || i > 2 || this.dead) throw e; await R.del(c); await wait(900); } this.code = c; if (this.dead) { R.del(c); return; } onCode(c);
    const t0 = performance.now(); let bad = 0; while (!this.dead) { await wait(performance.now() - t0 < 180e3 ? 2000 : 4000); if (this.dead) return; let d; try { d = await R.get(c); bad = 0; } catch (e) { if (++bad > 4) throw e; continue; } if (!d) throw fail('expired'); if (d.answer) { await pc.setRemoteDescription({ type: 'answer', sdp: d.answer }); break; } if (performance.now() - t0 > 19 * 60e3) throw fail('expired'); }
    this.code = null; R.del(c); await this.linked();
  }
  async join(c) { const pc = this.pc, R = rooms(), d = await R.get(c); if (!d?.offer) throw fail('noroom'); if (d.answer) throw fail('full'); pc.ondatachannel = e => this.wire(e.channel); await pc.setRemoteDescription({ type: 'offer', sdp: d.offer }); await pc.setLocalDescription(); await this.gathered(); if (this.dead) return; try { await R.answer(c, pc.localDescription.sdp); } catch (e) { throw e.why === 'refused' ? fail('full') : e; } await this.linked(); }
  async linked() { for (let i = 0; i < 250 && !this.up && !this.dead; i++) await wait(100); if (!this.up) throw fail('blocked'); }
  send(o) { if (this.ev?.readyState === 'open') this.ev.send(JSON.stringify(o)); }
  fast(o) { if (this.st?.readyState === 'open' && this.st.bufferedAmount < 65536) this.st.send(typeof o === 'string' ? o : JSON.stringify(o)); }
  down() { if (this.dead) return; const was = this.up; this.close(); this.ondown?.(was); }
  close() { if (this.dead) return; this.dead = true; this.up = false; removeEventListener('pagehide', this.bye); if (this.code) rooms().del(this.code); try { this.pc.close(); } catch { } }
}
