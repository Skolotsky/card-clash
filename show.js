// Everything a card's numbers look like: little signs, damage sums and the picture log. Few words on purpose.
import { pip } from './effects.js';
const svg = (d, c = '') => `<svg class="sign ${c}" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${d}"/></svg>`;
export const SIGN = {
  hp: svg('M12 21C5 16 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 8-10 13z'),
  weak: svg('M12 1l3 6 7-1-4 6 4 6-7-1-3 6-3-6-7 1 4-6-4-6 7 1zm0 7a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'),
  res: svg('M12 2l9 3v7c0 5-4 8-9 10-5-2-9-5-9-10V5z'),
  back: svg('M10 4L2 12l8 8v-5h12V9H10z'),
  hit: svg('M20 2l2 2-10 11 2 2-2 2-3-3-4 5-3-3 5-4-3-3 2-2 2 2z'),
};
export const MARK = { par: '⚡', slp: '💤', cnf: '💫', psn: '☠️', brn: '🔥', stun: '✋', rest: '😮‍💨', charge: '⏳', first: '🚫', none: '🤷', smoke: '💨', guard: '🛡️', heal: '💚', drain: '🔋', thorns: '🌵' };
export const coin = h => `<i class="coin ${h ? '' : 't'}" title="${h ? 'Heads' : 'Tails'}">${h ? '★' : '✕'}</i>`;

/** damage exactly as printed: 30, 30+ or 20× */
export function printed(a) {
  const f = a.fx, more = f.plusHead || f.headsBonus || f.perEnergy || f.perHurt?.[0] > 0;
  if (f.perHead) return f.perHead + '×'; if (!a.dmg && f.perHurt) return Math.abs(f.perHurt[0]) + '×'; if (!a.dmg && f.perEnergy) return f.perEnergy[0] + '×';
  const n = a.dmg || f.snipe; return n ? n + (more ? '+' : f.perHurt ? '−' : '') : '';
}
export const facts = (c, foe) => `<div class="facts">${c.weak.map(([t, op, n]) => `<span class="fact ${foe?.types.includes(t) ? 'lit' : ''}" data-f="weak" title="Weakness">${SIGN.weak}${pip(t)}<b>${op}${n}</b></span>`).join('')}${c.res.map(([t, , n]) => `<span class="fact ${foe?.types.includes(t) ? 'lit' : ''}" data-f="resist" title="Resistance">${SIGN.res}${pip(t)}<b>−${n}</b></span>`).join('')}<span class="fact" data-f="back" title="Retreat cost">${SIGN.back}<b>${c.retreat}</b></span></div>`;

/** the damage as a sum: 30 ×2 −20 = 40 */
export function sum(e, foeTypes) {
  const out = e.parts.map(p => {
    if (p.k === 'base') return `<b>${p.n}</b>`;
    if (p.k === 'times') return `<b>${p.each}</b><span>× ${p.heads}${coin(true)}</span>`;
    if (p.k === 'plus') return `<span class="up">${p.n < 0 ? '−' : '+'} ${Math.abs(p.n)}${{ coin: coin(true), hurt: SIGN.hp, energy: pip(foeTypes), rage: '💢' }[p.why] || ''}</span>`;
    if (p.k === 'weak') return `<span class="up">${SIGN.weak}${p.op}${p.n}</span>`;
    if (p.k === 'resist') return `<span class="down">${SIGN.res}−${p.n}</span>`;
    return `<span class="down">🛡️${p.n >= 999 ? '' : '−' + p.n}</span>`;
  });
  return `<div class="sum">${out.map((x, k) => `<i style="animation-delay:${k * .38}s">${x}</i>`).join('')}${out.length > 1 || e.tag ? `<i style="animation-delay:${out.length * .38}s"><b class="total">= ${e.dmg}</b></i>` : ''}</div>`;
}

/** picture log: one line per thing that happened */
export function logHTML(events, army, thumb, esc) {
  const face = (i, k, hp, was) => { const m = army[i][k]; return `<div class="face"><img src="${thumb(m)}" alt="${esc(m.card.name)}">${hp == null ? '' : `<u><s style="width:${hp / m.card.hp * 100}%"></s></u><b>${was != null && was !== hp ? `<del>${was}</del> ` : ''}${hp}</b>`}</div>`; };
  let prev = events[0].all, turn = 0, html = '', got = ''; const line = (i, body, cls = '') => { html += `<li class="side${i} ${cls}">${got ? `<em>${turn}</em>` : ''}${body}</li>`; got = ''; };
  for (const e of events) {
    const i = e.side, o = 1 - i;
    if (e.type === 'energy') { turn++; got = ' '; const plus = `+${pip(army[i][e.who].card.types[0])}`; if (e.who === e.at[i]) got = plus; else line(i, `${face(i, e.who)}<div class="what">${plus}</div>`, 'slim'); }
    else if (e.type === 'attack') line(i, `${face(i, e.at[i], e.all[i][e.at[i]], prev[i][e.at[i]])}<div class="what"><small>${esc(e.attack.name)}${got}</small>${e.coins.length ? `<div>${e.coins.map(coin).join('')}</div>` : ''}${e.parts.length ? sum(e, army[i][e.at[i]].card.types[0]) : ''}${e.fx.filter(f => MARK[f.replace('self-', '')]).map(f => MARK[f.replace('self-', '')]).join(' ')}</div>${face(o, e.at[o], e.all[o][e.at[o]], prev[o][e.at[o]])}`);
    else if (e.type === 'wait' && e.why !== 'none') line(i, `${face(i, e.at[i])}<div class="what">${got} ${MARK[e.why]}</div>`, 'slim');
    else if (e.type === 'miss') line(i, `${face(i, e.at[i], e.all[i][e.at[i]], prev[i][e.at[i]])}<div class="what">${MARK[e.why]} ✕</div>`);
    else if (e.type === 'tick') line(i, `${face(i, e.at[i], e.all[i][e.at[i]], prev[i][e.at[i]])}<div class="what">${MARK[e.why]} <b>−${e.dmg}</b></div>`);
    else if (e.type === 'ability') line(i, `${face(i, e.at[i], e.all[i][e.at[i]], prev[i][e.at[i]])}<div class="what">💚</div>`);
    else if (e.type === 'ko') line(i, `${face(i, e.who, 0)}<div class="what big">💥</div>`, 'gone');
    else if (e.type === 'swap') line(i, `${face(i, e.at[i], e.all[i][e.at[i]])}<div class="what">⬅️ 👋</div>`, 'slim');
    prev = e.all;
  }
  return html;
}
