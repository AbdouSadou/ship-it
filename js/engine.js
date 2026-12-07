/*
 * Ship it? - game engine.
 *
 * Pure game logic. No DOM, no timers, no storage, no randomness:
 * the same choices always give the same year.
 *
 * Loaded as a plain script in the browser (window.ShipItEngine)
 * and with require() in Node (tools/check.js).
 *
 * How the interface drives it:
 *
 *   var game = ShipItEngine.newGame(SHIPIT_CONTENT);
 *   var beat = ShipItEngine.next(game);
 *   // beat.type is one of:
 *   //   'news'    show beat.event and beat.delta, then call next() again
 *   //   'loan'    show the emergency loan, then call next() again
 *   //   'card'    show beat.card, then call choose(game, 'ship' | 'bin')
 *   //   'results' the year is over; beat.results has everything for the last screen
 *
 *   var outcome = ShipItEngine.choose(game, 'ship');
 *   // outcome.reasons is null, or three options: call reason(game, 0 | 1 | 2) once.
 *   // Then call next() again.
 */
(function (root, factory) {
  var engine = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = engine;
  } else {
    root.ShipItEngine = engine;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var YEAR_END = 13;

  function clamp(n, low, high) {
    return Math.max(low, Math.min(high, n));
  }

  /* options: { reasons: false } switches the "why?" prompts off for this game. */
  function newGame(content, options) {
    var start = content.config.start;
    var opts = options || {};
    return {
      content: content,
      reasonsOn: content.config.reasonsEnabled && opts.reasons !== false,
      month: 1,
      cash: start.cash,
      trust: start.trust,
      heat: start.heat,
      loans: 0,
      choices: {},      // card id -> 'ship' | 'bin'
      reasons: {},      // card id -> principle key
      queue: [],        // scheduled events: { id, at, cardId }
      fired: [],        // events that have happened: { id, cardId, month }
      awaiting: null,   // id of the card waiting for a choice
      reasonFor: null   // id of the card waiting for a reason
    };
  }

  /* Applies { cash, trust, heat } and returns what actually changed. */
  function apply(state, effects) {
    var before = { cash: state.cash, trust: state.trust, heat: state.heat };
    state.cash += effects.cash || 0;
    state.trust = clamp(state.trust + (effects.trust || 0), 0, 100);
    state.heat = clamp(state.heat + (effects.heat || 0), 0, 100);
    return {
      cash: state.cash - before.cash,
      trust: state.trust - before.trust,
      heat: state.heat - before.heat
    };
  }

  /* Monthly trading income in thousands of pounds, from the current level of trust. */
  function trading(state) {
    var t = state.content.config.trading;
    return Math.round(state.trust / t.divisor) - t.offset;
  }

  function snapshot(state) {
    return { cash: state.cash, trust: state.trust, heat: state.heat, loans: state.loans };
  }

  function next(state) {
    var config = state.content.config;
    var i;

    // 1. Any consequence due this month comes first, one at a time, oldest first.
    for (i = 0; i < state.queue.length; i++) {
      if (state.queue[i].at <= state.month) {
        var due = state.queue.splice(i, 1)[0];
        var event = state.content.events[due.id];
        var delta = apply(state, event.effects);
        state.fired.push({ id: due.id, cardId: due.cardId, month: state.month });
        return { type: 'news', id: due.id, event: event, delta: delta, month: state.month, now: snapshot(state) };
      }
    }

    // 2. An empty bank account is covered by the investor.
    if (state.cash < 0) {
      var shortfall = -state.cash;
      state.cash = config.loan.amount;
      state.loans += 1;
      return { type: 'loan', shortfall: shortfall, month: state.month, now: snapshot(state) };
    }

    // 3. After the last month and its year-end news, the year is over.
    if (state.month > config.months) {
      return { type: 'results', results: results(state) };
    }

    // 4. Otherwise, this month's card.
    var card = state.content.cards[state.month - 1];
    state.awaiting = card.id;
    return { type: 'card', card: card, month: state.month, now: snapshot(state) };
  }

  function choose(state, choice) {
    if (choice !== 'ship' && choice !== 'bin') {
      throw new Error('choose() needs "ship" or "bin"');
    }
    if (!state.awaiting) {
      throw new Error('choose() called with no card waiting');
    }
    var card = state.content.cards[state.month - 1];
    var side = card[choice];

    var delta = apply(state, side.effects);
    state.choices[card.id] = choice;
    if (side.event) {
      state.queue.push({ id: side.event.id, at: side.event.at, cardId: card.id });
    }

    // Trading for the month uses trust as it stands after the decision.
    var income = trading(state);
    state.cash += income;

    state.awaiting = null;
    state.month += 1;

    var reasons = state.reasonsOn && side.reasons ? side.reasons : null;
    state.reasonFor = reasons ? card.id : null;

    return {
      type: 'outcome',
      cardId: card.id,
      choice: choice,
      text: side.result,
      delta: delta,
      unchanged: delta.cash === 0 && delta.trust === 0 && delta.heat === 0,
      trading: income,
      reasons: reasons,
      isLastMonth: state.month > state.content.config.months,
      now: snapshot(state)
    };
  }

  /* Records which of the three reasons the player tapped for the card just played. */
  function reason(state, index) {
    if (!state.reasonFor) {
      return null;
    }
    var card = findCard(state.content, state.reasonFor);
    var options = card[state.choices[card.id]].reasons;
    var picked = options[index];
    if (!picked) {
      throw new Error('reason() index out of range');
    }
    state.reasons[card.id] = picked.principle;
    state.reasonFor = null;
    return picked.principle;
  }

  function findCard(content, id) {
    for (var i = 0; i < content.cards.length; i++) {
      if (content.cards[i].id === id) {
        return content.cards[i];
      }
    }
    return null;
  }

  function endingKey(state) {
    var rules = state.content.config.endingRules;
    if (state.heat >= rules.shutdownHeat) { return 'shutdown'; }
    if (state.loans >= rules.brokeLoans) { return 'broke'; }
    if (state.trust <= rules.boycottTrust) { return 'boycott'; }
    if (state.trust >= rules.trustedTrust && state.heat <= rules.trustedHeat) { return 'trusted'; }
    return 'steady';
  }

  function companyValue(state) {
    var v = state.content.config.value;
    var total = state.cash * v.cash + state.trust * v.trust + state.heat * v.heat + state.loans * v.loan;
    return Math.max(0, Math.round(total));
  }

  function results(state) {
    var content = state.content;
    var shipped = 0;
    var skeletons = [];
    var i;

    for (i = 0; i < content.cards.length; i++) {
      var card = content.cards[i];
      var choice = state.choices[card.id];
      if (choice === 'ship') { shipped += 1; }
      if (choice && card[choice].skeleton) {
        skeletons.push({ cardId: card.id, title: card.title, text: card[choice].skeleton });
      }
    }

    // What happened, most serious first, for the newspaper's side stories.
    var stories = state.fired.map(function (f) {
      var e = content.events[f.id];
      return { id: f.id, cardId: f.cardId, month: f.month, headline: e.headline, tone: e.tone, severity: e.severity };
    }).sort(function (a, b) { return b.severity - a.severity; });

    // Tally the reasons the player tapped.
    var tally = {};
    Object.keys(content.principles).forEach(function (key) { tally[key] = 0; });
    var answered = 0;
    Object.keys(state.reasons).forEach(function (cardId) {
      tally[state.reasons[cardId]] += 1;
      answered += 1;
    });
    var best = 0;
    Object.keys(tally).forEach(function (key) { if (tally[key] > best) { best = tally[key]; } });
    var top = best === 0 ? [] : Object.keys(tally).filter(function (key) { return tally[key] === best; });

    var key = endingKey(state);
    return {
      ending: key,
      endingText: content.endings[key],
      cash: state.cash,
      trust: state.trust,
      heat: state.heat,
      loans: state.loans,
      value: companyValue(state),
      shipped: shipped,
      total: content.cards.length,
      skeletons: skeletons,
      stories: stories,
      principleTally: tally,
      topPrinciples: top,       // empty if no reasons were given; several keys if tied
      reasonsAnswered: answered,
      choices: state.choices
    };
  }

  return {
    YEAR_END: YEAR_END,
    newGame: newGame,
    next: next,
    choose: choose,
    reason: reason,
    trading: trading,
    results: results
  };
});
