import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import * as E from './engine.js?v=202612081054';
import * as BOT from './bot.js?v=202612081054';

const SB_URL = 'https://tkusahzdmgwdcsrwtzfp.supabase.co';
const SB_KEY = 'sb_publishable_DSgLIXJKAHC9FZ7_szMrGQ_r-zf3kub';
const CARD_URL = c => `https://cdn.jsdelivr.net/npm/cardsJS@1.1.1/cards/${c}.svg`;
const BACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 250"><defs><g id="st"><polygon points="0,-11 3,-3 11,0 3,3 0,11 -3,3 -11,0 -3,-3" fill="none" stroke="#fff" stroke-width="1.2"/><circle r="2" fill="#fff"/></g><g id="pe"><path d="M0,0 C-9,-10 -7,-26 0,-34 C7,-26 9,-10 0,0Z" fill="none" stroke="#fff" stroke-width="1.4"/><path d="M0,-6 C-4,-12 -3,-22 0,-27 C3,-22 4,-12 0,-6Z" fill="#fff"/></g><g id="sw"><path d="M0,0 C14,-4 22,6 16,14 C11,20 3,16 5,10 C7,6 12,8 11,11" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><path d="M0,0 C-6,10 -2,22 8,26" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/><circle cx="10" cy="27" r="1.8" fill="#fff"/></g><g id="lo"><path d="M0,0 C-8,-6 -8,-14 0,-20 C8,-14 8,-6 0,0Z" fill="none" stroke="#fff" stroke-width="1.2"/><path d="M0,0 C-12,-2 -16,-10 -13,-15 C-7,-12 -3,-6 0,0Z M0,0 C12,-2 16,-10 13,-15 C7,-12 3,-6 0,0Z" fill="none" stroke="#fff" stroke-width="1.1"/></g></defs><rect width="170" height="250" rx="12" fill="#fff"/><rect x="9" y="9" width="152" height="232" rx="6" fill="#b3262b"/><rect x="15" y="15" width="140" height="220" rx="3" fill="none" stroke="#fff" stroke-width="1.4"/><rect x="19" y="19" width="132" height="212" rx="2" fill="none" stroke="#fff" stroke-width=".6"/><use href="#st" x="31" y="31"/><use href="#st" x="139" y="31"/><use href="#st" x="31" y="219"/><use href="#st" x="139" y="219"/><ellipse cx="85" cy="125" rx="58" ry="94" fill="none" stroke="#fff" stroke-width="1.6"/><ellipse cx="85" cy="125" rx="53" ry="89" fill="none" stroke="#fff" stroke-width=".6" stroke-dasharray="2 3"/><g transform="translate(85,125)"><use href="#pe"/><use href="#pe" transform="rotate(90)"/><use href="#pe" transform="rotate(180)"/><use href="#pe" transform="rotate(270)"/><g transform="rotate(45) scale(.6)"><use href="#pe"/><use href="#pe" transform="rotate(90)"/><use href="#pe" transform="rotate(180)"/><use href="#pe" transform="rotate(270)"/></g><circle r="8" fill="#b3262b" stroke="#fff" stroke-width="1.4"/><circle r="3" fill="#fff"/><use href="#sw" transform="translate(10,-46)"/><use href="#sw" transform="translate(-10,-46) scale(-1,1)"/><use href="#sw" transform="translate(10,46) scale(1,-1)"/><use href="#sw" transform="translate(-10,46) scale(-1,-1)"/><use href="#lo" transform="translate(0,-58)"/><use href="#lo" transform="translate(0,58) rotate(180)"/></g></svg>`;
const BACK_URL = 'data:image/svg+xml,' + encodeURIComponent(BACK_SVG);
const SUIT_SYM = { C: '♣', D: '♦', H: '♥', S: '♠' };
const SUIT_RED = { D: true, H: true };
const AV_COLORS = ['#185fa5', '#993556', '#0f6e56', '#8a5a00'];
const BOT_NAMES = ['Бот Пешо', 'Бот Гого', 'Бот Стамат', 'Бот Минка'];

const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function rid(n) { const a = 'abcdefghijkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(n)), b => a[b % a.length]).join(''); }
const store = {
  get: k => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

const me = { id: store.get('belotId') || rid(10), name: store.get('belotName') || '' };
store.set('belotId', me.id);
const tableId = new URLSearchParams(location.search).get('t');
let isHost = false;            // decided at runtime: whoever has the table open first runs it
let hostSince = 0;
const quickClaim = !!tableId && store.get('belot-host-' + tableId) === me.id;
let presenceSynced = false, takeoverTimer = null;
let G = null;            // shared game: { seats:[{id,name,bot}|null], st }
let channel = null, online = new Set(), hostOnline = false, joined = false;
let ui = { sel: null, dealtKey: '', lastTrickLen: 0, waitingSince: Date.now() };
let botTimer = null;

// ---------------- sound ----------------
let actx;
function tick(freq = 320) {
  try {
    actx = actx || new AudioContext();
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 3, t + 0.08);
    g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + 0.13);
  } catch {}
}

