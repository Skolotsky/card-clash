import { fight, forecast, typical, reasons, teamReasons, unpack } from './battle.js';
import { t as T, lang, setLang } from './text.js';
import * as fx from './effects.js';
import { pip, LOOK, sfx } from './effects.js';
import { burst } from './burst.js';
import { SIGN, MARK, coin, printed, facts, sum, logHTML } from './show.js';

const $ = s => document.querySelector(s), stage = $('#stage'), halves = [$('#h0'), $('#h1')], call = $('#call'), go = $('#go');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const slots = [{}, {}]; let db = null, vision = null, fc = null, session = 0, quick = false, last = null;
const MAX = 6; let mode = 'duel', teams = [[], []], army = [[], []];
const SURE = .7, MAYBE = .45;
fx.attach($('#fx')); setLang(lang, false); document.fonts?.load('40px Bowlby'); // drawn cards use it in every language

/* ---------- loading ---------- */
const ready = (async () => {
  vision = await import('./vision.js');
  db = await vision.load(); return true;
})();
ready.catch(e => { console.error(e); say(T.notLoaded); });
const say = html => { call.innerHTML = html; };

/* ---------- choosing cards ---------- */
const live = isSecureContext && !!navigator.mediaDevices?.getUserMedia; let noCamera = !live;
const shootButton = (text, cls = '') => noCamera ? `<label class="btn ${cls}">${text}<input type="file" accept="image/*" capture="environment"></label>` : `<button class="btn ${cls}" data-cam>${text}</button>`;
const galleryButton = () => `<label class="btn quiet">${T.gallery}<input type="file" accept="image/*"></label>`;

