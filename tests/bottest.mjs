import * as E from '../engine.js';
import * as B from '../bot.js';
// smart bots on team 0 (seats 0,2) vs random on team 1
let wins = [0, 0], contracts = { made: 0, inside: 0, hanging: 0 }, bids = {};
for (let g = 0; g < 400; g++) {
  const st = E.newGame(g % 4); E.startHand(st);
  let guard = 0;
  while (st.phase !== 'gameOver' && guard++ < 6000) {
    if (st.phase === 'redeal' || st.phase === 'handEnd') { E.nextHand(st); continue; }
    const smart = st.turn % 2 === 0;
    if (st.phase === 'bidding') {
      let b;
      if (smart) b = B.chooseBid(st, st.turn);
      else { const lb = E.legalBids(st, st.turn).filter(x => x !== 'double' && x !== 'redouble'); b = Math.random() < 0.7 ? 'pass' : lb[Math.floor(Math.random() * lb.length)]; }
      if (smart && b !== 'pass') bids[b] = (bids[b] || 0) + 1;
      E.bid(st, st.turn, b);
    } else {
      const c = smart ? B.chooseCard(st, st.turn) : (l => l[Math.floor(Math.random() * l.length)])(E.legalCards(st, st.turn));
      E.play(st, st.turn, c);
      if (st.result && st.result.contract.seat % 2 === 0 && (st.phase === 'handEnd' || st.phase === 'gameOver')) contracts[st.result.outcome]++;
    }
  }
  wins[st.winner]++;
}
console.log('smart vs random wins', wins, 'smart contracts', contracts, 'bids', bids);
