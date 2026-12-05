// Belot rules engine (Bulgarian rules). Pure functions over a plain state object.
export const SUITS = ['C', 'D', 'H', 'S'];
export const RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
export const BIDS = ['C', 'D', 'H', 'S', 'NT', 'AT'];
const TRUMP_ORDER = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
const PLAIN_ORDER = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const TRUMP_PTS = { J: 20, '9': 14, A: 11, '10': 10, K: 4, Q: 3 };
const PLAIN_PTS = { A: 11, '10': 10, K: 4, Q: 3, J: 2 };
const CARRE = { J: 200, '9': 150, A: 100, '10': 100, K: 100, Q: 100 };
const CARRE_RANK = ['Q', 'K', '10', 'A', '9', 'J'];

export const rank = c => c.slice(0, -1);
export const suit = c => c.slice(-1);
export const team = s => s % 2;
export const next = s => (s + 1) % 4;

export function isTrump(card, bid) {
  if (bid === 'AT') return true;
  if (bid === 'NT') return false;
  return suit(card) === bid;
}
export function cardPoints(card, bid) {
  return (isTrump(card, bid) ? TRUMP_PTS : PLAIN_PTS)[rank(card)] || 0;
}
function order(card, bid) {
  return isTrump(card, bid) ? TRUMP_ORDER.indexOf(rank(card)) : PLAIN_ORDER.indexOf(rank(card));
}