function render(i) {
  if (mode === 'team' && stage.dataset.mode === 'setup') return renderTeam(i);
  const s = slots[i], h = halves[i], c = s.card, t = c?.types[0];
  if (c) { h.style.setProperty('--bg', shade(i)); h.style.setProperty('--fg', LOOK[t][1]); } else { h.style.removeProperty('--bg'); h.style.removeProperty('--fg'); }
  const pic = s.picture ? '' : `<b>${i + 1}</b>`;
  let info;
  if (s.busy) info = `<p class="name">${T.looking}</p><p>${db ? T.reading : T.loading}</p>`;
  else if (c) info = `<h2 class="name ${c.name.length > 11 ? 'long' : ''}">${esc(c.name)}</h2>
    <div class="set"><p class="big">${SIGN.hp}${c.hp}${c.types.map(pip).join('')}</p></div><div class="live hp"><div><i></i></div><p><b></b><span class="charge"></span></p></div>
    <ul class="moves">${c.attacks.map(a => `<li><i class="cost">${a.cost.map(pip).join('')}</i><span>${esc(a.name)}</span><b>${printed(a)}</b></li>`).join('')}</ul>${facts(c, slots[1 - i].card)}
    <div class="links set">${shootButton(T.newPhoto, 'quiet')}<button class="btn quiet" data-pick>${T.wrongCard}</button></div>
    <div class="live states"></div><div class="live squad"></div>`;
  else info = `<p class="name ${s.note ? 'long' : ''}">${s.title || T.card[i]}</p><p>${s.note || T.whole}</p>${shootButton(s.note ? T.again : T.takePhoto)}<div class="links">${galleryButton()}<button class="btn quiet" data-pick>${T.byName}</button></div>`;
  h.innerHTML = `${c ? emblem(t) : ''}<div class="row"><div class="card ${s.picture ? '' : 'empty'} ${s.busy ? 'busy' : ''}"><div class="body">${pic}</div>${s.sprite && !s.busy ? `<img class="sprite" style="--r:${s.sprite.ratio}" src="${s.sprite.src}" alt="">` : ''}</div><div class="info">${info}</div></div>`;
  if (s.picture) h.querySelector('.body').append(s.picture);
  h.querySelectorAll('input[type=file]').forEach(f => f.onchange = () => f.files[0] && photo(i, f.files[0]));
  h.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => openCamera(i));
  h.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => openPick(i));
  const both = slots[0].card && slots[1].card && !slots[0].busy && !slots[1].busy; go.hidden = !both || stage.dataset.mode !== 'setup'; if (both) say(''); overButton(); fitName(h);
}
function fitName(h) { // a long name gets smaller letters instead of breaking in the middle of a word
  const n = h.querySelector('h2.name'); if (!n) return; n.style.fontSize = n.style.overflowWrap = ''; const q = document.createRange(); q.selectNodeContents(n);
  const cs = getComputedStyle(n), room = n.clientWidth - parseFloat(cs.paddingRight) - parseFloat(cs.paddingLeft); n.style.overflowWrap = 'normal'; let px = parseFloat(cs.fontSize); while (px > 12 && q.getBoundingClientRect().width > room + .5) n.style.fontSize = --px + 'px';
}
addEventListener('resize', () => halves.forEach(fitName)); document.fonts?.ready.then(() => halves.forEach(fitName));
const emblem = t => `<svg class="emblem" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="${LOOK[t][2]}"/></svg>`;
const turnOf = i => halves.forEach((h, k) => h.classList.toggle('turn', k === i));
const thumb = m => m.thumb ||= m.sprite?.src || (() => { const k = document.createElement('canvas'); k.width = 150; k.height = 210; k.getContext('2d').drawImage(m.picture, 0, 0, 150, 210); return k.toDataURL('image/jpeg', .85); })();
function renderTeam(i) {
  const s = slots[i], h = halves[i], own = teams[i], full = own.length >= MAX; h.style.removeProperty('--bg'); h.style.removeProperty('--fg');
  const cells = Array.from({ length: MAX }, (_, k) => own[k] ? `<button class="cell" data-k="${k}" aria-label="${T.change(esc(own[k].card.name))}"><img src="${thumb(own[k])}" alt="${esc(own[k].card.name)}"></button>` : `<div class="cell empty ${s.busy && k === own.length ? 'busy' : ''}"></div>`).join('');
  h.innerHTML = `<div class="row"><div class="grid">${cells}</div><div class="info"><p class="name ${s.note ? 'long' : ''}">${s.busy ? T.looking : s.title || T.team[i]}</p>
    <p class="${s.note || s.busy ? '' : 'tip'}">${s.busy ? (db ? T.reading : T.loading) : s.note || (full ? T.full : own.length ? T.count(own.length, MAX) : T.upTo(MAX))}</p>
    ${full || s.busy ? '' : shootButton(T.addCard) + `<div class="links">${galleryButton()}<button class="btn quiet" data-pick>${T.byName}</button></div>`}</div></div>`;
  h.querySelectorAll('input[type=file]').forEach(f => f.onchange = () => f.files[0] && photo(i, f.files[0]));
  h.querySelectorAll('[data-cam]').forEach(b => b.onclick = () => openCamera(i)); h.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => openPick(i)); h.querySelectorAll('[data-k]').forEach(b => b.onclick = () => openPick(i, false, +b.dataset.k));
  go.hidden = stage.dataset.mode !== 'setup' || !teams[0].length || !teams[1].length || slots.some(s => s.busy); overButton();
}
/* start over: one press empties both sides, a second press brings the cards back */
let undo = null; const chosen = () => slots.some(s => s.card || s.busy || s.note) || teams.some(t => t.length);
function overButton() {
  const b = $('#over'); if (chosen()) undo = null; b.hidden = !chosen() && !undo; $('#lang').hidden = chosen(); document.querySelectorAll('#lang button').forEach(x => x.setAttribute('aria-pressed', x.dataset.l === lang));
  b.innerHTML = undo ? '<svg viewBox="0 0 24 24"><path d="M9 5L4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/></svg>' + T.bringBack : '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5"/></svg>' + T.startOver;
}
$('#over').onclick = () => {
  if (undo) { const u = undo; undo = null; if (u.mode !== mode) setMode(u.mode); teams = u.teams; u.slots.forEach((s, i) => slots[i] = s); return renderBoth(); }
  const old = { mode, teams, slots: slots.map(s => s.card && !s.busy ? s : {}) }; reset(); if (old.slots.some(s => s.card) || old.teams.some(t => t.length)) undo = old; renderBoth();
};
function setMode(m) {
  if (m === mode) return;
  if (m === 'team') teams = slots.map(s => s.card ? [s] : []); mode = m; slots.forEach((s, i) => { slots[i] = m === 'duel' && teams[i][0] ? teams[i][0] : {}; });
  document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m)); say(''); renderBoth();
}
document.querySelectorAll('#lang button').forEach(b => b.onclick = () => { setLang(b.dataset.l); renderBoth(); });
document.querySelectorAll('#modes button').forEach(b => b.onclick = () => setMode(b.dataset.m));
function shade(i) { // same energy on both sides: make the second half a bit darker so the seam stays visible
  const t = slots[i].card.types[0], same = i && slots[0].card?.types[0] === t; return same ? `color-mix(in srgb, ${LOOK[t][0]} 84%, ${t === 7 ? '#fff' : '#000'})` : LOOK[t][0];
}
const renderBoth = () => { render(0); render(1); };