// ---------------- helpers ----------------
const mySeat = () => G ? G.seats.findIndex(s => s && s.id === me.id) : -1;
const viewSeat = () => Math.max(0, mySeat());
const rel = s => (s - viewSeat() + 4) % 4;
const isOnline = s => s && (s.bot || online.has(s.id));
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2200); }
const cardImg = c => `<div class="cardface"><img src="${CARD_URL(c)}" alt="${c}" draggable="false"></div>`;
function contractLabel(c, seats) {
  if (!c) return '';
  const sym = SUIT_SYM[c.bid] ? `<span class="s" style="color:${SUIT_RED[c.bid] ? 'var(--red)' : '#111'}">${SUIT_SYM[c.bid]}</span>` : '';
  const m = c.mult === 2 ? ' · Контра' : c.mult === 4 ? ' · Реконтра' : '';
  return `<div class="contract">${sym}<div>${E.BID_NAMES[c.bid]}${m}<div class="by">${esc(seats[c.seat]?.name || '')}</div></div></div>`;
}

// ---------------- networking ----------------
function connect() {
  const sb = createClient(SB_URL, SB_KEY);
  channel = sb.channel('belot-' + tableId, { config: { broadcast: { self: false }, presence: { key: me.id } } });
  channel
    .on('broadcast', { event: 'state' }, ({ payload }) => {
      if (!payload?.G) return;
      const earlier = payload.hs < hostSince || (payload.hs === hostSince && payload.hid < me.id);
      if (isHost && !earlier) return;   // we are the rightful host; ignore a late duplicate
      if (isHost) stepDown();
      G = payload.G; render();
    })
    .on('broadcast', { event: 'act' }, ({ payload }) => { if (isHost) handleAct(payload.from, payload.a); })
    .on('broadcast', { event: 'hello' }, () => { if (isHost) pushState(); })
    .on('presence', { event: 'sync' }, () => {
      const ps = channel.presenceState();
      online = new Set(Object.keys(ps));
      const hosts = Object.entries(ps).flatMap(([k, a]) => a.filter(p => p.host).map(p => ({ k, since: p.since || 0 })));
      hostOnline = hosts.length > 0;
      presenceSynced = true;
      // two hosts at once (rare race): the one who started earlier keeps the table
      if (isHost && hosts.some(h => h.k !== me.id && (h.since < hostSince || (h.since === hostSince && h.k < me.id)))) stepDown();
      if (!hostOnline && !isHost) planTakeover(1800 + Math.random() * 1200);
      render();
    })
    .subscribe(async status => {
      if (status === 'SUBSCRIBED') {
        await channel.track({ host: false, name: me.name });
        channel.send({ type: 'broadcast', event: 'hello', payload: {} });
        planTakeover(quickClaim ? 900 : 1800 + Math.random() * 900);
      }
    });
  setInterval(() => { if (!isHost && !G && channel) channel.send({ type: 'broadcast', event: 'hello', payload: {} }); }, 3000);
}
function planTakeover(ms) {
  clearTimeout(takeoverTimer);
  takeoverTimer = setTimeout(() => {
    if (isHost) return;
    if (!presenceSynced) return planTakeover(800);
    if (hostOnline) return;
    becomeHost();
  }, ms);
}
function becomeHost() {
  if (isHost) return;
  isHost = true; hostSince = Date.now();
  store.set('belot-host-' + tableId, me.id);
  if (!G) { try { G = JSON.parse(store.get('belot-g-' + tableId)); } catch {} }
  if (!G || !G.st) G = { seats: [null, null, null, null], st: E.newGame(0) };
  if (G.st.phase === 'redeal') E.nextHand(G.st);
  if (me.name && mySeat() < 0 && G.st.phase === 'lobby') {
    const free = G.seats.findIndex(x => !x);
    if (free >= 0) G.seats[free] = { id: me.id, name: me.name };
  }
  channel?.track({ host: true, since: hostSince, name: me.name });
  pushState();
  scheduleBots();
}
function stepDown() {
  isHost = false; hostSince = 0;
  clearTimeout(botTimer);
  store.set('belot-host-' + tableId, '');
  channel?.track({ host: false, name: me.name });
}
function send(a) {
  if (isHost) handleAct(me.id, a);
  else channel?.send({ type: 'broadcast', event: 'act', payload: { from: me.id, a } });
}
function pushState() {
  if (!isHost || !G) return;
  store.set('belot-g-' + tableId, JSON.stringify(G));
  channel?.send({ type: 'broadcast', event: 'state', payload: { G, hid: me.id, hs: hostSince } });
  render();
}

