// Simple but sensible belot bot: hand-strength bidding, trump pulling, partner awareness, card memory.
import * as E from './engine.js?v=202612081054';
const { rank, suit, team, isTrump, cardPoints, SUITS, BIDS } = E;
const TRUMP_ORDER = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
const PLAIN_ORDER = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const ord = (c, b) => (isTrump(c, b) ? TRUMP_ORDER : PLAIN_ORDER).indexOf(rank(c));

function suitScore(hand, s) {
  let v = 0;
  const tr = hand.filter(c => suit(c) === s);
  for (const c of tr) v += { J: 3, '9': 2, A: 1, '10': 0.8 }[rank(c)] || 0.5;
  if (tr.length >= 3) v += 0.5;
  for (const c of hand) if (suit(c) !== s) {
    if (rank(c) === 'A') v += 1;
    if (rank(c) === '10' && hand.includes('A' + suit(c))) v += 0.5;
  }
  return v;
}
function atScore(hand) {
  let v = 0;
  for (const c of hand) {
    if (rank(c) === 'J') v += 2.2;
    if (rank(c) === '9') v += hand.includes('J' + suit(c)) ? 1.3 : 0.5;
    if (rank(c) === 'A') v += 0.4;
  }
  return v;
}
function ntScore(hand) {
  let v = 0;
  for (const c of hand) {
    if (rank(c) === 'A') v += 2.2;
    if (rank(c) === '10') v += hand.includes('A' + suit(c)) ? 1.3 : 0.3;
    if (rank(c) === 'K' && hand.includes('10' + suit(c)) && hand.includes('A' + suit(c))) v += 0.5;
  }
  return v;
}

export function chooseBid(st, seat) {
  const legal = E.legalBids(st, seat);
  const hand = st.hands[seat];
  const c = st.contract;
  if (c && team(c.seat) !== team(seat) && legal.includes('double') && ['C', 'D', 'H', 'S'].includes(c.bid)) {
    if (hand.includes('J' + c.bid) && hand.includes('9' + c.bid) && suitScore(hand, c.bid) >= 7) return 'double';
  }
  const opts = [];
  for (const s of SUITS) opts.push({ b: s, v: suitScore(hand, s) - 4.5 });
  opts.push({ b: 'AT', v: atScore(hand) - 5.2 });
  opts.push({ b: 'NT', v: ntScore(hand) - 5.2 });
  const partnerHas = c && team(c.seat) === team(seat);
  // score awareness near the end of the game
  const sc = st.score || [0, 0];
  const myNeed = 151 - sc[team(seat)], theirNeed = 151 - sc[1 - team(seat)];
  let adj = 0;
  if (myNeed <= 6) adj = -0.8;                                 // we win just by not going inside: stay safe
  else if (theirNeed <= 21 || Math.max(...sc) >= 130) adj = 0.8; // they are close and we still need points: be bold
  for (const o of opts) o.v += adj;
  const ok = opts.filter(o => legal.includes(o.b) && o.v >= (partnerHas ? 1.5 : 0)).sort((a, b) => b.v - a.v);
  return ok.length ? ok[0].b : 'pass';
}

// is card the highest still unplayed in its suit (from this player's view)
function isMaster(st, seat, card, b) {
  const s = suit(card);
  const seen = new Set([...(st.played || []), ...st.hands[seat], ...st.trick.map(t => t.card)]);
  for (const r of E.RANKS) {
    const o = r + s;
    if (o !== card && !seen.has(o) && ord(o, b) > ord(card, b)) return false;
  }
  return true;
}
function trumpsOut(st, seat, b) {
  if (b === 'NT' || b === 'AT') return 0;
  const seen = new Set([...(st.played || []), ...st.hands[seat]]);
  return E.RANKS.filter(r => !seen.has(r + b)).length;
}
const value = (c, b) => cardPoints(c, b) * 10 + ord(c, b);
const lowest = (cs, b) => [...cs].sort((x, y) => value(x, b) - value(y, b))[0];
const highest = (cs, b) => [...cs].sort((x, y) => value(y, b) - value(x, b))[0];

export function chooseCard(st, seat) {
  const legal = E.legalCards(st, seat);
  if (legal.length === 1) return legal[0];
  const b = st.contract.bid;
  const hand = st.hands[seat];
  const myTeamDeclared = team(st.contract.seat) === team(seat);

  if (!st.trick.length) {
    // lead
    if (b !== 'NT' && b !== 'AT' && myTeamDeclared && trumpsOut(st, seat, b) > 0) {
      const tr = legal.filter(c => suit(c) === b);
      const m = tr.find(c => isMaster(st, seat, c, b));
      if (m) return m;
    }
    if (b === 'AT') {
      const m = legal.filter(c => isMaster(st, seat, c, b));
      if (m.length) return highest(m, b);
    }
    const masters = legal.filter(c => !(b !== 'NT' && b !== 'AT' && suit(c) === b) && isMaster(st, seat, c, b));
    if (masters.length) return highest(masters, b);
    const side = legal.filter(c => !(b !== 'NT' && b !== 'AT' && suit(c) === b));
    return lowest(side.length ? side : legal, b);
  }

  const win = E.trickWinner(st.trick, b);
  const last = st.trick.length === 3;
  const pts = st.trick.reduce((a, t) => a + cardPoints(t.card, b), 0);
  const beats = c => E.trickWinner([...st.trick, { seat, card: c }], b).seat === seat;

  if (team(win.seat) === team(seat)) {
    // partner winning: give points if the trick looks safe, otherwise play cheap
    const suitGame = b !== 'NT' && b !== 'AT';
    const cuttable = suitGame && !isTrump(win.card, b) && trumpsOut(st, seat, b) > 0;
    const safe = last || (isMaster(st, seat, win.card, b) && !cuttable);
    const nonTrump = legal.filter(c => !(suitGame && isTrump(c, b)));
    const pool = nonTrump.length ? nonTrump : legal;
    return safe ? highest(pool, b) : lowest(pool, b);
  }
  const winners = legal.filter(beats);
  if (winners.length) {
    if (last) return lowest(winners, b);
    const sure = winners.filter(c => isMaster(st, seat, c, b));
    if (sure.length) return lowest(sure, b);
    if (pts >= 10) return highest(winners, b);
    return lowest(winners, b);
  }
  return lowest(legal, b);
}
