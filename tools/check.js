/*
 * Ship it? - content and balance check.
 *
 *   node tools/check.js
 *
 * No dependencies. It checks that js/content.js is well formed, then plays
 * every possible game (2 choices x 12 cards = 4,096 games) through
 * js/engine.js and confirms the balance the game depends on:
 * no blanket strategy wins, careful play is rewarded, every ending can happen.
 *
 * Run it after changing any number in js/content.js. It exits with code 1
 * and a list of problems if something no longer holds.
 */
'use strict';

var path = require('path');
var content = require(path.join(__dirname, '..', 'js', 'content.js'));
var engine = require(path.join(__dirname, '..', 'js', 'engine.js'));

var problems = [];
function expect(ok, message) {
  if (!ok) { problems.push(message); }
}

/* ---------- 1. Is the content well formed? ---------- */

var cards = content.cards;
var months = content.config.months;
var principleKeys = Object.keys(content.principles);
var principleUse = {};
principleKeys.forEach(function (k) { principleUse[k] = 0; });
var promptedCards = 0;

expect(cards.length === months, 'Expected ' + months + ' cards, found ' + cards.length);
expect(content.ui.monthNames.length === months, 'ui.monthNames needs one name per month');

cards.forEach(function (card, index) {
  var where = 'Card ' + (index + 1) + ' (' + card.id + '): ';
  expect(card.month === index + 1, where + 'month should be ' + (index + 1));
  expect(!!content.dimensions[card.dimension], where + 'unknown dimension "' + card.dimension + '"');
  expect(card.careful === 'ship' || card.careful === 'bin' || card.careful === null, where + 'careful must be "ship", "bin" or null');
  ['title', 'pitch', 'concept'].forEach(function (field) {
    expect(typeof card[field] === 'string' && card[field].length > 0, where + 'missing ' + field);
  });
  expect(card.review && card.review.law && card.review.discuss, where + 'missing review.law or review.discuss');

  var prompted = 0;
  ['ship', 'bin'].forEach(function (choice) {
    var side = card[choice];
    var at = where + choice + ': ';
    expect(side && typeof side.result === 'string' && side.hint, at + 'needs hint and result');
    ['cash', 'trust', 'heat'].forEach(function (meter) {
      expect(side && side.effects && Number.isFinite(side.effects[meter]), at + 'effects.' + meter + ' must be a number');
    });
    if (side && side.event) {
      expect(!!content.events[side.event.id], at + 'unknown event "' + side.event.id + '"');
      expect(side.event.at > card.month && side.event.at <= engine.YEAR_END, at + 'event month must be after the card and no later than ' + engine.YEAR_END);
    }
    if (side && side.reasons) {
      prompted += 1;
      expect(side.reasons.length === 3, at + 'needs exactly 3 reasons');
      side.reasons.forEach(function (r) {
        expect(principleKeys.indexOf(r.principle) !== -1, at + 'unknown principle "' + r.principle + '"');
        if (principleUse[r.principle] !== undefined) { principleUse[r.principle] += 1; }
      });
    }
  });
  expect(prompted === 0 || prompted === 2, where + 'give reasons to both choices or to neither');
  if (prompted === 2) { promptedCards += 1; }
});

Object.keys(content.events).forEach(function (id) {
  var e = content.events[id];
  expect(e.title && e.body && e.headline, 'Event ' + id + ': needs title, body and headline');
  expect(e.tone === 'good' || e.tone === 'bad', 'Event ' + id + ': tone must be "good" or "bad"');
  ['cash', 'trust', 'heat'].forEach(function (meter) {
    expect(Number.isFinite(e.effects[meter]), 'Event ' + id + ': effects.' + meter + ' must be a number');
  });
});

principleKeys.forEach(function (k) {
  if (k !== 'none') {
    expect(principleUse[k] >= 2, 'Principle "' + k + '" is offered as a reason only ' + principleUse[k] + ' time(s); it needs at least 2');
  }
});

/* ---------- 2. Play every possible game ---------- */

function play(pattern) {
  // pattern: array of 'ship' | 'bin', one per card
  var game = engine.newGame(content, { reasons: false });
  var beat = engine.next(game);
  var guard = 0;
  while (beat.type !== 'results') {
    if (beat.type === 'card') {
      engine.choose(game, pattern[beat.month - 1]);
    }
    beat = engine.next(game);
    guard += 1;
    if (guard > 200) { throw new Error('Game did not finish'); }
  }
  return beat.results;
}