// ---------------- host logic ----------------
function handleAct(from, a) {
  const st = G.st;
  const seatOf = id => G.seats.findIndex(s => s && s.id === id);
  const s = seatOf(from);
  try {
    switch (a.type) {
      case 'sit': {
        const occ = G.seats[a.seat];
        const free = !occ || occ.bot || (!online.has(occ.id) && occ.id !== from);
        if (!free) break;
        if (st.phase !== 'lobby' && s >= 0) break;
        if (s >= 0) G.seats[s] = null;
        G.seats[a.seat] = { id: from, name: String(a.name || 'Играч').slice(0, 16) };
        break;
      }
      case 'stand': if (st.phase === 'lobby' && s >= 0) G.seats[s] = null; break;
      case 'bot':
        if (from !== me.id) break;
        if (!G.seats[a.seat]) G.seats[a.seat] = { id: 'bot' + a.seat, name: BOT_NAMES[a.seat], bot: true };
        else if (G.seats[a.seat].bot && st.phase === 'lobby') G.seats[a.seat] = null;
        break;
      case 'start':
        if (from !== me.id || G.seats.some(x => !x)) break;
        if (st.phase !== 'lobby' && st.phase !== 'gameOver') break;
        G.st = E.newGame(Math.floor(Math.random() * 4));
        E.startHand(G.st);
        break;
      case 'toLobby': if (from === me.id) G.st = E.newGame(0); break;
      case 'bid': if (s >= 0) E.bid(st, s, a.bid); break;
      case 'play': if (s >= 0) E.play(st, s, a.card); break;
      case 'claim': if (s >= 0 && E.canClaim(st, s) && E.claimIsValid(st, s)) E.claim(st, s); break;
      case 'next': if (st.phase === 'handEnd' && s >= 0) E.nextHand(st); break;
    }
  } catch (e) { console.warn(e.message); }
  if (G.st.phase === 'redeal') {
    G.st.events.push({ seat: G.st.dealer, text: 'Всички пас – раздавам пак', at: Date.now() });
    setTimeout(() => { if (G.st.phase === 'redeal') { E.nextHand(G.st); pushState(); scheduleBots(); } }, 1600);
  }
  pushState();
  scheduleBots();
}
function scheduleBots() {
  if (!isHost) return;
  clearTimeout(botTimer);
  const st = G.st;
  if (st.phase !== 'bidding' && st.phase !== 'playing') {
    if (st.phase === 'handEnd' && G.seats.every(x => x?.bot)) botTimer = setTimeout(() => { E.nextHand(st); pushState(); scheduleBots(); }, 3000);
    return;
  }
  const seat = G.seats[st.turn];
  // a human with nothing to say but "pass" is skipped automatically
  if (!seat?.bot && st.phase === 'bidding') {
    const lb = E.legalBids(st, st.turn);
    if (lb.length === 1 && lb[0] === 'pass') {
      const turn = st.turn, hand = st.handNo;
      botTimer = setTimeout(() => {
        if (st.phase !== 'bidding' || st.turn !== turn || st.handNo !== hand) return;
        try { E.bid(st, turn, 'pass'); } catch {}
        if (st.phase === 'redeal') { handleAct('bot', { type: 'noop' }); return; }
        pushState(); scheduleBots();
      }, 700);
    }
    return;
  }
  if (!seat?.bot) return;
  let delay = st.phase === 'bidding' ? 800 : 750;
  if (st.phase === 'playing' && !st.trick.length && st.lastTrick && Date.now() - st.lastTrick.at < 1700) delay = 1850;
  botTimer = setTimeout(() => {
    try {
      if (st.phase === 'bidding') E.bid(st, st.turn, BOT.chooseBid(st, st.turn));
      else if (E.canClaim(st, st.turn) && st.hands[st.turn].length >= 2 && E.claimIsValid(st, st.turn)) E.claim(st, st.turn);
      else E.play(st, st.turn, BOT.chooseCard(st, st.turn));
    } catch (e) { console.warn('bot', e); }
    if (st.phase === 'redeal') { handleAct('bot', { type: 'noop' }); return; }
    pushState(); scheduleBots();
  }, delay);
}


// ---------------- hand arrangement ----------------
const SORT_MODES = { suits: 'По бои', power: 'По сила' };
let sortMode = store.get('belotSort') || 'suits';
const TR_ORD = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
const PL_ORD = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const black = s => s === 'S' || s === 'C';
function strength(c, bid) {
  const tr = bid && bid !== 'NT' && E.isTrump(c, bid);
  return (tr ? 100 : 0) + (tr ? TR_ORD : PL_ORD).indexOf(E.rank(c));
}
function perms(a) { return a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p])); }
function arrangeHand(hand, bid) {
  const bySt = (a, b) => strength(b, bid) - strength(a, bid);
  if (sortMode === 'power') return [...hand].sort((a, b) => bySt(a, b) || 'SHCD'.indexOf(E.suit(a)) - 'SHCD'.indexOf(E.suit(b)));
  const present = ['S', 'H', 'C', 'D'].filter(s => hand.some(c => E.suit(c) === s));
  let best = null, bestScore = 1e9;
  for (const p of perms(present)) {
    let sc = 0;
    for (let i = 1; i < p.length; i++) if (black(p[i]) === black(p[i - 1])) sc += 100;
    if (SUIT_SYM[bid] && p[0] !== bid && p.includes(bid)) sc += 10;
    sc += p.reduce((a, s, i) => a + Math.abs('SHCD'.indexOf(s) - i), 0) * 0.01;
    if (sc < bestScore) { bestScore = sc; best = p; }
  }
  return best.flatMap(s => hand.filter(c => E.suit(c) === s).sort(bySt));
}

// ---------------- rendering ----------------
function render() {
  if (!tableId) return renderLanding();
  if (!me.name || !joined) return renderName();
  if (!G) return renderWaiting();
  if (G.st.phase === 'lobby') return renderLobby();
  renderGame();
}

