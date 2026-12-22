// Card battles by the main trading-card rules: one on one, or teams with a bench. Pure logic, runs in the browser and in node.
export const TYPES = ['Colorless', 'Grass', 'Fire', 'Water', 'Lightning', 'Psychic', 'Fighting', 'Darkness', 'Metal', 'Fairy', 'Dragon'];
const MAX_TURNS = 60;

export function unpack(row, sets) {
  const [name, set, no, hp, types, weak, res, attacks, retreat = 0, ability = {}] = row;
  return { name, set: sets[set], no, hp, types, weak, res, retreat, ability, fighter: hp > 0,
    attacks: (attacks || []).map(([name, cost, dmg, fx]) => ({ name, cost, dmg, fx })) };
}

const newSide = card => ({ card, hp: card.hp, energy: 0, status: null, poison: false, burn: false, rest: false, smoke: false, guard: 0, stun: false });

function matchup(me, foe, dmg, fx, parts = []) {
  let tag = ''; const ab = foe.card.ability || {}, rage = me.card.ability?.rage;
  if (dmg > 0 && rage && me.hp <= rage[0]) { dmg += rage[1]; parts.push({ k: 'plus', n: rage[1], why: 'rage' }); }
  if (dmg > 0 && !fx.noWeak && !ab.noWeak) for (const [t, op, n] of foe.card.weak) if (me.card.types.includes(t)) { dmg = op === '×' ? dmg * n : dmg + n; tag = 'weak'; parts.push({ k: 'weak', op, n }); }
  if (dmg > 0 && !fx.noRes) for (const [t, , n] of foe.card.res) if (me.card.types.includes(t)) { dmg = Math.max(0, dmg - n); tag ||= 'resist'; parts.push({ k: 'resist', n }); }
  if (dmg > 0 && ab.less) { dmg = Math.max(0, dmg - ab.less); parts.push({ k: 'less', n: ab.less }); }
  return [dmg, tag];
}

/** damage before weakness, given how the coins fell; parts receives every number that went into it */
function rawDamage(a, me, foe, heads, flips, parts = []) {
  const f = a.fx, plus = (n, why) => { if (n) { d += n; parts.push({ k: 'plus', n, why }); } }; let d = a.dmg + (f.snipe || 0);
  if (f.perHead) { d = f.perHead * heads; parts.push({ k: 'times', each: f.perHead, heads }); } else if (d) parts.push({ k: 'base', n: d });
  if (f.plusHead) plus(f.plusHead * heads, 'coin');
  if (f.headsBonus && heads === flips) plus(f.headsBonus, 'coin');
  if (f.perHurt) { const s = f.perHurt[1] === 'self' ? me : foe; plus(f.perHurt[0] * Math.floor((s.card.hp - s.hp) / 10), 'hurt'); }
  if (f.perEnergy) plus(f.perEnergy[0] * ((f.perEnergy[1] !== 'foe' ? me.energy : 0) + (f.perEnergy[1] !== 'self' ? foe.energy : 0)), 'energy');
  if (f.tailsNothing && heads < flips) { d = 0; parts.length = 0; }
  return Math.max(0, d);
}

function expected(a, me, foe) {
  const n = a.fx.flips || 0, F = n < 0 ? 1 : n; let v = 0;
  if (!F) v = rawDamage(a, me, foe, 0, 0);
  else for (let h = 0, c = 1; h <= F; c = c * (F - h) / (h + 1), h++) v += rawDamage(a, me, foe, h, F) * c / 2 ** F;
  v = Math.min(matchup(me, foe, v, a.fx)[0], foe.hp + 5);
  for (const [k, when, who] of a.fx.status || []) v += ({ par: 18, stun: 18, slp: 12, cnf: 10, psn: 12, brn: 14 })[k] * (when ? .5 : 1) * (who === 'self' ? -1 : 1);
  v += Math.min(a.fx.heal || 0, me.card.hp - me.hp) * .7;
  if (a.fx.recoil) v -= a.fx.recoil[0] * (a.fx.recoil[1] ? .5 : 1) * (a.fx.recoil[0] >= me.hp ? 3 : .5);
  if (a.fx.guard) v += 10; if (a.fx.smoke) v += 8; if (a.fx.drain && foe.energy) v += 8;
  if (a.fx.rest) v *= .6; if (a.fx.cost) v *= .8;
  return v;
}

