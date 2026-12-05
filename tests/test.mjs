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

// claiming
{
  const mk = (hands, bid = 'H') => ({ phase: 'playing', turn: 0, trick: [], trickNo: 6, contract: { bid, seat: 0, mult: 1 }, hands, decl: [[], [], [], []], belot: [0, 0], trickPts: [100, 40], tricksWon: [4, 2], score: [0, 0], hanging: 0, history: [], events: [], played: [] });
  // seat 0 holds the two top trumps: sure win
  let st = mk([['JH', '9H'], ['7H', 'AS'], ['8C', 'KD'], ['7S', 'QD']]);
  assert.strictEqual(E.claimIsValid(st, 0), true);
  // seat 0 holds plain ace but seat 1 can trump: fails
  st = mk([['AS', 'AC'], ['7H', '8D'], ['8C', 'KD'], ['7S', 'QD']]);
  assert.strictEqual(E.claimIsValid(st, 0), false);
  // valid claim gives remaining points to claimer
  st = mk([['JH', '9H'], ['7H', 'AS'], ['8C', 'KD'], ['7S', 'QD']]);
  E.claim(st, 0);
  assert.strictEqual(st.result.claim.ok, true);
  assert.strictEqual(st.trickPts[0], 100 + 20 + 14 + 0 + 11 + 0 + 4 + 0 + 3 + 10);
  // wrong claim: everything to opponents
  st = mk([['AS', 'AC'], ['7H', '8D'], ['8C', 'KD'], ['7S', 'QD']]);
  E.claim(st, 0);
  assert.strictEqual(st.result.outcome, 'claimFail');
  assert.strictEqual(st.result.gp[0], 0);
  assert.ok(st.result.gp[1] > 0);
  console.log('claim ok');
}

// belot in all trumps only in the led suit
{
  const base = () => ({ phase: 'playing', turn: 1, trickNo: 2, contract: { bid: 'AT', seat: 0, mult: 1 }, decl: [[], [], [], []], belot: [0, 0], trickPts: [0, 0], tricksWon: [0, 0], played: [], events: [] });
  let st = base(); st.hands = [[], ['KS', 'QS', '7D'], [], []]; st.trick = [{ seat: 0, card: 'AH' }];
  E.play(st, 1, 'KS'); // no hearts: discards K of spades -> no belot
  assert.strictEqual(st.belot[1], 0);
  st = base(); st.hands = [[], ['KS', 'QS', '7D'], [], []]; st.trick = [{ seat: 0, card: '7S' }];
  E.play(st, 1, 'KS'); // follows spades -> belot
  assert.strictEqual(st.belot[1], 20);
  st = base(); st.hands = [[], ['KS', 'QS', '7D'], [], []]; st.trick = []; st.turn = 1;
  E.play(st, 1, 'QS'); // leads spades -> belot
  assert.strictEqual(st.belot[1], 20);
  console.log('belot rule ok');
}