function renderLanding() {
  $app.innerHTML = `<div class="center">
    <div class="logo">Bel<span>o</span>tski</div>
    <div class="sub">Маса само за вас четиримата. Създай маса, прати линка на аверите и сядайте.</div>
    <input class="name" id="nm" placeholder="Твоето име" maxlength="16" value="${esc(me.name)}">
    <input class="name" id="tb" placeholder="Име на масата, напр. aveite" maxlength="24" value="${esc(store.get('belotLastTable') || '')}">
    <div class="sub" style="font-size:13px;margin-top:-8px">Една и съща маса = един и същ линк. Латински букви и цифри.</div>
    <div class="err" id="err"></div>
    <button class="btn" data-act="create">Влез в масата</button>
  </div>`;
}
function tableSlug(x) {
  const tr = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya' };
  return String(x || '').toLowerCase().split('').map(c => tr[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
}
function renderName() {
  $app.innerHTML = `<div class="center">
    <div class="logo">Bel<span>o</span>tski</div>
    <div class="sub">Поканен си на маса. Как да те виждат останалите?</div>
    <input class="name" id="nm" placeholder="Твоето име" maxlength="16" value="${esc(me.name)}">
    <div class="err" id="err"></div>
    <button class="btn" data-act="join">Влез</button>
  </div>`;
  setTimeout(() => document.getElementById('nm')?.focus(), 50);
}
function renderWaiting() {
  const long = Date.now() - ui.waitingSince > 5000;
  $app.innerHTML = `<div class="center"><div class="logo">Bel<span>o</span>tski</div>
    <div class="sub">${long ? 'Връзката се бави. Провери интернета си.' : 'Свързване с масата…'}</div></div>`;
  if (!long) setTimeout(render, 5200);
}

function seatAv(s, i) {
  return `<div class="av" style="background:${AV_COLORS[i]}">${esc((s.name || '?').replace(/^Бот /, '').slice(0, 1).toUpperCase())}</div>`;
}
function renderLobby() {
  const mine = mySeat();
  const filled = G.seats.filter(Boolean).length;
  let seats = '';
  for (let i = 0; i < 4; i++) {
    const s = G.seats[i], p = rel(i);
    const teamName = (i % 2 === viewSeat() % 2) ? 'Ние' : 'Вие';
    if (s) {
      seats += `<div class="lseat p${p} ${isOnline(s) ? '' : 'off'}">${seatAv(s, i)}<div class="nm">${esc(s.name)}${s.id === me.id ? ' (ти)' : ''}</div>
        ${isHost && s.bot ? `<button class="btn ghost small" data-act="bot" data-seat="${i}">махни</button>` : ''}
        ${s.id === me.id ? `<button class="btn ghost small" data-act="stand">стани</button>` : ''}
        <div class="teamtag">${teamName}</div></div>`;
    } else {
      seats += `<div class="lseat p${p}"><div class="empty">+</div>
        ${mine < 0 ? `<button class="btn small" data-act="sit" data-seat="${i}">Седни тук</button>` : ''}
        ${isHost ? `<button class="btn ghost small" data-act="bot" data-seat="${i}">+ бот</button>` : ''}
        <div class="teamtag">${teamName}</div></div>`;
    }
  }
  const link = location.href;
  $app.innerHTML = `<div class="center" style="gap:12px">
    <div class="logo" style="font-size:34px">Bel<span>o</span>tski</div>
    <div class="link-box"><code>${esc(link)}</code><button class="btn small" data-act="copy">Копирай</button></div>
    <div class="sub" style="font-size:14px">Това е постоянният линк на масата <b>${esc(tableId)}</b>. Запазете го и влизайте винаги през него. Партньорът ти седи срещу теб.</div>
    <div class="lobby-table"><div class="felt"></div>${seats}</div>
    ${isHost
      ? (filled === 4 ? `<button class="btn" data-act="start">Започни играта</button>` : `<div class="sub">Чакаме още ${4 - filled}. Можеш да сложиш бот на празно място.</div>`)
      : `<div class="sub">${filled === 4 ? 'Всички са тук. Чакаме домакина да започне.' : `Чакаме още ${4 - filled}.`}</div>`}
  </div>`;
}

function renderGame() {
  sayEvents();
  const st = G.st, seats = G.seats, ms = mySeat(), vs = viewSeat();
  const myTeam = vs % 2;
  const now = Date.now();
  const b = st.contract?.bid;

  // seats around the table
  let seatHtml = '';
  for (let i = 0; i < 4; i++) {
    const p = rel(i);
    if (p === 0 && ms >= 0) continue;
    const s = seats[i] || { name: '—' };
    const n = st.hands?.[i]?.length || 0;
    const backs = Array.from({ length: n }, () => `<img src="${BACK_URL}" alt="">`).join('');
    const lastBid = st.phase === 'bidding' ? [...(st.bids || [])].reverse().find(x => x.seat === i) : null;
    seatHtml += `<div class="seat p${p} ${st.turn === i && (st.phase === 'bidding' || st.phase === 'playing') ? 'turn' : ''} ${isOnline(seats[i]) ? '' : 'off'}">
      ${bubbleFor(i, now)}
      <div style="position:relative">${seatAv(s, i)}${st.dealer === i ? '<div class="dealer">Р</div>' : ''}</div>
      <div class="nm">${esc(s.name)}</div>
      ${lastBid ? `<div class="tag">${E.BID_NAMES[lastBid.bid]}</div>` : `<div class="backs">${backs}</div>`}
    </div>`;
  }
  // my own bubble shows above hand
  const myBubble = ms >= 0 ? `<div class="seat p0" style="bottom:4px">${bubbleFor(ms, now)}</div>` : '';

  // trick
  let trick = '';
  const lt = st.lastTrick, ltAge = lt ? now - lt.at : 1e9;
  const showGone = !st.trick?.length && lt && ltAge < COLLECT && ['playing', 'handEnd', 'gameOver'].includes(st.phase);
  if (st.trick?.length) {
    trick = st.trick.map(t => `<div class="tc p${rel(t.seat)}" data-c="${t.card}" data-s="${t.seat}">${cardImg(t.card)}</div>`).join('');
  } else if (showGone) {
    trick = lt.cards.map(t => `<div class="tc p${rel(t.seat)} gone" data-c="${t.card}" data-s="${t.seat}">${cardImg(t.card)}</div>`).join('');
    setTimeout(render, COLLECT - ltAge + 20);
  }

  // status line
  let status = '';
  const turnName = esc(seats[st.turn]?.name || '');
  if (st.phase === 'bidding') status = st.turn === ms ? '<span class="me">Ти обявяваш</span>' : `${turnName} обявява…`;
  else if (st.phase === 'playing') status = st.turn === ms ? '<span class="me">Ти си на ход</span>' : `${turnName} играе…`;
  else if (st.phase === 'redeal') status = 'Всички пас. Раздаваме пак…';

  // bidding panel
  let bidPanel = '';
  if (st.phase === 'bidding' && st.turn === ms) {
    const lb = E.legalBids(st, ms);
    const btn = x => {
      if (SUIT_SYM[x]) return `<button class="suitb" data-act="bid" data-bid="${x}" style="color:${SUIT_RED[x] ? 'var(--red)' : '#111'}" aria-label="${E.BID_NAMES[x]}">${SUIT_SYM[x]}</button>`;
      const cls = x === 'pass' ? 'pass' : (x === 'double' || x === 'redouble') ? 'dbl' : '';
      return `<button class="${cls}" data-act="bid" data-bid="${x}">${E.BID_NAMES[x]}</button>`;
    };
    bidPanel = `<div class="bidpanel">${lb.filter(x => x !== 'pass').map(btn).join('')}${btn('pass')}</div>`;
  }

  if (!bidPanel && canSurelyClaim(st, ms)) {
    bidPanel = `<div class="bidpanel"><button class="claimb" data-act="claim">Свалям – взимам всичко</button></div>`;
  }

  // hand
  let handHtml = '';
  if (ms >= 0 && st.hands) {
    const hand = arrangeHand(st.hands[ms], b);
    const legal = new Set(E.legalCards(st, ms));
    const playing = st.phase === 'playing' && st.turn === ms;
    const W = Math.min(window.innerWidth, 980);
    const cw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cw')) || 84;
    const n = hand.length;
    const A = W - (W < 600 ? 44 : 120);
    const step = n > 1 ? Math.min(cw * 0.66, (A - cw) / (n - 1)) : 0;
    const total = cw + step * (n - 1);
    hand.forEach((c, i) => {
      const off = i - (n - 1) / 2;
      const r = off * (W < 600 ? 1.6 : 2.4);
      const y = Math.abs(off) * Math.abs(off) * 1.1;
      const cls = ['card', playing ? (legal.has(c) ? 'legal' : 'dim') : '', ui.sel === c ? 'sel' : ''].join(' ');
      handHtml += `<div class="${cls}" data-act="card" data-c="${c}" style="left:${(W - total) / 2 + i * step}px;bottom:${4 - y}px;--r:${r}deg;transform:rotate(${r}deg)">${cardImg(c)}</div>`;
    });
  }

  const myScore = st.score[myTeam], theirScore = st.score[1 - myTeam];
  $app.innerHTML = `
    <div class="hud">
      <div class="score"><small>Ние</small><b>${myScore}</b></div>
      ${st.contract ? contractLabel(st.contract, seats) : `<div class="contract" style="opacity:.85">Обявяване</div>`}
      <div class="score"><small>Вие</small><b>${theirScore}</b></div>
    </div>
    <div class="table-wrap"><div class="felt"></div>${seatHtml}${myBubble}<div class="trick">${trick}</div>${showGone ? '' : overlay(st, seats, myTeam, ms)}</div>
    <div class="status">${status}<button class="soundbtn" data-act="sound" aria-label="Звук">${SOUND_LABEL[soundMode]}</button>${ms >= 0 && st.hands ? `<button class="sortbtn" data-act="sort" title="Подреди картите">⇅ ${SORT_MODES[sortMode]}</button>` : ''}</div>
    ${bidPanel}
    <div class="hand">${handHtml}</div>`;
  if (st.phase !== 'playing' || st.turn !== ms) ui.sel = null;
  try { afterRender(st, ms); } catch (e) { console.warn('anim', e); }
}

// ---------------- animations ----------------
const COLLECT = 1700;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fx = document.createElement('div'); fx.className = 'fx'; document.body.appendChild(fx);
const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
function anchor(p) {
  if (p === 0 && mySeat() >= 0) { const h = document.querySelector('.hand'); if (h) { const r = h.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height * 0.55 }; } }
  const a = document.querySelector(`.seat.p${p} .av`);
  if (a) return center(a.getBoundingClientRect());
  const t = document.querySelector('.trick').getBoundingClientRect();
  return { x: t.left, y: t.top };
}
let noiseBuf;
let soundMode = store.get('belotSoundMode') || (store.get('belotSound') === 'off' ? 'off' : 'all');
const VOICE_ENABLED = false; // robotic system voice disabled until recorded voices are added
if (soundMode === 'voice') soundMode = 'off';
const SOUND_LABEL = { all: 'Звук: вкл.', voice: 'Звук: вкл.', off: 'Звук: изкл.' };
// ---- voice for announcements ----
const hasSpeech = 'speechSynthesis' in window;
let bgVoice = null, speechPrimed = false, speechUnlocked = false;
const spoken = new Set();
function pickVoice() { try { bgVoice = speechSynthesis.getVoices().find(v => /^bg/i.test(v.lang)) || null; } catch {} }
if (hasSpeech) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  if (!VOICE_ENABLED || soundMode === 'off' || !hasSpeech) return;
  try {
    const u = new SpeechSynthesisUtterance(text.replace(/!/g, '').replace(/–.*/, ''));
    u.lang = 'bg-BG'; if (bgVoice) u.voice = bgVoice; u.rate = 1.05; u.volume = 1;
    speechSynthesis.speak(u);
  } catch {}
}
function sayEvents() {
  const evs = G?.st?.events || [];
  const key = e => e.seat + '|' + e.text + '|' + e.at;
  if (!speechPrimed) { evs.forEach(e => spoken.add(key(e))); speechPrimed = true; return; }
  for (const e of evs) {
    const k = key(e);
    if (spoken.has(k)) continue;
    spoken.add(k);
    if (e.text === 'Пас') continue;
    speak(e.text);
  }
}
document.addEventListener('pointerdown', () => {
  if (speechUnlocked || !hasSpeech) return;
  speechUnlocked = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {}
}, { capture: true });
// soft paper-like card sounds: filtered noise only, no tones
function cardNoise(vol, dur, lo, hi) {
  if (soundMode !== 'all') return;
  try {
    actx = actx || new AudioContext();
    if (actx.state === 'suspended') actx.resume();
    const t = actx.currentTime;
    if (!noiseBuf) { noiseBuf = actx.createBuffer(1, actx.sampleRate * 0.5, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * 0.6; }
    const src = actx.createBufferSource(); src.buffer = noiseBuf;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const hp = actx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = lo;
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = hi;
    const g = actx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp).connect(lp).connect(g).connect(actx.destination);
    src.start(t, Math.random() * 0.2); src.stop(t + dur + 0.02);
  } catch {}
}
const swish = (vol = 0.05, dur = 0.12) => cardNoise(vol, dur, 2200, 7500);   // card sliding
const thud = () => cardNoise(0.035, 0.035, 1500, 5000);                       // card touching the felt
const tcw = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tcw')) || 62;