const usable = m => m.card.attacks.filter(a => a.cost.length <= m.energy);
const bestOf = (m, foe, list) => list.map(a => [expected(a, m, foe), a]).sort((x, y) => y[0] - x[0])[0];
const calm = m => { m.status = null; m.poison = m.burn = m.rest = m.smoke = m.stun = false; m.guard = m.nextGuard = 0; };

/** Plays a whole battle between two cards or two teams (arrays). Returns { winner: 0|1|-1, first, turns, events }.
 *  Rules: one energy per turn (always the right colour) for any card of the team, the starting side cannot attack on turn one,
 *  one retreat per turn paid with energy, special conditions end on the bench, bench hits ignore weakness, last side standing wins. */
export function fight(sides, rng = Math.random, first = rng() < .5 ? 0 : 1) {
  const team = sides.map(t => (Array.isArray(t) ? t : [t]).map(newSide)), at = [0, 0], ev = [], act = i => team[i][at[i]];
  const log = (type, side, x = {}) => ev.push({ type, side, ...x, hp: [act(0).hp, act(1).hp], energy: [act(0).energy, act(1).energy], at: [...at], all: team.map(t => t.map(m => m.hp)) });
  const hurt = (m, n) => { m.hp = Math.max(0, m.hp - n); }, bench = i => team[i].filter((m, k) => k !== at[i] && m.hp > 0), beaten = i => team[i].every(m => m.hp <= 0), over = () => beaten(0) || beaten(1);
  const worth = (m, foe) => { const now = bestOf(m, foe, usable(m)), max = bestOf(m, foe, m.card.attacks); return (now ? now[0] * 2 : 0) + (max ? max[0] : 0) + m.hp * .3 - (foe.card.types.some(t => m.card.weak.some(w => w[0] === t)) ? 40 : 0); };
  const swap = (i, m, why) => { calm(act(i)); at[i] = team[i].indexOf(m); log('swap', i, { why }); };
  const fallen = () => { for (const i of [0, 1]) for (const m of team[i]) if (m.hp <= 0 && !m.out) { m.out = true; if (team[i].length > 1) log('ko', i, { who: team[i].indexOf(m) }); } };
  const refill = () => { for (const i of [0, 1]) if (act(i).hp <= 0 && bench(i).length) swap(i, bench(i).sort((x, y) => worth(y, act(1 - i)) - worth(x, act(1 - i)))[0], 'ko'); };
  const limit = MAX_TURNS * Math.max(team[0].length, team[1].length);
  let turn = 0;
  log('start', first);
  for (; turn < limit && !over(); turn++) {
    const i = (first + turn) % 2, foe = act(1 - i); let me = act(i);
    // energy goes to the active card until its best attack is paid for, then to the strongest card on the bench
    const need = m => { const b = bestOf(m, foe, m.card.attacks); return b && b[0] > 0 ? b[1].cost.length - m.energy : 0; };
    const waiting = bench(i).filter(m => need(m) > 0).sort((x, y) => worth(y, foe) - worth(x, foe)), doomed = !usable(me).length && need(me) > 1 && me.hp <= 30;
    const gets = waiting.length && (need(me) <= 0 || doomed) ? waiting[0] : me;
    gets.energy++; log('energy', i, { who: team[i].indexOf(gets) });
    const cure = me.card.ability?.heal; if (cure && me.hp < me.card.hp) { me.hp = Math.min(me.card.hp, me.hp + cure); log('ability', i, { name: me.card.ability.name }); }
    if (me.status !== 'par' && me.status !== 'slp' && me.energy >= (me.card.retreat || 0) && bench(i).length) {
      const mine = bestOf(me, foe, usable(me)), kills = mine && mine[0] >= foe.hp, theirs = bestOf(foe, me, foe.card.attacks.filter(a => a.cost.length <= foe.energy + 1));
      const danger = !kills && theirs && theirs[0] >= me.hp, stuck = !mine || mine[0] <= 0 || me.rest || me.stun;
      const next = bench(i).filter(m => { const b = bestOf(m, foe, usable(m)); return b && b[0] > 0; }).sort((x, y) => worth(y, foe) - worth(x, foe))[0];
      if (next && (stuck && turn > 0 || danger && next.hp > me.hp)) { me.energy -= me.card.retreat || 0; swap(i, next, 'retreat'); me = next; }
    }
    act: {
      if (turn === 0) { log('wait', i, { why: 'first' }); break act; }
      if (me.status === 'par' || me.status === 'slp') { log('wait', i, { why: me.status }); break act; }
      if (me.stun) { log('wait', i, { why: 'stun' }); break act; }
      if (me.rest) { log('wait', i, { why: 'rest' }); break act; }
      const pick = bestOf(me, foe, usable(me));
      if (!pick || pick[0] <= 0) { log('wait', i, { why: me.card.attacks.some(a => a.cost.length > me.energy) ? 'charge' : 'none' }); break act; }
      if (me.smoke && rng() < .5) { log('miss', i, { why: 'smoke' }); break act; }
      if (me.status === 'cnf' && rng() < .5) { hurt(me, 30); log('miss', i, { why: 'cnf', self: 30 }); break act; }
      const a = pick[1], f = a.fx, coins = [];
      if (f.flips > 0) for (let k = 0; k < f.flips; k++) coins.push(rng() < .5);
      else if (f.flips < 0) { while (coins.length < 12 && rng() < .5) coins.push(true); coins.push(false); }
      const heads = coins.filter(Boolean).length, all = heads === coins.length;
      const on = w => !w || (w === 'heads' ? heads > 0 && all : !all);
      const parts = []; let [d, tag] = matchup(me, foe, rawDamage(a, me, foe, heads, f.flips < 0 ? heads : coins.length, parts), f, parts);
      if (foe.guard && d) { d = Math.max(0, d - foe.guard); parts.push({ k: 'guard', n: foe.guard }); if (!d) tag = 'guard'; }
      const ab = foe.card.ability || {}; if (d && ab.dodge && rng() < .5) { d = 0; tag = 'guard'; parts.push({ k: 'guard', n: 999 }); }
      if (ab.sturdy && foe.hp === foe.card.hp && d >= foe.hp) { d = foe.hp - ab.sturdy; tag = 'sturdy'; parts.push({ k: 'guard', n: 999 }); }
      const dead = f.tailsNothing && !all, before = foe.hp; hurt(foe, d); const fx = []; let recoil = 0;
      if (!dead) {
        if (foe.hp > 0 && foe.guard < 999) for (const [k, w, who] of f.status || []) if (who === 'foe' && on(w) && !ab.immune?.includes(k)) {
          if (k === 'psn') foe.poison = true; else if (k === 'brn') foe.burn = true; else if (k === 'stun') foe.stun = true; else { foe.status = k; }
          fx.push(k);
        }
        for (const [k, w, who] of f.status || []) if (who === 'self' && on(w)) {
          if (k === 'psn') me.poison = true; else if (k === 'brn') me.burn = true; else if (k !== 'stun') me.status = k; fx.push('self-' + k);
        }
        if (f.bench && bench(1 - i).length) { for (const m of bench(1 - i).sort((x, y) => x.hp - y.hp).slice(0, f.bench[1])) hurt(m, f.bench[0]); fx.push('bench'); }
        if (f.heal) { const h = Math.min(f.heal, me.card.hp - me.hp); me.hp += h; if (h) fx.push('heal'); }
        if (f.recoil && on(f.recoil[1])) { recoil = f.recoil[0]; fx.push('recoil'); }
        if (f.cost && on(f.cost[1])) me.energy = Math.max(0, me.energy - f.cost[0]);
        if (f.drain && on(f.drain[1]) && foe.energy) { foe.energy = Math.max(0, foe.energy - f.drain[0]); fx.push('drain'); }
        if (f.smoke) { foe.smoke = true; fx.push('smoke'); }
        if (f.rest) me.rest = 'new';
      }
      if (d && foe.card.ability?.thorns) { recoil += foe.card.ability.thorns; fx.push('thorns'); }
      if (d && ab.revenge && !me.card.ability?.immune?.includes(ab.revenge)) { const k = ab.revenge; if (k === 'psn') me.poison = true; else if (k === 'brn') me.burn = true; else me.status = k; fx.push('self-' + k); }
      hurt(me, recoil);
      const g = !dead && f.guard && on(f.guard[1]) ? f.guard[0] : 0; me.nextGuard = g; if (g) fx.push('guard');
      log('attack', i, { attack: a, parts, dmg: d, took: before - foe.hp, tag, coins, fx, recoil });
      if (!dead && f.pivot && me.hp > 0 && bench(i).some(m => usable(m).length)) swap(i, bench(i).sort((x, y) => worth(y, foe) - worth(x, foe))[0], 'pivot');
    }
    // things that last exactly one turn
    me.rest = me.rest === 'new'; me.smoke = false; me.stun = false; foe.guard = 0; me.guard = me.nextGuard || 0; me.nextGuard = 0;
    if (me.status === 'par') me.status = null;
    fallen(); if (over()) { turn++; break; }
    for (const k of [0, 1]) { // between turns
      const x = act(k); if (x.hp <= 0) continue;
      if (x.poison) { hurt(x, 10); log('tick', k, { why: 'psn', dmg: 10 }); }
      if (x.burn && x.hp > 0) { hurt(x, 20); if (rng() < .5) x.burn = false; log('tick', k, { why: 'brn', dmg: 20 }); }
      if (x.status === 'slp' && rng() < .5) { x.status = null; log('wake', k); }
      if (x.hp > 0 && x.card.ability?.regen && x.hp < x.card.hp) { x.hp = Math.min(x.card.hp, x.hp + x.card.ability.regen); log('ability', k, { name: x.card.ability.name }); }
    }
    fallen(); if (over()) { turn++; break; } refill();
  }
  const lost = [beaten(0), beaten(1)], timeout = !lost[0] && !lost[1]; let winner = lost[0] === lost[1] ? -1 : lost[0] ? 1 : 0;
  if (timeout) { const part = team.map(t => t.reduce((s, m) => s + m.hp, 0) / t.reduce((s, m) => s + m.card.hp, 0)), x = part[0] - part[1]; winner = Math.abs(x) < 1e-9 ? -1 : x > 0 ? 0 : 1; }
  log('end', winner, { timeout });
  return { winner, first, turns: turn, events: ev, timeout };
}