export function newDeck(rng = Math.random) {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

export function sortHand(hand, bid) {
  const so = ['S', 'H', 'C', 'D'];
  return [...hand].sort((a, b) => {
    if (suit(a) !== suit(b)) return so.indexOf(suit(a)) - so.indexOf(suit(b));
    const ob = bid && bid !== 'NT' && isTrump(a, bid) ? TRUMP_ORDER : PLAIN_ORDER;
    return ob.indexOf(rank(a)) - ob.indexOf(rank(b));
  });
}

export function newGame(dealer = 0) {
  return { phase: 'lobby', score: [0, 0], dealer, handNo: 0, hanging: 0, history: [], events: [] };
}

export function startHand(st, rng = Math.random) {
  const deck = newDeck(rng);
  st.handNo += 1;
  st.deck = deck;
  st.hands = [[], [], [], []];
  // deal 3 then 2, starting right of dealer
  for (const n of [3, 2]) {
    let s = next(st.dealer);
    for (let k = 0; k < 4; k++) { st.hands[s].push(...deck.splice(0, n)); s = next(s); }
  }
  st.phase = 'bidding';
  st.turn = next(st.dealer);
  st.bids = [];
  st.contract = null;
  st.passes = 0;
  st.trick = [];
  st.trickNo = 0;
  st.trickPts = [0, 0];
  st.tricksWon = [0, 0];
  st.decl = [[], [], [], []];
  st.belot = [0, 0];
  st.lastTrick = null;
  st.result = null;
  st.played = [];
  st.claim = null;
  st.claimFail = null;
  return st;
}

function ev(st, seat, text) {
  st.events = [...(st.events || []).slice(-8), { seat, text, at: Date.now() }];
}

// ---------- bidding ----------
export function legalBids(st, seat) {
  if (st.phase !== 'bidding' || st.turn !== seat) return [];
  const out = ['pass'];
  const cur = st.contract ? BIDS.indexOf(st.contract.bid) : -1;
  for (let i = cur + 1; i < BIDS.length; i++) out.push(BIDS[i]);
  if (st.contract) {
    if (team(st.contract.seat) !== team(seat) && st.contract.mult === 1) out.push('double');
    if (team(st.contract.seat) === team(seat) && st.contract.mult === 2) out.push('redouble');
  }
  return out;
}

export const BID_NAMES = { C: 'Спатия', D: 'Каро', H: 'Купа', S: 'Пика', NT: 'Без коз', AT: 'Всичко коз', pass: 'Пас', double: 'Контра', redouble: 'Реконтра' };

export function bid(st, seat, b) {
  if (!legalBids(st, seat).includes(b)) throw new Error('illegal bid');
  st.bids.push({ seat, bid: b });
  ev(st, seat, BID_NAMES[b]);
  if (b === 'pass') st.passes += 1;
  else {
    st.passes = 0;
    if (b === 'double') st.contract.mult = 2;
    else if (b === 'redouble') st.contract.mult = 4;
    else st.contract = { bid: b, seat, mult: 1 };
  }
  st.turn = next(seat);
  if (!st.contract && st.passes === 4) {
    st.phase = 'redeal';
    return st;
  }
  if (st.contract && st.passes === 3) {
    // deal remaining 3 cards each
    let s = next(st.dealer);
    for (let k = 0; k < 4; k++) { st.hands[s].push(...st.deck.splice(0, 3)); s = next(s); }
    st.phase = 'playing';
    st.turn = next(st.dealer);
    st.leader = st.turn;
  }
  return st;
}

// ---------- play ----------
export function trickWinner(trick, bid) {
  const led = suit(trick[0].card);
  let best = trick[0];
  for (const t of trick.slice(1)) {
    const c = t.card, b = best.card;
    const ct = bid !== 'AT' && bid !== 'NT' && isTrump(c, bid);
    const bt = bid !== 'AT' && bid !== 'NT' && isTrump(b, bid);
    if (ct && !bt) best = t;
    else if (ct === bt && suit(c) === suit(b) && order(c, bid) > order(b, bid)) best = t;
    else if (!ct && !bt && suit(c) === led && suit(b) !== led) best = t;
  }
  return best;
}

export function legalCards(st, seat) {
  if (st.phase !== 'playing' || st.turn !== seat) return [];
  const hand = st.hands[seat];
  const trick = st.trick;
  if (!trick.length) return [...hand];
  const b = st.contract.bid;
  const led = suit(trick[0].card);
  const follow = hand.filter(c => suit(c) === led);
  const win = trickWinner(trick, b);
  if (b === 'NT') return follow.length ? follow : [...hand];
  if (b === 'AT') {
    if (!follow.length) return [...hand];
    const higher = follow.filter(c => order(c, b) > order(win.card, b) && suit(win.card) === led);
    return higher.length ? higher : follow;
  }
  // suit contract
  if (led === b) {
    if (!follow.length) return [...hand];
    const higher = follow.filter(c => order(c, b) > order(win.card, b));
    return higher.length ? higher : follow;
  }
  if (follow.length) return follow;
  if (team(win.seat) === team(seat)) return [...hand];
  const trumps = hand.filter(c => suit(c) === b);
  if (!trumps.length) return [...hand];
  if (isTrump(win.card, b)) {
    const over = trumps.filter(c => order(c, b) > order(win.card, b));
    return over.length ? over : [...hand];
  }
  return trumps;
}

// declarations found in a hand (sequences + carres)
export function findDeclarations(hand, bid) {
  if (bid === 'NT') return [];
  const out = [];
  for (const s of SUITS) {
    const idx = hand.filter(c => suit(c) === s).map(c => RANKS.indexOf(rank(c))).sort((a, b) => a - b);
    let run = [];
    const flush = () => {
      if (run.length >= 3) {
        const len = run.length;
        out.push({ kind: 'seq', len, top: run[run.length - 1], pts: len === 3 ? 20 : len === 4 ? 50 : 100,
          name: len === 3 ? 'Терца' : len === 4 ? '50' : '100' });
      }
    };
    for (const i of idx) {
      if (run.length && i === run[run.length - 1] + 1) run.push(i);
      else { flush(); run = [i]; }
    }
    flush();
  }
  for (const r of Object.keys(CARRE)) {
    if (hand.filter(c => rank(c) === r).length === 4) {
      out.push({ kind: 'carre', rank: r, pts: CARRE[r], name: 'Каре ' + ({ J: 'вале', '9': 'деветки', A: 'аса', '10': 'десетки', K: 'поп', Q: 'дама' })[r] });
    }
  }
  return out;
}

export function play(st, seat, card) {
  if (!legalCards(st, seat).includes(card)) throw new Error('illegal card');
  const b = st.contract.bid;
  const hand = st.hands[seat];
  // declarations on first card of the hand
  if (st.trickNo === 0) {
    const d = findDeclarations(hand, b);
    st.decl[seat] = d;
    if (d.length) ev(st, seat, d.map(x => x.name).join(', '));
  }
  // belot: K or Q of trump with its pair still in hand
  // in all-trumps belot only counts when played in the suit that was led (or when leading it)
  const inLedSuit = !st.trick.length || suit(st.trick[0].card) === suit(card);
  if (b !== 'NT' && isTrump(card, b) && (rank(card) === 'K' || rank(card) === 'Q') && (b !== 'AT' || inLedSuit)) {
    const pair = (rank(card) === 'K' ? 'Q' : 'K') + suit(card);
    if (hand.includes(pair)) { st.belot[team(seat)] += 20; ev(st, seat, 'Белот!'); }
  }
  st.hands[seat] = hand.filter(c => c !== card);
  (st.played = st.played || []).push(card);
  st.trick.push({ seat, card });
  if (st.trick.length < 4) { st.turn = next(seat); return st; }
  const w = trickWinner(st.trick, b);
  const pts = st.trick.reduce((a, t) => a + cardPoints(t.card, b), 0);
  st.trickPts[team(w.seat)] += pts;
  st.tricksWon[team(w.seat)] += 1;
  st.lastTrick = { cards: st.trick, winner: w.seat, at: Date.now() };
  st.trick = [];
  st.trickNo += 1;
  st.turn = w.seat;
  st.leader = w.seat;
  if (st.trickNo === 8) {
    st.trickPts[team(w.seat)] += 10;
    scoreHand(st);
  }
  return st;
}

// ---------- claiming ("сваляне") ----------
export function canClaim(st, seat) {
  return st.phase === 'playing' && st.turn === seat && !st.trick.length && st.hands[seat].length > 0;
}

// true if the claimer, leading every trick, wins every remaining trick whatever the others play
export function claimIsValid(st, seat) {
  const b = st.contract.bid;
  const T = team(seat);
  let nodes = 0;
  const memo = new Map();
  function lead(hands) {
    if (!hands[seat].length) return true;
    const key = hands.map(h => [...h].sort().join(',')).join('|');
    if (memo.has(key)) return memo.get(key);
    if (++nodes > 200000) throw new Error('limit');
    let ok = false;
    for (const c of hands[seat]) {
      if (respond(hands, [{ seat, card: c }], next(seat))) { ok = true; break; }
    }
    memo.set(key, ok);
    return ok;
  }
  function respond(hands, trick, s) {
    if (trick.length === 4) {
      if (trickWinner(trick, b).seat !== seat) return false;
      const used = new Set(trick.map(t => t.card));
      return lead(hands.map(h => h.filter(c => !used.has(c))));
    }
    const legal = legalCards({ phase: 'playing', turn: s, hands, trick, contract: st.contract }, s);
    const go = c => respond(hands, [...trick, { seat: s, card: c }], next(s));
    return team(s) === T ? legal.some(go) : legal.every(go);
  }
  try { return lead(st.hands.map(h => [...h])); } catch { return false; }
}

export function claim(st, seat) {
  if (!canClaim(st, seat)) throw new Error('cannot claim');
  const b = st.contract.bid;
  const T = team(seat);
  if (st.trickNo === 0) for (let s = 0; s < 4; s++) if (!st.decl[s].length) st.decl[s] = findDeclarations(st.hands[s], b);
  const ok = claimIsValid(st, seat);
  st.claim = { seat, ok, cards: sortHand(st.hands[seat], b) };
  ev(st, seat, 'Свалям!');
  if (ok && b !== 'NT') {
    for (const su of SUITS) {
      if ((b === 'AT' || su === b) && st.hands[seat].includes('K' + su) && st.hands[seat].includes('Q' + su)) st.belot[T] += 20;
    }
  }
  const remaining = st.hands.flat();
  const winTeam = ok ? T : 1 - T;
  st.trickPts[winTeam] += remaining.reduce((a, c) => a + cardPoints(c, b), 0) + 10;
  st.tricksWon[winTeam] += 8 - st.trickNo;
  (st.played = st.played || []).push(...remaining);
  st.hands = [[], [], [], []];
  st.trickNo = 8;
  st.lastTrick = null;
  if (!ok) st.claimFail = T;
  scoreHand(st);
  return st;
}

// ---------- scoring ----------
function seqKey(d) { return Math.min(d.len, 5) * 100 + d.len * 10 + d.top; }

export function resolveDeclarations(decl) {
  const pts = [0, 0];
  const seqBest = [-1, -1];
  const carreBest = [-1, -1];
  for (let s = 0; s < 4; s++) for (const d of decl[s]) {
    const t = team(s);
    if (d.kind === 'seq') seqBest[t] = Math.max(seqBest[t], seqKey(d));
    else carreBest[t] = Math.max(carreBest[t], CARRE_RANK.indexOf(d.rank));
  }
  const seqWin = seqBest[0] === seqBest[1] ? -1 : seqBest[0] > seqBest[1] ? 0 : 1;
  const carreWin = carreBest[0] === carreBest[1] ? -1 : carreBest[0] > carreBest[1] ? 0 : 1;
  const list = [];
  for (let s = 0; s < 4; s++) for (const d of decl[s]) {
    const t = team(s);
    const win = d.kind === 'seq' ? seqWin : carreWin;
    const counted = t === win;
    if (counted) pts[t] += d.pts;
    list.push({ seat: s, name: d.name, pts: d.pts, counted,
      why: counted ? '' : win === -1 ? (d.kind === 'seq' ? 'равни поредици, никой не взима' : 'равни карета') : (d.kind === 'seq' ? 'другият отбор има по-голяма поредица' : 'другият отбор има по-силно каре') });
  }
  resolveDeclarations.last = list;
  return pts;
}

export function toGamePoints(raw, bid) {
  const whole = Math.floor(raw / 10), rem = raw % 10;
  const up = bid === 'AT' ? 4 : bid === 'NT' ? 5 : 6;
  return whole + (rem >= up ? 1 : 0);
}

export function scoreHand(st) {
  const b = st.contract.bid;
  const ct = team(st.contract.seat), ot = 1 - ct;
  const decl = resolveDeclarations(st.decl);
  const declList = resolveDeclarations.last || [];
  const capot = st.tricksWon[0] === 8 ? 0 : st.tricksWon[1] === 8 ? 1 : -1;
  const raw = [0, 1].map(t => st.trickPts[t] + decl[t] + st.belot[t] + (capot === t ? 90 : 0));
  const mulNT = b === 'NT' ? 2 : 1;
  const r = raw.map(x => x * mulNT);
  let final = [...r];
  let outcome = 'made';
  let hangNext = 0;
  if (st.claimFail != null) {
    const cf = st.claimFail;
    final = [0, 0];
    final[1 - cf] = (r[0] + r[1]) * st.contract.mult;
    outcome = 'claimFail';
  } else if (st.contract.mult > 1) {
    const sum = (r[0] + r[1]) * st.contract.mult;
    final = [0, 0];
    if (r[ct] > r[ot]) final[ct] = sum;
    else if (r[ct] < r[ot]) { final[ot] = sum; outcome = 'inside'; }
    else { final[ot] = r[ot] * st.contract.mult; hangNext = r[ct] * st.contract.mult; outcome = 'hanging'; }
  } else if (r[ct] < r[ot]) {
    final = [0, 0]; final[ot] = r[0] + r[1]; outcome = 'inside';
  } else if (r[ct] === r[ot]) {
    final = [0, 0]; final[ot] = r[ot]; hangNext = r[ct]; outcome = 'hanging';
  }
  const gp = final.map(x => toGamePoints(x, b));
  const hangGP = toGamePoints(hangNext, b);
  // previously hanging points go to the team that won more this hand
  if (st.hanging) {
    if (gp[0] !== gp[1]) gp[gp[0] > gp[1] ? 0 : 1] += st.hanging;
  }
  const carriedHang = st.hanging && gp[0] === gp[1] ? st.hanging : 0;
  st.hanging = hangGP + carriedHang;
  st.score = [st.score[0] + gp[0], st.score[1] + gp[1]];
  st.result = { trickPts: st.trickPts, decl, belot: st.belot, capot, raw: r, final, gp, outcome, contract: st.contract, claim: st.claim, declList };
  st.history.push({ handNo: st.handNo, gp, contract: st.contract, outcome });
  st.phase = 'handEnd';
  if ((st.score[0] >= 151 || st.score[1] >= 151) && st.score[0] !== st.score[1]) {
    st.phase = 'gameOver';
    st.winner = st.score[0] > st.score[1] ? 0 : 1;
  }
  return st;
}

export function nextHand(st, rng) {
  st.dealer = next(st.dealer);
  return startHand(st, rng);
}