function runDeal(st, first) {
  const order = [];
  (first ? [3, 2] : [3]).forEach((n, round) => {
    let s = E.next(st.dealer);
    for (let k = 0; k < 4; k++) { for (let j = 0; j < n; j++) order.push({ seat: s, round }); s = E.next(s); }
  });
  const from = anchor(rel(st.dealer));
  const myTimes = [];
  swish(0.035, 0.3);
  order.forEach(({ seat, round }, i) => {
    const delay = i * 48 + round * 160;
    const to = anchor(rel(seat));
    const el = document.createElement('img');
    el.src = BACK_URL; el.className = 'fly';
    el.style.width = tcw() * 0.8 + 'px'; el.style.left = from.x + 'px'; el.style.top = from.y + 'px';
    fx.appendChild(el);
    const spin = 300 + Math.random() * 120;
    const a = el.animate([
      { transform: 'translate(-50%,-50%) rotate(0deg) scale(.55)', opacity: 0 },
      { opacity: 1, offset: 0.12 },
      { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) rotate(${spin}deg) scale(.85)`, opacity: 1, offset: 0.9 },
      { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) rotate(${spin}deg) scale(.85)`, opacity: 0 },
    ], { duration: 430, delay, easing: 'cubic-bezier(.3,.75,.35,1)', fill: 'both' });
    a.onfinish = () => el.remove();
    if (seat === viewSeat()) myTimes.push(delay + 360);
  });
  return myTimes;
}

