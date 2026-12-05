import * as E from '../engine.js';
import assert from 'node:assert';

// unit checks
assert.deepStrictEqual(E.findDeclarations(['7H', '8H', '9H', 'AS', 'JC', 'JD', 'JH', 'JS'], 'S').map(d => d.name).sort(), ['Каре вале', 'Терца'].sort());
assert.strictEqual(E.findDeclarations(['7H', '8H', '9H'], 'NT').length, 0);
assert.strictEqual(E.toGamePoints(162, 'H'), 16);
assert.strictEqual(E.toGamePoints(86, 'H'), 9);
assert.strictEqual(E.toGamePoints(85, 'H'), 8);
assert.strictEqual(E.toGamePoints(84, 'AT'), 9);
// equal sequences cancel
assert.deepStrictEqual(E.resolveDeclarations([[{ kind: 'seq', len: 3, top: 5, pts: 20 }], [{ kind: 'seq', len: 3, top: 5, pts: 20 }], [], []]), [0, 0]);
// must overtrump opponent
{
  const st = { phase: 'playing', turn: 2, contract: { bid: 'H', seat: 0, mult: 1 },
    hands: [[], [], ['7H', 'JH', 'AC'], []], trick: [{ seat: 0, card: 'AS' }, { seat: 1, card: '9H' }] };
  assert.deepStrictEqual(E.legalCards(st, 2), ['JH']);
  st.trick = [{ seat: 1, card: 'AS' }]; st.turn = 2; // not following, opp winning plain -> must trump
  assert.deepStrictEqual(E.legalCards(st, 2), ['7H', 'JH']);
  st.trick = [{ seat: 0, card: 'AS' }, { seat: 1, card: '7S' }]; // partner winning -> anything
  assert.deepStrictEqual(E.legalCards(st, 2), ['7H', 'JH', 'AC']);
}

// random full games
let hands = 0, games = 0;
for (let g = 0; g < 300; g++) {
  const st = E.newGame(g % 4);
  E.startHand(st);
  let guard = 0;
  while (st.phase !== 'gameOver' && guard++ < 5000) {
    if (st.phase === 'redeal' || st.phase === 'handEnd') { E.nextHand(st); continue; }
    if (st.phase === 'bidding') {
      const lb = E.legalBids(st, st.turn);
      const pick = Math.random() < 0.6 ? 'pass' : lb[Math.floor(Math.random() * lb.length)];
      E.bid(st, st.turn, pick);
      continue;
    }
    if (st.phase === 'playing') {
      const lc = E.legalCards(st, st.turn);
      assert.ok(lc.length > 0, 'no legal cards');
      E.play(st, st.turn, lc[Math.floor(Math.random() * lc.length)]);
      if (st.phase === 'handEnd' || st.phase === 'gameOver') {
        hands++;
        const tp = st.result.trickPts[0] + st.result.trickPts[1];
        const exp = st.contract.bid === 'AT' ? 258 : st.contract.bid === 'NT' ? 130 : 162;
        assert.strictEqual(tp, exp, `trick points ${tp} for ${st.contract.bid}`);
        assert.ok(st.hands.every(h => h.length === 0));
      }
    }
  }
  assert.strictEqual(st.phase, 'gameOver');
  games++;
}
console.log('ok', games, 'games', hands, 'hands');