export function seeded(n) { return () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/** Many battles with alternating starts: who is really stronger. */
export function forecast(cards, n = 1000) {
  const rng = seeded(7), w = [0, 0], hit = [0, 0], swings = [0, 0], by = [{}, {}]; let draws = 0, starter = 0;
  for (let k = 0; k < n; k++) {
    const r = fight(cards, rng, k % 2); if (r.winner < 0) draws++; else { w[r.winner]++; if (r.winner === r.first) starter++; }
    for (const e of r.events) if (e.type === 'attack') { hit[e.side] += e.dmg; swings[e.side]++; by[e.side][e.at[e.side]] = (by[e.side][e.at[e.side]] || 0) + e.took; }
  }
  const favourite = Math.abs(w[0] - w[1]) < n * .06 ? -1 : w[0] > w[1] ? 0 : 1; // under 53 to 47 counts as even
  return { wins: w, draws, n, favourite, by, starter: starter / Math.max(1, w[0] + w[1]), avg: [0, 1].map(i => swings[i] ? hit[i] / swings[i] : 0) };
}

/** A battle that ends the way most battles end, preferring a middling length. */
export function typical(cards, fc) {
  const rs = []; for (let k = 0; k < 60; k++) { const seed = Math.random() * 1e9 | 0, r = fight(cards, seeded(seed)); if (r.winner === fc.favourite || fc.favourite < 0) rs.push(r); }
  if (!rs.length) return fight(cards);
  rs.sort((a, b) => a.events.length - b.events.length); return rs[rs.length >> 1];
}

/** Reasons in plain kid English, strongest first. w = index of the winner being explained. */
export function reasons(cards, fc, w) {
  const l = 1 - w, W = cards[w], L = cards[l], out = [];
  const has = (a, list) => list.find(([t]) => a.types.includes(t));
  const best = c => c.attacks.reduce((m, a) => Math.max(m, a.dmg || a.fx.snipe || a.fx.perHead || 0), 0);
  const cheap = c => Math.min(9, ...c.attacks.filter(a => a.dmg || a.fx.perHead || a.fx.snipe || a.fx.perEnergy || a.fx.perHurt).map(a => a.cost.length));
  let x;
  if ((x = has(W, L.weak)) && fc.avg[w] > 0) out.push({ icon: 'weak', type: x[0], text: `${L.name} is weak to ${TYPES[x[0]]}, so ${W.name} hits ${x[1] === '×' ? 'twice as hard' : x[2] + ' harder'}.` });
  if ((x = has(L, W.res)) && fc.avg[l] > 0) out.push({ icon: 'resist', type: x[0], text: `${W.name} resists ${TYPES[x[0]]}, so every hit on it loses ${x[2]} damage.` });
  if (!fc.avg[l] && fc.avg[w]) out.push({ icon: 'none', text: `${L.name} has no attack that can hurt ${W.name} here.` });
  if (W.hp >= L.hp * 1.2) out.push({ icon: 'hp', text: `${W.name} can take more hits: ${W.hp} HP against ${L.hp} HP.` });
  if (best(W) >= best(L) * 1.2 && best(W)) out.push({ icon: 'power', text: `${W.name} has the bigger attack: ${best(W)} damage against ${best(L)}.` });
  if (cheap(W) < cheap(L) && cheap(L) < 9) out.push({ icon: 'fast', text: `${W.name} is quicker: it can hit with ${cheap(W)} energy, ${L.name} needs ${cheap(L)}.` });
  if (!out.length) out.push({ icon: 'close', text: `The cards are very close. Going first and lucky coins decide it.` });
  return out.slice(0, 3);
}

/** Reasons for a team battle. */
export function teamReasons(teams, fc, w, label) {
  const l = 1 - w, out = [], sum = t => t.reduce((a, c) => a + c.hp, 0), key = Object.entries(fc.by[w]).sort((a, b) => b[1] - a[1])[0];
  if (key) { const c = teams[w][key[0]]; out.push({ type: c.types[0], text: `${c.name} is the star: it deals about ${Math.round(key[1] / fc.n / 10) * 10} damage in every battle.` }); }
  const edge = i => teams[i].filter(c => teams[1 - i].some(f => f.weak.some(([t]) => c.types.includes(t)))).length;
  if (edge(w) > edge(l)) { const c = teams[w].find(c => teams[l].some(f => f.weak.some(([t]) => c.types.includes(t)))); out.push({ type: c.types[0], text: `${label[w]} hits more weak spots, for example with ${c.name}.` }); }
  if (sum(teams[w]) > sum(teams[l]) * 1.1) out.push({ text: `${label[w]} can take more hits: ${sum(teams[w])} HP in total against ${sum(teams[l])} HP.` });
  if (teams[w].length > teams[l].length) out.push({ text: `${label[w]} has more cards.` });
  return out.slice(0, 3);
}