function afterRender(st, ms) {
  const now = Date.now();
  const tcs = [...document.querySelectorAll('.tc')];
  const prev = ui.prevTrick || new Set();
  ui.fly = ui.fly || {};
  for (const k of Object.keys(ui.fly)) if (now - ui.fly[k].t > 4000) delete ui.fly[k];
  for (const el of tcs) {
    const c = el.dataset.c, seat = +el.dataset.s;
    if (!prev.has(c) && !ui.fly[c]) {
      const from = seat === ms && ui.fromRect ? center(ui.fromRect) : anchor(rel(seat));
      ui.fly[c] = { t: now, from };
      if (seat === ms) ui.fromRect = null;
      swish(0.04, 0.14);
    }
  }
  ui.prevTrick = new Set(tcs.map(el => el.dataset.c));

  // deal detection (runs even with reduced motion so keys stay in sync)
  const vh = st.hands?.[viewSeat()] || [];
  const key = st.handNo + ':' + vh.length;
  const isDeal = (st.phase === 'bidding' && vh.length === 5) || (st.phase === 'playing' && st.trickNo === 0 && !st.trick.length && vh.length === 8);
  if (isDeal && ui.dealtKey !== key) {
    const prevHand = (ui.dealtKey || '').startsWith(st.handNo + ':') ? new Set(ui.prevHand || []) : new Set();
    ui.dealtKey = key;
    if (!reduceMotion) {
      const times = runDeal(st, vh.length === 5);
      const fresh = arrangeHand(vh, st.contract?.bid).filter(c => !prevHand.has(c));
      ui.deal = { start: now, at: new Map(fresh.map((c, i) => [c, times[i] ?? i * 60])) };
    }
  } else if (!isDeal) ui.dealtKey = key;
  ui.prevHand = [...vh];
  if (reduceMotion) return;

  // my cards flip in as they arrive
  if (ui.deal && now - ui.deal.start < 3000) {
    for (const el of document.querySelectorAll('.hand .card')) {
      const t = ui.deal.at.get(el.dataset.c);
      if (t == null) continue;
      const a = el.animate([
        { opacity: 0, translate: '0 -50px', scale: '0.05 0.92' },
        { opacity: 1, offset: 0.25 },
        { opacity: 1, translate: '0 0', scale: '1 1' },
      ], { duration: 330, delay: t, easing: 'cubic-bezier(.2,.8,.3,1.25)', fill: 'backwards' });
      a.currentTime = now - ui.deal.start;
    }
  }

  // played cards fly from the player to the table
  for (const el of tcs) {
    const c = el.dataset.c, f = ui.fly[c];
    const to = center(el.getBoundingClientRect());
    const fromD = f ? `${f.from.x - to.x}px ${f.from.y - to.y}px` : '0px 0px';
    if (!el.classList.contains('gone')) {
      if (!f || now - f.t > 360) continue;
      const a = el.animate([{ translate: fromD, scale: 0.8, rotate: '-14deg' }, { translate: '0px 0px', scale: 1, rotate: '0deg' }],
        { duration: 340, easing: 'cubic-bezier(.2,.85,.25,1)' });
      a.currentTime = now - f.t;
      continue;
    }
    // trick collection: (4th card lands) -> hold -> gather in centre -> slide to winner
    const lt = st.lastTrick;
    const tr = center(document.querySelector('.trick').getBoundingClientRect());
    const w = anchor(rel(lt.winner));
    const isLast = lt.cards[3]?.card === c && f && f.t >= lt.at - 200;
    const jitter = (lt.cards.findIndex(x => x.card === c) - 1.5) * 4;
    const a = el.animate([
      { translate: isLast ? fromD : '0px 0px', scale: isLast ? 0.8 : 1, rotate: isLast ? '-14deg' : '0deg', opacity: 1 },
      { translate: '0px 0px', scale: 1, rotate: '0deg', opacity: 1, offset: 0.2 },
      { translate: '0px 0px', scale: 1, rotate: '0deg', opacity: 1, offset: 0.48 },
      { translate: `${tr.x - to.x + jitter}px ${tr.y - to.y + jitter}px`, scale: 0.92, rotate: `${jitter * 2}deg`, opacity: 1, offset: 0.66 },
      { translate: `${w.x - to.x}px ${w.y - to.y}px`, scale: 0.35, rotate: `${jitter * 2}deg`, opacity: 0 },
    ], { duration: COLLECT, easing: 'ease-in-out', fill: 'forwards' });
    a.currentTime = now - lt.at;
  }
  const lt = st.lastTrick;
  if (lt && tcs.some(el => el.classList.contains('gone'))) {
    ui.collected = ui.collected || new Set();
    ui.collected.add(lt.at);
  }
}

