// Who is fighting whom, and what they say about it. The pilots belong to the Line, the last defenders; the machines are
// Abaddon's Legion. CAIN used to fly for the Line. Voices use the browser's own speech, pitched down, over a synthetic growl.
import { G, pick, clamp } from './ctx.js';
const $ = i => document.getElementById(i);
export const SIDES = { command: ['LINE COMMAND', 'THE LINE'], cain: ['CAIN', 'THE LEGION'], abaddon: ['ABADDON', 'THE LEGION'] };
const VOICE = { command: [.9, 1.08, .55], cain: [.1, .86, 1], abaddon: [0, .62, 1] };
// one line of orders as each stage begins
const STAGE = {
  1: 'Line Command to pilot. Abaddon\'s Legion broke through at dawn. You are what is left of the Line. Hold.',
  6: 'You put one of their bosses down. The Legion has noticed you. Expect them in numbers.',
  11: 'We have found out who Cain was. He was one of ours. He opened the gates for Abaddon.',
  16: 'Every machine you break is one less at our walls. People are coming out to watch you fight.',
  21: 'Abaddon is moving. Nothing stands between him and the last city but you.',
  26: 'Abaddon is down, but the Legion is still coming. No more orders, pilot. Take as many as you can.',
};
const FRAME = { vanguard: 'A Vanguard. I used to command one. I was better.', ronin: 'A Ronin. Good. I would hate to end this from a distance.', longbow: 'A Longbow. You will wish you were further away.', lynx: 'A Lynx. Run. I enjoy it when they run.', bastion: 'A Bastion. So much armor, for someone so afraid.' };
const CAIN = {
  come: [null, 'You again. The Line sends the same pilot, because there are no others.', 'I brought more guns this time. Abaddon is generous to those who kneel.', 'I knelt, and I was rebuilt. You stood, and look what it cost you.', 'No more running. One of us walks to Abaddon. One of us stays here.'],
  half: ['You have been practicing.', 'That armor was new.', 'Stop. Fighting. Back.', 'Why will you not break?', 'I remember this feeling. I remember losing.'],
  go: ['Enough. Now I know how you fight.', 'Keep my scrap. I will be back for yours.', 'You are only delaying him.', 'Next time I will not leave.', 'Tell the Line. I remember. My name. Was.'],
  win: ['The Line is broken.', 'Another empty machine.', 'Abaddon will not even learn your name.'],
  back: ['Did you think one death would hold me?', 'He rebuilt me again. He will never stop.', 'There is no end to me, pilot.'], gone: ['Again, then.', 'He will only build another.', 'See you soon.'],
};
const LORD = ['I am Abaddon. I have ended a thousand lines like yours.', 'You broke my machines. Now break me.'];
export class Story {
  constructor() { this.q = []; this.t = 0; this.said = new Set(); if (window.speechSynthesis) { const f = () => this.vs = speechSynthesis.getVoices().filter(v => v.localService && /^en/i.test(v.lang)); f(); speechSynthesis.addEventListener?.('voiceschanged', f); } }
  reset() { this.q = []; this.t = 0; this.said.clear(); this.hush(); }
  hush() { this.cur = null; $('radio').hidden = true; window.speechSynthesis?.cancel(); G.audio.loop('growl', false); }
  // now: cut off whoever is talking
  say(who, text, now) { if (!text || G.state === 'menu') return; if (now) { this.q = []; if (this.cur) this.hush(); this.t = 0; } if (this.q.length < 3) this.q.push([who, text]); }
  once(k, who, text, now) { if (this.said.has(k)) return; this.said.add(k); this.say(who, text, now); }
  start([who, text]) {
    const el = $('radio'), [n, side] = SIDES[who], [p, r, v] = VOICE[who]; this.cur = who; this.age = 0; this.text = text; this.t = this.len = 1.5 + text.length * (who === 'command' ? .062 : .078); el.className = who; el.children[0].textContent = n; el.children[1].textContent = side; el.children[2].textContent = ''; el.hidden = false; this.n = 0; G.audio.play('radio', .5, who === 'command' ? 1.3 : .7);
    const s = G.settings; if (s.voices === false) return; const vol = clamp((s.master ?? .8) * (s.sfx ?? .9), 0, 1); if (who !== 'command') G.audio.loop('growl', true, .16 * v, who === 'cain' ? 1 : .62);
    if (!window.speechSynthesis || G.bot || !vol) return; const u = new SpeechSynthesisUtterance(text), L = this.vs || [], want = who === 'command' ? /zira|aria|jenny|hazel|susan|samantha|female/i : /david|mark|george|guy|daniel|alex|male/i; u.voice = L.find(x => want.test(x.name)) || L[0] || null; u.lang = 'en-US'; u.pitch = p; u.rate = r; u.volume = vol * (who === 'command' ? .75 : 1); if (L.length) { u.onend = () => { if (this.cur === who && this.text === text) this.t = Math.min(this.t, .7); }; speechSynthesis.speak(u); }
  }
  update(dt) { // real time: a slowed-down fight does not slow the talking
    if (this.cur) { this.age += dt; const n = Math.min(this.text.length, this.age / (this.len - 1.4) * this.text.length | 0); if (n !== this.n) { this.n = n; $('radio').children[2].textContent = this.text.slice(0, n); } if ((this.t -= dt) <= .7) G.audio.loop('growl', false); if (this.t <= 0) this.hush(); else return; }
    if (this.q.length && !G.cine.on) this.start(this.q.shift());
  }
  stage(n) { if (STAGE[n]) setTimeout(() => G.state === 'play' && G.game.wave === n && this.once('s' + n, 'command', STAGE[n]), 2600); }
  cain(e, k) { const i = Math.min(5, e.n0) - 1; let t = CAIN[k][i]; if (e.n0 > 5) t = k === 'come' ? pick(CAIN.back) : k === 'go' ? pick(CAIN.gone) : null; if (k === 'come' && !i) t = 'I am Cain. I speak for Abaddon. ' + (FRAME[G.me.mech.frame] || ''); this.say('cain', t, true); }
  lord() { this.say('abaddon', LORD[0]); this.say('abaddon', LORD[1]); }
  lost() { if (G.game.wave > 3) { this.q = []; if (this.cur) this.hush(); this.start(['cain', pick(CAIN.win)]); this.q = []; } }
}