function patternFrom(number) {
  var pattern = [];
  for (var i = 0; i < months; i++) {
    pattern.push((number >> i) & 1 ? 'ship' : 'bin');
  }
  return pattern;
}

var total = Math.pow(2, months);
var endingCount = {};
Object.keys(content.endings).forEach(function (k) { endingCount[k] = 0; });
var best = null;
var gamesWithLoan = 0;

for (var n = 0; n < total; n++) {
  var pattern = patternFrom(n);
  var r = play(pattern);
  expect(Number.isFinite(r.cash) && Number.isFinite(r.trust) && Number.isFinite(r.heat) && Number.isFinite(r.value), 'Game ' + n + ' produced a non-number');
  endingCount[r.ending] += 1;
  if (r.loans > 0) { gamesWithLoan += 1; }
  if (!best || r.value > best.results.value) { best = { pattern: pattern, results: r }; }
}

var allShip = play(cards.map(function () { return 'ship'; }));
var allBin = play(cards.map(function () { return 'bin'; }));
var badEndings = ['shutdown', 'broke', 'boycott'];

expect(badEndings.indexOf(allShip.ending) !== -1, 'Shipping everything should end badly, but ends "' + allShip.ending + '"');
expect(badEndings.indexOf(allBin.ending) !== -1, 'Binning everything should end badly, but ends "' + allBin.ending + '"');

// Careful play: the cautious side of every card. Cards with no cautious side are tried both ways.
var open = cards.filter(function (c) { return c.careful === null; });
var carefulRuns = [];
for (var v = 0; v < Math.pow(2, open.length); v++) {
  var bit = 0;
  var carefulPattern = cards.map(function (c) {
    if (c.careful !== null) { return c.careful; }
    var pick = (v >> bit) & 1 ? 'ship' : 'bin';
    bit += 1;
    return pick;
  });
  carefulRuns.push(play(carefulPattern));
}
carefulRuns.forEach(function (run) {
  expect(run.ending === 'trusted', 'Careful play should end "trusted", but ends "' + run.ending + '"');
  expect(run.loans === 0, 'Careful play should never need an emergency loan');
  expect(run.value > allShip.value && run.value > allBin.value, 'Careful play should be worth more than shipping or binning everything');
});

Object.keys(endingCount).forEach(function (k) {
  expect(endingCount[k] > 0, 'Ending "' + k + '" can never happen');
  expect(endingCount[k] / total <= 0.6, 'Ending "' + k + '" happens in more than 60% of games');
});
expect(best.results.ending === 'trusted', 'The most valuable game should end "trusted", but ends "' + best.results.ending + '"');

/* ---------- 3. One game with the "why?" prompts on ---------- */

(function () {
  var game = engine.newGame(content);
  var beat = engine.next(game);
  var asked = 0;
  while (beat.type !== 'results') {
    if (beat.type === 'card') {
      var outcome = engine.choose(game, beat.card.careful || 'bin');
      if (outcome.reasons) {
        asked += 1;
        engine.reason(game, 0);
      }
    }
    beat = engine.next(game);
  }
  expect(asked === promptedCards, 'Expected ' + promptedCards + ' "why?" prompts in a game, got ' + asked);
  expect(beat.results.reasonsAnswered === asked, 'Reasons given were not all recorded');
  expect(beat.results.topPrinciples.length > 0, 'No top principle was worked out');
})();

/* ---------- 4. Report ---------- */

function line(label, r) {
  return label + ': ' + r.ending + ', value £' + r.value + 'k (cash ' + r.cash + ', trust ' + r.trust + ', heat ' + r.heat + ', loans ' + r.loans + ')';
}

console.log('Games played: ' + total);
Object.keys(endingCount).forEach(function (k) {
  console.log('  ' + k + ': ' + endingCount[k] + ' (' + Math.round(100 * endingCount[k] / total) + '%)');
});
console.log('Games needing an emergency loan: ' + gamesWithLoan);
console.log(line('Ship everything', allShip));
console.log(line('Bin everything', allBin));
console.log(line('Careful play', carefulRuns[0]));
console.log(line('Highest value', best.results));
console.log('  path: ' + best.pattern.map(function (c) { return c === 'ship' ? 'S' : 'B'; }).join(''));
console.log('  skeletons on that path: ' + best.results.skeletons.length);
console.log('"Why?" prompts: ' + promptedCards + ' cards');

if (problems.length) {
  console.error('\n' + problems.length + ' problem(s):');
  problems.forEach(function (p) { console.error('  - ' + p); });
  process.exit(1);
}
console.log('\nAll checks passed.');