// the claim button only shows when the player is guaranteed to take every remaining trick
const claimCache = new Map();
function canSurelyClaim(st, ms) {
  if (ms < 0 || !E.canClaim(st, ms) || st.hands[ms].length < 2) return false; // pointless on the last card
  const key = st.handNo + ':' + st.trickNo + ':' + ms + ':' + st.hands[ms].join(',');
  if (!claimCache.has(key)) {
    // check after the frame is drawn so the table never stutters, then redraw if the button should show
    if (claimCache.size > 50) claimCache.clear();
    claimCache.set(key, false);
    setTimeout(() => { if (E.claimIsValid(st, ms)) { claimCache.set(key, true); render(); } }, 60);
  }
  return claimCache.get(key);
}

function bubbleFor(seat, now) {
  const e = [...(G.st.events || [])].reverse().find(x => x.seat === seat && now - x.at < 2600);
  if (!e) return '';
  setTimeout(render, 2600 - (now - e.at) + 30);
  return `<div class="bubble" style="animation-delay:-${now - e.at}ms">${esc(e.text)}</div>`;
}

function overlay(st, seats, myTeam, ms) {
  if (st.phase !== 'handEnd' && st.phase !== 'gameOver') return '';
  const r = st.result;
  const T = myTeam, O = 1 - myTeam;
  const ct = st.contract.seat % 2;
  const who = t => t === T ? 'Ние' : 'Вие';
  let out = '';
  if (r.outcome === 'made') out = `${ct === T ? 'Изкарахме' : 'Изкараха'} ${E.BID_NAMES[st.contract.bid].toLowerCase()}`;
  else if (r.outcome === 'inside') out = ct === T ? 'Ние сме вътре!' : 'Те са вътре!';
  else out = 'Равни – точките висят';
  if (r.claim) {
    const nm = esc(seats[r.claim.seat]?.name || '');
    out = r.claim.ok ? `${nm} свали картите и взе всичко` : `${nm} свали грешно, всички точки отиват при ${r.claim.seat % 2 === T ? 'тях' : 'нас'}`;
  }
  if (r.capot >= 0) out += r.capot === T ? ' · Капо за нас!' : ' · Капо за тях!';
  const row = (label, a) => `<tr><td>${label}</td><td>${a[T]}</td><td>${a[O]}</td></tr>`;
  const capot = [0, 1].map(t => r.capot === t ? 90 : 0);
  let body = `<table><tr><th></th><th>Ние</th><th>Вие</th></tr>
    ${row('Взятки', r.trickPts)}${row('Анонси', r.decl)}${row('Белот', r.belot)}${r.capot >= 0 ? row('Капо', capot) : ''}
    <tr class="tot"><td>Точки</td><td>+${r.gp[T]}</td><td>+${r.gp[O]}</td></tr>
    <tr class="tot"><td>Общо</td><td>${st.score[T]}</td><td>${st.score[O]}</td></tr></table>`;
  if (r.declList?.length) {
    body += `<div class="decls">${r.declList.map(d => `<div class="${d.counted ? 'ok' : 'no'}">${esc(seats[d.seat]?.name || '')}: ${esc(d.name)} (${d.pts}) ${d.counted ? '✓' : '– не се брои: ' + esc(d.why)}</div>`).join('')}${r.outcome === 'inside' || r.outcome === 'claimFail' ? '<div class="no">Обявилите са вътре, затова всички точки, и анонсите, отиват при другия отбор.</div>' : ''}</div>`;
  }
  if (r.claim) body = `<div class="claimcards">${r.claim.cards.map(c => `<img src="${CARD_URL(c)}" alt="${c}">`).join('')}</div>` + body;
  if (st.phase === 'gameOver') {
    const won = st.winner === T;
    return `<div class="overlay"><div class="panel"><h2>${won ? 'Победа!' : 'Загуба'}</h2><div class="out">${out}</div>${body}
      ${isHost ? `<button class="btn" data-act="start">Нова игра</button> <button class="btn ghost small" style="color:#2b1a0f;margin-top:8px" data-act="toLobby">Смени местата</button>` : '<div class="sub" style="color:#2b1a0f">Домакинът може да пусне нова игра.</div>'}</div></div>`;
  }
  return `<div class="overlay"><div class="panel"><h2>Край на ръката</h2><div class="out">${out}</div>${body}
    ${ms >= 0 ? '<button class="btn" data-act="next">Следваща ръка</button>' : ''}</div></div>`;
}