async function photo(i, file) {
  fx.wake(); const s = slots[i] = { busy: true, token: {} }; const token = s.token;
  render(i);
  try {
    const src = await (await import('./vision.js')).open(file); await ready; if (slots[i].token !== token) return;
    render(i); await new Promise(r => setTimeout(r, 40));
    const r = await vision.recognise(src); if (slots[i].token !== token) return;
    await stick(r); if (slots[i].token !== token) return; accept(i, r);
  } catch (e) { console.error(e); Object.assign(s, { busy: false, title: T.badPhoto[0], note: T.badPhoto[1] }); }
  renderBoth();
}
const stick = async r => { const row = db.cards[r.matches[0].i]; if (r.score >= MAYBE && row.length > 4) r.sprite = await vision.cutout?.(r, r.score >= SURE ? r.matches[0].i : -1).catch(e => (console.warn(e), null)); };
function accept(i, r) {
    const s = slots[i]; s.busy = false; s.matches = r.matches;
    const row = db.cards[r.matches[0].i];
    if (r.score < MAYBE) { [s.title, s.note] = T.noCard; }
    else if (row[0] === 'BACK') { [s.title, s.note] = T.back; }
    else if (row.length < 5) { s.title = row[0]; s.note = T.helper; }
    else { s.picture = r.picture; s.sprite = r.sprite; s.card = unpack(row, db.sets); sfx.found(); 
      const unsure = r.score < SURE; if (mode === 'team') { teams[i].push({ card: s.card, picture: s.picture, sprite: s.sprite, matches: s.matches }); slots[i] = {}; render(i); if (unsure) openPick(i, true, teams[i].length - 1); } else if (unsure) { render(i); openPick(i, true); } }
}

/* ---------- live camera with a card frame ---------- */
const cam = $('#cam'), video = cam.querySelector('video'), hint = $('#hint'); let stream = null, camRun = 0, frames = null;
async function openCamera(i) {
  fx.wake(); const run = ++camRun; hint.textContent = T.hint[0]; cam.classList.remove('good', 'shot'); cam.showModal();
  try {
    const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (run !== camRun) return got.getTracks().forEach(t => t.stop()); stream = got; video.srcObject = got; await video.play();
  } catch (e) { // no permission or no camera: use the phone's own camera app
    console.warn(e); if (run !== camRun) return; closeCamera(); noCamera = true; slots[i] = { title: T.noCamera[0], note: T.noCamera[1] }; return renderBoth();
  }
  frames = burst(video, grab); stream.getVideoTracks()[0]?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
  let busy = false, note = 0; const tell = (text, ms = 0) => { hint.textContent = text; note = performance.now() + ms; };
  const shoot = async when => { // only the button takes the photo: the sharpest moment just before the press
    if (busy || run !== camRun) return; busy = true; frames.hold(); video.pause(); cam.classList.add('shot'); sfx.shutter(); tell(db ? T.looking : T.camLoading);
    const back = text => { if (run !== camRun) return; busy = false; cam.classList.remove('shot', 'good'); frames.resume(); video.play().catch(() => {}); tell(text, 2600); };
    try {
      await ready; await new Promise(q => setTimeout(q, 30)); if (run !== camRun) return;
      let shots = frames.before(when).slice(0, 3).map(s => s.c); if (!shots.length) { const c = document.createElement('canvas'); grab(c); shots = [c]; }
      let r = null; for (const c of shots) { const q = await vision.recognise(c); if (run !== camRun) return; if (!r || q.score > r.score) r = q; if (r.score >= SURE) break; }
      if (r.score < MAYBE) return back(T.camNoCard);
      hint.textContent = T.gotIt; await stick(r); if (run !== camRun) return; closeCamera(); slots[i] = {}; accept(i, r); renderBoth();
    } catch (e) { console.error(e); back(T.camBad); }
  };
  let pressed = false; const snap = $('#snap');
  snap.onpointerdown = e => { if (e.button) return; pressed = true; shoot(Math.min(e.timeStamp || 1e15, performance.now())); };
  snap.onclick = () => { if (!pressed) shoot(performance.now()); pressed = false; }; // keyboard and screen readers
  if (!db) { tell(T.camLoading); try { await ready; } catch { return closeCamera(); } if (run !== camRun) return; if (!busy) tell(T.hint[0]); }
  while (run === camRun) { // only guides the child, never takes the photo
    const t0 = performance.now();
    if (!busy) try {
      const c = document.createElement('canvas'); grab(c, 512); const f = await vision.locate(c); if (run !== camRun) return;
      const fit = f.sure < .6 ? 0 : f.out ? 1 : f.size < .5 ? 2 : 3; // nothing, too close, too far, just right
      if (!busy) { cam.classList.toggle('good', fit === 3); if (performance.now() > note) hint.textContent = T.hint[fit]; }
    } catch (e) { console.error(e); }
    await new Promise(q => setTimeout(q, Math.max(200, (performance.now() - t0) * 2))); // leave a slow phone time to keep the frames coming
  }
}
function closeCamera() { camRun++; frames?.stop(); frames = null; stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; if (cam.open) cam.close(); }
function grab(c, max = 1600) { // the square around the frame, in real camera pixels
  const f = $('#frame').getBoundingClientRect(), v = video.getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight), z = f.height * 1.3 / k;
  const x = (f.x + f.width / 2 - v.x - v.width / 2) / k + video.videoWidth / 2, y = (f.y + f.height / 2 - v.y - v.height / 2) / k + video.videoHeight / 2;
  c.width = c.height = Math.min(max, Math.round(z)); const g = c.getContext('2d'), m = c.width / z; g.fillRect(0, 0, c.width, c.width); g.setTransform(m, 0, 0, m, (z / 2 - x) * m, (z / 2 - y) * m); g.drawImage(video, 0, 0); return c;
}
$('#camClose').onclick = closeCamera; cam.addEventListener('close', () => stream && closeCamera());
document.addEventListener('visibilitychange', () => document.hidden && stream && closeCamera());

