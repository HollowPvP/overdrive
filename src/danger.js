// Danger levels. Beat Abaddon and the next one opens; every level keeps the rules of the ones below it.
import { G, clamp } from './ctx.js';
export const RULES = ['Machines hit 12% harder', 'Repairs give half as much', 'Twice as many elite machines', 'Bosses have 20% more hull', 'Cain comes one step stronger every time', 'Machines move 12% faster', '20% more machines in every round', 'Upgrades come two at a time instead of three', 'Machines have 20% more hull', 'Cain fights beside every boss'];
export const open = () => { const r = G.game?.rec || {}; return clamp(Math.max(r.danger | 0, r.slain?.abaddon > 0 ? 1 : 0), 0, 10); };
export const chosen = () => clamp(G.settings.danger | 0, 0, open());
export const at = n => (G.game?.dl | 0) >= n;
export function beaten() { const g = G.game, r = g.rec, n = Math.min(10, (g.dl | 0) + 1); if (n <= open() && r.danger) return; const isNew = n > open() || !r.danger; r.danger = Math.max(r.danger | 0, n); g.keep(); if (isNew) setTimeout(() => G.state !== 'menu' && G.hud.toast('DANGER ' + n + ' UNLOCKED', RULES[n - 1].toUpperCase(), 'od'), 9000); }
// the picker on the Deploy screen
export function picker(el) {
  const m = open(), n = chosen(); el.innerHTML = m ? `<div class="dg"><span>Danger</span><button data-d="-1" ${n ? '' : 'disabled'} aria-label="Lower danger">&minus;</button><b>${n || 'Off'}</b><button data-d="1" ${n < m ? '' : 'disabled'} aria-label="Raise danger">+</button><em>${n < m || m > 9 ? '' : `Beat Abaddon at danger ${n} to open ${n + 1}`}</em></div>${n ? `<p>${RULES.slice(0, n).join('. ')}.</p>` : ''}` : '<p>Beat Abaddon on wave 25 to open the danger levels.</p>';
  el.querySelectorAll('button').forEach(b => b.onclick = () => { G.settings.danger = clamp(n + +b.dataset.d, 0, m); G.ui.save(); G.audio.play('ui', .6); picker(el); el.querySelector(`[data-d="${b.dataset.d}"]:not(:disabled)`)?.focus(); });
}