// ---------------- events ----------------
const hover = matchMedia('(hover:hover) and (pointer:fine)').matches;
$app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'create' || act === 'join') {
    const nm = document.getElementById('nm').value.trim();
    if (!nm) { document.getElementById('err').textContent = 'Напиши име, за да влезеш'; return; }
    me.name = nm.slice(0, 16); store.set('belotName', me.name);
    if (act === 'create') {
      const t = tableSlug(document.getElementById('tb')?.value) || rid(6);
      store.set('belotLastTable', t);
      store.set('belot-host-' + t, me.id);
      location.href = location.pathname + '?t=' + t;
      return;
    }
    joined = true; render(); connect(); return;
  }
  if (act === 'copy') {
    const link = location.href;
    if (navigator.share && !hover) navigator.share({ title: "Belotski", text: "Ела на белот!", url: link }).catch(() => {});
    else navigator.clipboard?.writeText(link).then(() => toast('Линкът е копиран'));
    return;
  }
  if (act === 'sound') { soundMode = soundMode === 'off' ? 'all' : 'off'; store.set('belotSoundMode', soundMode); if (soundMode === 'all') swish(0.04, 0.14); if (soundMode !== 'off') speak('Звукът е включен'); else if (hasSpeech) speechSynthesis.cancel(); return render(); }
  if (act === 'sort') { sortMode = sortMode === 'suits' ? 'power' : 'suits'; store.set('belotSort', sortMode); ui.dealtKey = (G?.st.handNo) + ':' + (G?.st.hands?.[mySeat()]?.length); return render(); }
  if (act === 'sit') return send({ type: 'sit', seat: +el.dataset.seat, name: me.name });
  if (act === 'stand') return send({ type: 'stand' });
  if (act === 'bot') return send({ type: 'bot', seat: +el.dataset.seat });
  if (act === 'start') return send({ type: 'start' });
  if (act === 'toLobby') return send({ type: 'toLobby' });
  if (act === 'next') return send({ type: 'next' });
  if (act === 'claim') return send({ type: 'claim' });
  if (act === 'bid') return send({ type: 'bid', bid: el.dataset.bid });
  if (act === 'card') {
    const c = el.dataset.c, st = G.st, ms = mySeat();
    if (st.phase !== 'playing' || st.turn !== ms) return;
    if (!E.legalCards(st, ms).includes(c)) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); return; }
    if (hover || ui.sel === c) { ui.sel = null; ui.fromRect = el.getBoundingClientRect(); send({ type: 'play', card: c }); }
    else { ui.sel = c; render(); }
  }
});
$app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nm') document.querySelector('[data-act=create],[data-act=join]')?.click(); });
addEventListener('resize', () => G && render());

// ---------------- boot ----------------
if (tableId) {
  store.set('belotLastTable', tableId);
  if (me.name) { joined = true; connect(); }
}
render();