/* a card chosen by name has no photo: draw a plain card with its energy emblem */
function plain(c) {
  const k = document.createElement('canvas'); k.width = 480; k.height = 672; const g = k.getContext('2d'), [bg, ink, d] = LOOK[c.types[0]];
  g.fillStyle = '#f3efe4'; g.fillRect(0, 0, 480, 672); g.fillStyle = bg; g.fillRect(24, 24, 432, 624); g.fillStyle = ink;
  g.save(); g.translate(90, 150); g.scale(12.5, 12.5); g.fill(new Path2D(d), 'evenodd'); g.restore();
  g.textAlign = 'center'; let px = 60; do g.font = `${px}px Bowlby`; while (g.measureText(c.name).width > 400 && --px > 14);
  g.fillText(c.name, 240, 560); g.font = '34px Bowlby'; g.fillText(T.hp(c.hp), 240, 612); return k;
}

/* ---------- picking by hand ---------- */
const dlg = $('#pick'), find = $('#find'), list = $('#list'); let pickFor = 0, pickAt = -1;
const picked = () => mode === 'team' ? teams[pickFor][pickAt] || {} : slots[pickFor];
async function openPick(i, unsure, k = -1) { fx.wake(); pickFor = i; pickAt = k; $('#drop').hidden = k < 0; find.value = ''; $('#pickTitle').textContent = unsure ? T.unsure : T.which; if (!dlg.open) dlg.showModal(); if (!db) list.innerHTML = `<li>${T.camLoading}</li>`; await ready; fill(); }
function fill() {
  const q = find.value.trim().toLowerCase(); let ids; const same = [];
  if (q) { ids = []; const late = []; db.cards.forEach((c, i) => { if (c.length > 4) { const n = c[0].toLowerCase(); if (n === q) same.push(i); else if (n.startsWith(q)) ids.push(i); else if (n.includes(q)) late.push(i); } }); ids = same.reverse().concat(ids.reverse()).concat(late.reverse()).slice(0, 80); }
  else ids = (picked().matches || []).map(m => m.i).filter(i => db.cards[i].length > 4).slice(0, 12);
  list.innerHTML = ids.map(i => { const c = db.cards[i]; return `<li><button data-i="${i}">${pip(c[4][0])}<span>${esc(c[0])}, ${T.hp(c[3])}<small>${esc(c[7].map(a => a[0]).join(', ') || T.noAttacks)}. ${esc(db.sets[c[1]])} ${esc(c[2])}</small></span></button></li>`; }).join('')
    || `<li>${q ? T.notFound : T.typeTop}</li>`;
}
find.oninput = () => db && fill();
list.onclick = e => { const b = e.target.closest('button'); if (!b) return; let s = picked();
  if (mode === 'team' && pickAt < 0) { if (teams[pickFor].length >= MAX) return dlg.close(); teams[pickFor].push(s); slots[pickFor] = {}; }
  s.card = unpack(db.cards[+b.dataset.i], db.sets); s.picture = s.matches && s.picture || plain(s.card); s.busy = false; delete s.thumb; dlg.close(); sfx.found(); renderBoth(); };

$('#drop').onclick = () => { teams[pickFor].splice(pickAt, 1); dlg.close(); renderBoth(); };

/* ---------- battle ---------- */
const wait = async ms => { await new Promise(r => setTimeout(r, quick ? 0 : ms)); while (logDlg.open && !quick) await new Promise(r => setTimeout(r, 120)); };
const logDlg = $('#log'); let seen = 0; // reading the log pauses the battle
const openLog = () => { $('#lines').innerHTML = logHTML(last.events.slice(0, seen), army, thumb, esc); logDlg.showModal(); };
$('#logBtn').onclick = openLog;
const centre = i => { const r = halves[i].querySelector('.card').getBoundingClientRect(), o = stage.getBoundingClientRect(); return { x: r.x - o.x + r.width / 2, y: r.y - o.y + r.height / 2 }; };
const hero = i => halves[i].querySelector('.sprite') || halves[i].querySelector('.body');
const anim = (i, frames, o) => quick ? null : hero(i)?.animate(frames, o);
const names = () => slots.map((s, i) => slots[0].card.name === slots[1].card.name ? T.twin(i, s.card.name) : s.card.name);
const STATE = { par: 1, slp: 1, cnf: 1, psn: 1, brn: 1, stun: 1 };

function hud(i, hp, energy) {
  const c = slots[i].card, h = halves[i], k = Math.max(0, Math.min(1, hp / c.hp)), b = h.querySelector('.hp');
  b.querySelector('i').style.transform = `scaleX(${k})`; b.classList.toggle('low', k <= .3); count(b.querySelector('b'), hp);
  h.querySelectorAll('.moves li').forEach((li, k) => { const n = c.attacks[k].cost.length; li.classList.toggle('ready', energy >= n); li.querySelectorAll('.pip').forEach((p, q) => p.classList.toggle('on', q < energy)); });
  const e = h.querySelector('.charge'); const want = energy > 4 ? 1 : energy; if (energy > 4 || e.dataset.n > 4) e.innerHTML = ''; e.dataset.n = energy;
  while (e.children.length > want) e.lastChild.remove(); while (e.children.length < want) e.insertAdjacentHTML('beforeend', pip(c.types[0])); if (energy > 4) e.append('×' + energy);
}
function count(el, to) { // the number runs down so children can see it change
  const from = el.dataset.v === undefined ? to : +el.dataset.v; if (from === to && el.textContent) return; el.dataset.v = to; if (quick || from === to) { el.textContent = to; return; }
  const t0 = performance.now(), f = now => { if (+el.dataset.v !== to) return; const k = Math.min(1, (now - t0) / 600); el.textContent = Math.round(from + (to - from) * k); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
const flash = (i, sel) => { const x = quick ? null : halves[i].querySelector(sel); x?.classList.add('now'); setTimeout(() => x?.classList.remove('now'), 2600); };
function number(i, text, small = '') {
  if (quick) return; const p = centre(i), d = document.createElement('div'); d.className = 'hit'; d.style.fontSize = `clamp(38px, ${10 + Math.min(12, Math.abs(parseInt(text)) / 12)}vw, 110px)`; d.innerHTML = `${text}${small && `<small>${small}</small>`}`; d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; stage.append(d);
  d.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.15)', opacity: 1, offset: .18 }, { transform: 'scale(1)', offset: .3 }, { transform: 'translateY(-40px)', opacity: 1, offset: .8 }, { transform: 'translateY(-60px)', opacity: 0 }], 1300).onfinish = () => d.remove();
}

async function play(battle) {
  const me = ++session, big = army.some(t => t.length > 1), st = [new Set, new Set]; quick = false; last = battle; army.forEach((t, i) => { slots[i] = { ...t[0] }; }); let N = names().map(esc);
  delete stage.dataset.won; $('#result').hidden = true; go.hidden = true; stage.dataset.mode = 'battle'; $('#tools').hidden = false; renderBoth(); go.hidden = true; fx.clear();
  const states = i => { halves[i].querySelector('.states').innerHTML = [...st[i]].map(k => `<span>${MARK[k]} ${T.chip[k]}</span>`).join(''); };
  const squad = e => { if (big) halves.forEach((h, i) => { h.querySelector('.squad').innerHTML = army[i].map((m, k) => k === e.at[i] ? '' : `<span class="${e.all[i][k] ? '' : 'out'}"><img src="${thumb(m)}" alt="${esc(m.card.name)}"><i style="width:${e.all[i][k] / m.card.hp * 100}%"></i></span>`).join(''); }); };
  squad(battle.events[0]);
  const current = () => me === session;
  [0, 1].forEach(i => { hud(i, slots[i].card.hp, 0); anim(i, [{ transform: `translateX(${i ? 120 : -120}vw) rotate(${i ? 40 : -40}deg)` }, { transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.2,1.3,.4,1)' }); });
  for (const e of battle.events) {
    if (!current()) return; const i = e.side, o = 1 - i; seen = battle.events.indexOf(e) + 1; if (['energy', 'attack', 'wait'].includes(e.type)) turnOf(i);
    if (e.type === 'start') { say(`${coin(true)} ${T.first(N[i])}`); sfx.coin(); await wait(1500); }
    else if (e.type === 'energy') {
      const on = army[i][e.who]; say(`${esc(on.card.name)} + ${pip(on.card.types[0])}`); if (e.who === e.at[i] && !quick) fx.gather(on.card.types[0], centre(i)); hud(i, e.hp[i], e.energy[i]); if (!quick) sfx.energy(); await wait(e.who === e.at[i] ? 520 : 800); }
    else if (e.type === 'ability') { say(`${MARK.heal} ${N[i]}: ${esc(e.name)}`); hud(i, e.hp[i], e.energy[i]); await wait(1000); }
    else if (e.type === 'ko') { squad(e); say(T.ko(esc(army[i][e.who].card.name))); if (e.who === e.at[i]) { sfx.out(); fall(i); } await wait(1200); }
    else if (e.type === 'swap') {
      const old = N[i]; st[i].clear(); slots[i] = { ...army[i][e.at[i]] }; N = names().map(esc); render(i); go.hidden = true; [0, 1].forEach(k => hud(k, e.hp[k], e.energy[k])); squad(e); states(i);
      anim(i, [{ transform: `translateX(${i ? 100 : -100}vw)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,1.3,.4,1)' }); say(e.why === 'ko' ? T.stepsIn(N[i]) : T.swaps(old, N[i])); await wait(1200); }
    else if (e.type === 'wait') {
      const why = T.wait[e.why](N[i]);
      say(`${MARK[e.why]} ${why}`); if (e.why === 'par') st[i].delete('par'); if (e.why === 'stun') st[i].delete('stun'); await wait(e.why === 'charge' || e.why === 'none' ? 850 : 1200); states(i);
    }
    else if (e.type === 'miss') { say(e.why === 'cnf' ? `${MARK.cnf} ${T.hitsSelf(N[i])}` : `${MARK.smoke} ${T.misses(N[i])}`); if (!quick) sfx.miss(); if (e.self) { shake(i, .4); number(i, '-' + e.self); } hud(i, e.hp[i], e.energy[i]); await wait(1300); }
    else if (e.type === 'attack') await attack(e, i, o, N, st, states);
    else if (e.type === 'tick') { st[i].add(e.why); say(`${MARK[e.why]} ${N[i]} −${e.dmg}`); number(i, '-' + e.dmg); shake(i, .3); hud(i, e.hp[i], e.energy[i]); await wait(900); }
    else if (e.type === 'wake') { st[i].delete('slp'); states(i); say(T.wakes(N[i])); await wait(800); }
    if (e.all) squad(e);
    if (e.type !== 'end') [0, 1].forEach(k => hud(k, e.hp[k], e.energy[k]));
  }
  if (!current()) return; await finish(battle, me);
}
const quake = p => stage.animate(Array.from({ length: 7 }, (_, k) => ({ transform: k === 6 ? 'none' : `translate(${(k % 2 ? 1 : -1) * 9 * p}px,${(k % 3 - 1) * 7 * p}px)` })), { duration: 380 });
const blink = () => { const d = document.createElement('div'); d.className = 'blink'; stage.append(d); d.animate([{ opacity: .85 }, { opacity: 0 }], 420).onfinish = () => d.remove(); };
const fall = l => { if (!quick) hero(l).animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(30px) rotate(${l ? 70 : -70}deg) scale(.6)`, opacity: 0 }], { duration: 900, easing: 'ease-in', fill: 'forwards' }); };
function shake(i, p) { anim(i, [{ transform: 'none' }, { transform: `translate(${-14 * p}px,${8 * p}px) rotate(${-6 * p}deg)` }, { transform: `translate(${14 * p}px,${-8 * p}px) rotate(${6 * p}deg)` }, { transform: `translate(${-8 * p}px,0)` }, { transform: 'none' }], { duration: 420 }); }

async function attack(e, i, o, N, st, states) {
  const a = e.attack, t = a.cost.find(x => x) ?? slots[i].card.types[0], p = Math.min(1.5, .4 + e.dmg / 130), up = i ? -1 : 1;
  flash(i, `.moves li:nth-child(${slots[i].card.attacks.findIndex(x => x.name === a.name) + 1})`); say(`${N[i]}: ${esc(a.name)}!`); await wait(900);
  if (e.coins.length && !quick) { for (let k = 1; k <= e.coins.length; k++) { say(e.coins.slice(0, k).map(coin).join('')); sfx.coin(); await wait(k === e.coins.length ? 850 : 450); } }
  if (e.parts.length && !quick) { say(sum(e, slots[i].card.types[0])); for (const f of ['weak', 'resist']) if (e.parts.some(p => p.k === f)) flash(o, `.fact.lit[data-f=${f}]`); await wait(e.parts.length * 380 + (e.parts.length > 1 ? 900 : 350)); }
  if (!e.dmg && !e.fx.length) { say(e.tag === 'guard' ? T.blocksAll(N[o]) : T.nothing(esc(a.name))); if (!quick) sfx.miss(); await wait(1100); return; }
  anim(i, [{ transform: 'none' }, { transform: `translateY(${-18 * up}px) scale(.94)`, offset: .3 }, { transform: `translateY(${46 * up}px) scale(1.12) rotateX(${-14 * up}deg)`, offset: .55 }, { transform: 'none' }], { duration: 800, easing: 'ease-in-out' });
  await wait(220);
  if (!quick) { const to = e.dmg || e.fx.some(f => STATE[f]) ? centre(o) : centre(i); sfx.cast(t); await fx.shoot(t, centre(i), to, p); if (!quick) { if (e.dmg) { fx.impact(t, centre(o), p); sfx.hit(p); shake(o, p * 1.5); if (e.dmg >= 60) quake(p); if (!e.hp[o]) blink(); number(o, '-' + e.dmg, e.tag === 'weak' ? T.weakHit : e.tag === 'resist' ? T.resistHit : e.tag === 'sturdy' ? T.sturdyHit : ''); } } }
  [0, 1].forEach(k => hud(k, e.hp[k], e.energy[k])); await wait(900);
  for (const f of e.fx) {
    if (STATE[f]) { st[o].add(f); states(o); say(`${MARK[f]} ${T.gets[f](N[o])}`); }
    else if (f === 'heal') say(`${MARK.heal} ${T.heals(N[i])}`); else if (f === 'recoil') { say(T.recoil(N[i])); number(i, '-' + e.recoil); shake(i, .5); }
    else if (f === 'bench') say(T.bench); else if (f === 'thorns') { say(T.thorns(N[o])); number(i, '-' + e.recoil); shake(i, .5); }
    else if (f === 'guard') say(`${MARK.guard} ${T.guard(N[i])}`); else if (f === 'drain') say(`${MARK.drain} ${T.drain(N[o])}`); else if (f === 'smoke') say(`${MARK.smoke} ${T.smoke(N[o])}`);
    else if (f.startsWith('self-')) { const k = f.slice(5); if (STATE[k]) { st[i].add(k); states(i); say(`${MARK[k]} ${T.gets[k](N[i])}`); } }
    await wait(900);
  }
}

/* ---------- result ---------- */
// voices of the phone for this language; the list can arrive late, so an empty list means "try"
const voices = () => speechSynthesis.getVoices().filter(v => v.lang.slice(0, 2) === lang), canRead = () => 'speechSynthesis' in window && (!speechSynthesis.getVoices().length || voices().length > 0); if ('speechSynthesis' in window) speechSynthesis.getVoices();
async function finish(b, me) {
  const w = b.winner, l = 1 - w, big = army.some(t => t.length > 1), label = big ? T.theTeam : names(), N = label.map(esc), cards = slots.map(s => s.card), wasQuick = quick; $('#tools').hidden = true;
  if (w >= 0 && !wasQuick) { if (!big || b.timeout) { say(b.timeout ? T.timeUp : T.ko(N[l])); sfx.out(); fall(l); } await wait(big ? 500 : 1200); }
  if (me !== session) return; quick = false; say('');
  const fav = fc.favourite, pct = i => Math.round(fc.wins[i] / fc.n * 100), r = $('#result'), bigWin = w >= 0 && w !== fav && fav >= 0;
  const how = b.timeout ? (w < 0 ? T.nobody : T.moreLeft(N[w])) : w < 0 ? T.together : '';
  const who = fav < 0 ? (w < 0 ? 0 : w) : fav, plainCards = cards.map((c, i) => ({ ...c, name: label[i] }));
  const list = fav < 0 ? [{ icon: 'close', text: T.even(big) }, { icon: 'close', text: fc.starter > .7 ? T.starterWins : fc.starter < .3 ? T.secondWins : T.luck }] : big ? teamReasons(army.map(t => t.map(m => m.card)), fc, who, label) : reasons(plainCards, fc, who);
  const title = fav < 0 ? T.whyClose : bigWin ? T.lucky(N[fav]) : T.why;
  // the same numbers side by side; the better one is marked
  const each = i => { const T = army[i].map(m => m.card), F = army[1 - i].map(m => m.card), hit = Math.round(fc.avg[i]), hp = T.reduce((a, c) => a + c.hp, 0), foeHp = F.reduce((a, c) => a + c.hp, 0); return { hp, hit, ko: hit ? Math.ceil(foeHp / hit) : Infinity }; }, A = each(0), B = each(1);
  const cell = (v, ok) => `<td class="${ok ? 'best' : ''}">${v === Infinity ? T.never : v}</td>`, row = (sign, name, k, more) => `<tr>${cell(A[k], more ? A[k] > B[k] : A[k] < B[k])}<th>${sign}<small>${name}</small></th>${cell(B[k], more ? B[k] > A[k] : B[k] < A[k])}</tr>`;
  const table = `<table class="versus"><tr><td><img src="${thumb(army[0][0])}" alt="${N[0]}"></td><th></th><td><img src="${thumb(army[1][0])}" alt="${N[1]}"></td></tr>${row(SIGN.hp, T.health, 'hp', true)}${row(SIGN.hit, T.usual, 'hit', true)}${row('💥', T.toWin, 'ko', false)}</table>`;
  const words = [w < 0 ? T.draw : T.wins(label[w]), ...list.map(x => x.text)].join(' ');
  r.innerHTML = `<h1>${w < 0 ? T.draw : T.wins(N[w])}</h1>
    <div class="why"><h2>${title}${canRead() ? `<button id="read">🔊 ${T.read}</button>` : ''}</h2>${table}<ul>${list.slice(0, fav < 0 ? 2 : 1).map(x => `<li>${pip(x.type ?? cards[who].types[0])}<span>${esc(x.text)}</span></li>`).join('')}${how ? `<li>${pip(0)}<span>${how}</span></li>` : ''}</ul></div>
    <div class="odds"><h2>${T.hundred}</h2><div>${[0, 1].map(i => `<i style="width:${pct(i)}%;--c:${i === w ? 'var(--fg)' : cards[0].types[0] === cards[1].types[0] ? '#171a26' : LOOK[cards[i].types[0]][0]}"></i>`).join(`<i style="flex:1;--c:#9ba0b0"></i>`)}</div>
    <p><span>${big ? T.team[0] : N[0]}: ${pct(0)}</span>${fc.draws > fc.n * .01 ? `<span>${T.draws}: ${Math.round(fc.draws / fc.n * 100)}</span>` : ''}<span>${big ? T.team[1] : N[1]}: ${pct(1)}</span></p></div>
    <div class="ends"><button class="btn" id="again">${T.rematch}</button><button class="btn alt" id="fresh">${T.newCards}</button><button class="btn alt" id="replay">${T.log}</button></div>`;
  if (w >= 0) { const k = document.createElement('canvas'), p = slots[w].picture; k.width = p.width; k.height = p.height; k.getContext('2d').drawImage(p, 0, 0); k.className = 'champ'; if (slots[w].sprite) { const g = document.createElement('img'); g.src = slots[w].sprite.src; g.className = 'champ free'; g.alt = ''; r.prepend(g); } else r.prepend(k); stage.dataset.won = w; halves[w].querySelector('.row').style.visibility = 'hidden'; }
  else { stage.dataset.won = 0; halves[0].querySelector('.row').style.visibility = 'hidden'; }
  const src = getComputedStyle(halves[Math.max(0, w)]); r.style.setProperty('--fg', src.getPropertyValue('--fg')); r.style.setProperty('--bg', src.getPropertyValue('--bg'));
  r.hidden = false; r.scrollTop = 0; if (w >= 0) { sfx.win(); fx.confetti(cards[w].types[0], stage.clientWidth, stage.clientHeight); }
  $('#again').onclick = () => play(fight(army.map(t => t.map(m => m.card)))); $('#fresh').onclick = reset; seen = b.events.length; $('#replay').onclick = openLog;
  const read = $('#read'); if (read) read.onclick = () => { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(words); u.lang = T.voice; u.voice = voices().find(v => v.lang.replace('_', '-') === T.voice) || voices()[0] || null; u.rate = .9; speechSynthesis.speak(u); };
}
function reset() { session++; window.speechSynthesis?.cancel(); fx.clear(); slots[0] = {}; slots[1] = {}; teams = [[], []]; delete stage.dataset.won; stage.dataset.mode = 'setup'; $('#result').hidden = true; $('#tools').hidden = true; say(''); renderBoth(); }

go.onclick = () => { fx.wake(); army = mode === 'team' ? teams.map(t => [...t]) : slots.map(s => [s]); const c = army.map(t => t.map(m => m.card)); fc = forecast(c, mode === 'team' ? 500 : 1000); play(typical(c, fc)); };
$('#skip').onclick = () => { quick = true; };
const snd = $('#sound'); let loud = localStorage.getItem('sound') !== 'off';
const drawSound = () => { fx.setSound(loud); snd.setAttribute('aria-pressed', loud); snd.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/>${loud ? '<path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>' : '<path d="M17 9.500l5 5m0-5l-5 5"/>'}</svg>`; };
snd.onclick = () => { loud = !loud; localStorage.setItem('sound', loud ? 'on' : 'off'); fx.wake(); drawSound(); }; drawSound();
renderBoth();
if ('serviceWorker' in navigator && isSecureContext && !['localhost', '127.0.0.1'].includes(location.hostname)) navigator.serviceWorker.register('sw.js');
