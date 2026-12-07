/*
 * Ship it? - interface.
 *
 * Draws one screen at a time from js/content.js and drives js/engine.js.
 * Everything is kept in the variables below: nothing is stored, nothing is sent.
 */
(function () {
  'use strict';

  var content = window.SHIPIT_CONTENT;
  var engine = window.ShipItEngine;
  var config = content.config;
  var ui = content.ui;
  var sting = content.sting;

  var METERS = ['cash', 'trust', 'heat'];
  var CASH_BAR_MAX = 60;       // the cash bar is full at £60k; the number runs on
  var FLASH_MS = 2500;         // how long a change stays beside its meter
  var SETTLE_MS = 250;         // ignore taps this soon after a screen change (double taps)
  var MAIN_KEYS = 'enter space';

  var stingOn = config.stingEnabled && !switchedOff('sting');
  var reasonsOn = config.reasonsEnabled && !switchedOff('reasons');

  var game = null;
  var results = null;          // set once a game is finished
  var firstGame = true;
  var lastView = null;         // the game screen, kept to return to from the review page
  var reviewing = false;
  var changedAt = 0;           // when the screen last changed

  // What the reveal reports. In memory only.
  var consent = { path: null, left: 0, seconds: 0, readSmallPrint: false };
  var decisions = [];          // { title, seconds } for each card
  var cardShownAt = 0;
  var timesHidden = 0;

  var mainNode = document.getElementById('main');
  var footerNode = document.getElementById('footer');
  var stripNode = document.getElementById('meters');
  var liveNode = document.getElementById('live');

  /* ---------- Helpers ---------- */

  function switchedOff(name) {
    return new RegExp('[?&]' + name + '=0(&|$)').test(window.location.search);
  }

  function now() { return window.performance.now(); }

  /* el('p.big.bad', 'text', node, [nodes]) */
  function el(spec) {
    var parts = spec.split('.');
    var node = document.createElement(parts[0]);
    if (parts.length > 1) { node.className = parts.slice(1).join(' '); }
    add(node, Array.prototype.slice.call(arguments, 1));
    return node;
  }

  function add(parent, child) {
    if (Array.isArray(child)) {
      child.forEach(function (c) { add(parent, c); });
    } else if (child !== null && child !== undefined && child !== false) {
      parent.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
    }
  }

  function refill(node, children) {
    node.textContent = '';
    add(node, children);
  }

  /* A heading that can take focus when its screen appears. */
  function heading(spec) {
    var node = el.apply(null, arguments);
    node.tabIndex = -1;
    return node;
  }

  function button(spec, label, onClick, keys) {
    var node = el('button.' + spec, label);
    node.type = 'button';
    if (keys) { node.setAttribute('data-keys', keys); }
    node.addEventListener('click', function () {
      if (now() - changedAt >= SETTLE_MS) { onClick(); }
    });
    return node;
  }

  /* The one button that Enter and Space press. */
  function mainButton(label, onClick) {
    return el('div.actions', button('big.primary', label, onClick, MAIN_KEYS));
  }

  function paragraph(text) { return el('p', text); }

  function symbol(text) {
    var node = el('span.symbol', text);
    node.setAttribute('aria-hidden', 'true');
    return node;
  }

  function facts(rows) {
    return el('dl.facts', rows.map(function (row) { return el('div', el('dt', row[0]), el('dd', row[1])); }));
  }

  function fill(template, values) {
    return template.replace(/\{(\w+)\}/g, function (match, key) { return values[key]; });
  }

  function signed(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n); }
  function money(n) { return (n < 0 ? '−' : '') + fill(ui.cashUnit, { n: Math.abs(n) }); }
  function signedMoney(n) { return (n > 0 ? '+' : '') + money(n); }
  function meterValue(key, n) { return key === 'cash' ? money(n) : String(n); }
  function isGood(key, change) { return key === 'heat' ? change < 0 : change > 0; }
  function arrow(change) { return symbol(change > 0 ? '▲' : '▼'); }

  /* Good and bad changes differ in outline and fill as well as colour. */
  function changes(effects) {
    var moved = METERS.filter(function (key) { return effects[key]; });
    return moved.length > 0 && el('ul.changes', moved.map(function (key) {
      var n = effects[key];
      return el('li.change.' + (isGood(key, n) ? 'good' : 'bad'),
        ui.meters[key].label, ' ', arrow(n), ' ', key === 'cash' ? signedMoney(n) : signed(n));
    }));
  }

  /* ---------- Screen changes ---------- */

  /* kind: 'start', 'play' (shows the meter strip) or 'end' (shows footerTruth) */
  function show(kind, children) {
    lastView = { kind: kind, screen: el('div.screen', children) };
    paint(lastView);
  }

  function paint(view) {
    liveNode.textContent = '';
    clearFlashes();
    stripNode.hidden = view.kind !== 'play';
    refill(mainNode, view.screen);
    refill(footerNode, [el('p', config.moduleLabel), aboutLink(), view.kind === 'end' && el('p', ui.footerTruth)]);
    changedAt = now();
    window.scrollTo(0, 0);
    focusHeading(mainNode);
  }

  function focusHeading(node) {
    node.querySelector('[tabindex="-1"]').focus({ preventScroll: true });
  }

  function route() {
    var match = /^#review(?:-(\d+))?$/.exec(window.location.hash);
    if (match) {
      if (!reviewing) { paint({ kind: 'end', screen: el('div.screen', renderReview()) }); }
      reviewing = true;
      var title = match[1] && document.getElementById('review-' + Number(match[1]));
      if (title) {
        title.scrollIntoView();
        title.focus({ preventScroll: true });
      }
    } else if (reviewing || !lastView) {
      reviewing = false;
      if (lastView) { paint(lastView); } else { showStart(); }
    }
  }

  function onKey(e) {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog')) { return; }
    var key = e.key === ' ' ? 'space' : e.key.toLowerCase();
    // A focused button or link already answers to Enter and Space.
    if (MAIN_KEYS.split(' ').indexOf(key) !== -1 && /^(A|BUTTON)$/.test(e.target.tagName)) { return; }
    var target = mainNode.querySelector('[data-keys~="' + key.replace(/["\\]/g, '\\$&') + '"]');
    if (target) {
      e.preventDefault();
      target.click();
    }
  }

  /* ---------- The meter strip ---------- */

  var shown = {};              // values on the strip now
  var meterNodes = {};
  var flashTimer = null;

  function buildStrip() {
    refill(stripNode, el('div.meters-inner', METERS.map(function (key) {
      var number = el('span.meter-number');
      var flash = el('span.flash');
      var bar = el('div.bar', el('div.bar-fill'));
      meterNodes[key] = { number: number, flash: flash, bar: bar };
      return el('div.meter.' + key,
        el('span.meter-label', ui.meters[key].label), ' ',
        el('div.meter-reading', number, flash), bar);
    })));
  }

  function setMeters(values) {
    METERS.forEach(function (key) {
      var n = values[key];
      var percent = key === 'cash' ? 100 * n / CASH_BAR_MAX : n;
      shown[key] = n;
      meterNodes[key].number.textContent = meterValue(key, n);
      meterNodes[key].number.classList.toggle('negative', n < 0);
      meterNodes[key].bar.style.setProperty('--value', Math.max(0, Math.min(100, percent)) / 100);
    });
  }

  function moveMeters(values) {
    var spoken = [];
    METERS.forEach(function (key) {
      var change = values[key] - shown[key];
      if (!change) { return; }
      var flash = meterNodes[key].flash;
      flash.className = 'flash change ' + (isGood(key, change) ? 'good' : 'bad');
      refill(flash, [arrow(change), signed(change)]);
      spoken.push(ui.meters[key].label + ' ' + signed(change) + ', ' + meterValue(key, values[key]));
    });
    setMeters(values);
    flashTimer = window.setTimeout(clearFlashes, FLASH_MS);
    // The region was emptied by paint(); filling it a moment later makes it announce.
    window.setTimeout(function () { liveNode.textContent = spoken.join('. '); }, 100);
  }

  function clearFlashes() {
    window.clearTimeout(flashTimer);
    METERS.forEach(function (key) {
      meterNodes[key].flash.className = 'flash';
      meterNodes[key].flash.textContent = '';
    });
  }

  /* ---------- Start and the month loop ---------- */

  function showStart() {
    show('start', [
      heading('h1.game-title', config.title),
      ui.start.premise.map(paragraph),
      el('ul.how', ui.start.how.map(function (line, i) { return el('li.' + METERS[i], line); })),
      mainButton(ui.start.button, newYear)
    ]);
    if (stingOn && !consent.path) { openBanner(); }
  }

  function newYear() {
    game = engine.newGame(content, { reasons: reasonsOn });
    results = null;
    decisions = [];
    setMeters(game);
    advance();
  }

  function advance() {
    var beat = engine.next(game);
    if (beat.type === 'card') { return showCard(beat.card); }
    if (beat.type === 'news') { return showNews(beat); }
    if (beat.type === 'loan') { return showLoan(beat); }
    results = beat.results;
    show('end', renderResults(results));
  }

  function showNews(beat) {
    show('play', [
      el('article.news',
        heading('h1', el('span.news-label', ui.news.label), ' ', el('span.news-title', beat.event.title)),
        el('p', beat.event.body),
        changes(beat.delta)),
      mainButton(ui.news.button, advance)
    ]);
    moveMeters(beat.now);
  }

  function showLoan(beat) {
    show('play', [
      el('article.sheet', heading('h1', ui.loan.title), el('p.pitch', ui.loan.body)),
      mainButton(ui.loan.button, advance)
    ]);
    moveMeters(beat.now);
  }

  function fromLine(card) {
    return el('p.from', el('span.from-label', ui.fromLabel), ' ', el('strong', card.from.name), ', ', card.from.role);
  }

  function showCard(card) {
    function choice(side, label, keys) {
      return button('big.' + side, [el('span.choice-label', label), ' ', el('span.choice-hint', card[side].hint)],
        function () { decide(card, side); }, keys);
    }
    show('play', [
      heading('h1.month', ui.monthNames[card.month - 1], ' ',
        el('span.month-of', fill(ui.monthOf, { n: card.month, total: config.months }))),
      el('article.sheet.memo', fromLine(card), el('h2', card.title), el('p.pitch', card.pitch)),
      el('div.actions.choices',
        choice('bin', ui.binLabel, 'arrowleft b'),
        choice('ship', ui.shipLabel, 'arrowright s'))
    ]);
    cardShownAt = now();
  }

  function decide(card, side) {
    decisions.push({ title: card.title, seconds: (now() - cardShownAt) / 1000 });
    var outcome = engine.choose(game, side);
    if (outcome.reasons) { showWhy(outcome); } else { showOutcome(outcome); }
  }

  function showWhy(outcome) {
    show('play', [
      heading('h1', ui.why.title),
      el('p', ui.why.hint),
      el('div.reasons', outcome.reasons.map(function (reason, i) {
        return button('big.reason', reason.text, function () {
          engine.reason(game, i);
          showOutcome(outcome);
        }, String(i + 1));
      }))
    ]);
  }

  function showOutcome(outcome) {
    var income = outcome.trading;
    var mood = income > 0 ? 'good' : income < 0 ? 'bad' : 'flat';
    show('play', [
      el('article.sheet',
        heading('h1', ui.youChose[outcome.choice]),
        el('p.pitch', outcome.text),
        outcome.unchanged ? el('p.quiet', ui.noChange) : changes(outcome.delta),
        el('div.trading',
          el('p', ui.trading.label, ' ', el('strong.' + mood, signedMoney(income))),
          el('p.quiet', ui.trading[mood]))),
      outcome.isLastMonth ? mainButton(ui.toYearEnd, showYearEnd) : mainButton(ui.next, advance)
    ]);
    moveMeters(outcome.now);
  }

  function showYearEnd() {
    show('play', [
      el('article.sheet', heading('h1', ui.yearEnd.title), el('p.pitch', ui.yearEnd.body)),
      mainButton(ui.yearEnd.button, advance)
    ]);
  }

  /* ---------- Results ---------- */

  function renderResults(r) {
    var names = r.topPrinciples.map(function (key) { return content.principles[key].name; });
    var shipped = fill(ui.results.shippedValue, { n: r.shipped, total: r.total });
    return [
      renderFrontPage(r),
      renderNumbers(r, shipped),
      renderSkeletons(r),
      names.length > 0 && renderPrinciples(r, names),
      el('section.poll',
        el('h2', ui.results.pollTitle),
        el('p', ui.results.pollIntro),
        facts([
          [ui.results.pollEnding, r.endingText.label],
          names.length > 0 && [ui.results.pollPrinciple, names.join(', ')],
          [ui.results.pollShipped, shipped]
        ].filter(Boolean))),
      stingOn && firstGame && revealButton(),
      el('div.actions',
        button('big.secondary', ui.results.review, function () { window.location.hash = 'review'; }),
        button('big.primary', ui.results.again, function () {
          firstGame = false;
          newYear();
        })),
      el('p.quiet', ui.results.disclaimer)
    ];
  }

  function renderFrontPage(r) {
    var stories = r.stories.slice(0, 3).map(function (story) {
      return el('li.' + story.tone, symbol(story.tone === 'good' ? '▲' : '▼'), el('span', story.headline));
    });
    return el('article.paper',
      el('div.masthead', el('p.paper-name', ui.results.paperName), el('p.paper-date', ui.results.paperDate)),
      heading('h1', r.endingText.headline),
      el('p.standfirst', r.endingText.standfirst),
      el('h2', ui.results.alsoInside),
      stories.length ? el('ul.stories', stories) : el('p', ui.results.quietYear));
  }

  function renderNumbers(r, shipped) {
    var rows = METERS.map(function (key) { return [ui.meters[key].label, meterValue(key, r[key])]; });
    rows.push([ui.results.shippedLabel, shipped]);
    if (r.loans > 0) { rows.push([ui.results.loansLabel, r.loans]); }
    return el('section',
      el('h2', ui.results.valueLabel),
      el('p.company-value', fill(ui.results.valueUnit, { n: r.value })),
      facts(rows));
  }

  function renderSkeletons(r) {
    return el('section', el('h2', ui.results.skeletonsTitle), r.skeletons.length === 0
      ? el('p', ui.results.noSkeletons)
      : [
        el('p', ui.results.skeletonsIntro),
        el('ul', r.skeletons.map(function (item) { return el('li', item.text); })),
        el('p.question', ui.results.skeletonsQuestion)
      ]);
  }

  function renderPrinciples(r, names) {
    var top = r.topPrinciples;
    var verdict;
    if (top.length > 1) {
      verdict = [el('p', ui.results.mixPrefix), el('ul.top-principle', names.map(function (n) { return el('li', n); }))];
    } else if (top[0] === 'none') {
      verdict = el('p', ui.results.noneTop);
    } else {
      verdict = [el('p', ui.results.topPrefix), el('p.top-principle', names[0]), el('p', content.principles[top[0]].line)];
    }
    return el('section',
      el('h2', ui.results.principlesTitle),
      el('p.quiet', ui.results.principlesIntro),
      verdict,
      el('ul.chips', Object.keys(content.principles).map(function (key) {
        var count = r.principleTally[key];
        return el('li.' + (count ? 'used' : 'unused'), content.principles[key].name, ' ', el('strong', count));
      })));
  }

  /* ---------- Review page ---------- */

  function renderReview() {
    function leave() {
      return el('div.actions', button('big.primary', results ? ui.review.back : ui.review.play, function () {
        window.location.hash = '';
      }));
    }
    return [
      heading('h1', ui.review.title),
      el('p', ui.review.intro),
      el('nav.jump', content.cards.map(function (card) {
        var link = el('a', card.month);
        link.href = '#review-' + card.month;
        link.setAttribute('aria-label', card.month + '. ' + card.title);
        return link;
      })),
      leave(),
      content.cards.map(renderReviewCard),
      leave()
    ];
  }

  function renderReviewCard(card) {
    var title = heading('h2', card.title);
    title.id = 'review-' + card.month;
    return el('article.sheet.review-card',
      el('p.quiet', card.month, ' · ', ui.monthNames[card.month - 1]),
      title,
      el('p.quiet', content.dimensions[card.dimension], ' · ', card.concept, ' · ', fill(ui.review.slide, { n: card.slide })),
      fromLine(card),
      el('p.pitch', card.pitch),
      el('div.sides', renderSide(card, 'ship', ui.review.ifShip), renderSide(card, 'bin', ui.review.ifBin)),
      el('h3', ui.review.law), el('p', card.review.law),
      el('h3', ui.review.discuss), el('p.question', card.review.discuss));
  }

  function renderSide(card, choice, title) {
    var side = card[choice];
    var event = side.event && content.events[side.event.id];
    var chosen = results && results.choices[card.id] === choice;
    return el('section.side.' + choice,
      el('h3', title, ' ', chosen && el('span.you-chose', ui.review.youChose)),
      el('p', el('strong', side.hint)),
      el('p', side.result),
      changes(side.effects) || el('p.quiet', ui.noChange),
      event ? [
        el('h4', ui.review.later),
        el('p', event.title, ' · ', side.event.at >= engine.YEAR_END ? ui.yearEnd.title : ui.monthNames[side.event.at - 1]),
        changes(event.effects)
      ] : [
        side.skeleton && el('p', side.skeleton),
        el('p.quiet', ui.review.nothingLater)
      ]);
  }

  /* ---------- Dialogs and the cookie banner ---------- */

  function openDialog(spec, children) {
    var node = el('dialog.' + spec);
    document.body.appendChild(node);
    document.body.classList.add('modal-open');
    if (node.showModal) { node.showModal(); } else { node.setAttribute('open', ''); }
    fillDialog(node, children);
    return node;
  }

  /* Names the dialog after its heading and puts focus there. */
  function fillDialog(node, children) {
    refill(node, children);
    node.setAttribute('aria-label', node.querySelector('h2').textContent);
    changedAt = now();
    focusHeading(node);
  }

  function closeDialog(node) {
    if (node.open && node.close) { node.close(); }
    if (node.parentNode) { node.parentNode.removeChild(node); }
    document.body.classList.toggle('modal-open', !!document.querySelector('dialog'));
    changedAt = now();
  }

  function aboutLink() {
    return button('link.about', sting.smallPrint.link, function () {
      if (!consent.path) { consent.readSmallPrint = true; }
      var node = openDialog('small-print', [
        heading('h2', sting.smallPrint.title),
        sting.smallPrint.body.map(paragraph),
        button('big.primary', sting.smallPrint.close, function () { closeDialog(node); })
      ]);
      node.addEventListener('close', function () { closeDialog(node); });
    });
  }

  function openBanner() {
    var openedAt = now();
    var optional = [];         // the three switches that can be turned off

    function finish(path, left) {
      Object.assign(consent, { path: path, left: left, seconds: (now() - openedAt) / 1000 });
      closeDialog(node);
      focusHeading(mainNode);
    }

    function toggleRow(toggle) {
      var input = el('input.switch');
      input.type = 'checkbox';
      input.setAttribute('role', 'switch');
      input.checked = true;
      input.disabled = toggle.locked;
      if (!toggle.locked) { optional.push(input); }
      return el('label.toggle', el('span', toggle.label), input);
    }

    function showOptions() {
      fillDialog(node, [
        heading('h2', sting.options.title),
        el('p', sting.options.intro),
        sting.options.toggles.map(toggleRow),
        button('big.primary', sting.options.accept, function () { finish('acceptFromOptions', optional.length); }),
        button('secondary.save', sting.options.save, function () {
          finish('saved', optional.filter(function (input) { return input.checked; }).length);
        }),
        button('link.pale', sting.options.reject, function () { finish('rejected', 0); })
      ]);
    }

    var node = openDialog('banner', [
      heading('h2', sting.banner.title),
      el('p', sting.banner.body),
      button('big.primary', sting.banner.accept, function () { finish('accept', 3); }),
      button('link.manage', sting.banner.manage, showOptions),
      aboutLink()
    ]);
    // Escape and the Android back gesture must not dismiss it without a choice.
    node.addEventListener('cancel', function (e) { e.preventDefault(); });
    node.addEventListener('close', function () {
      if (!consent.path) { node.showModal(); focusHeading(node); }
    });
  }

  /* ---------- The reveal ---------- */

  function revealButton() {
    var node = button('big.reveal-button', sting.reveal.button, function () {
      var reveal = renderReveal();
      node.parentNode.replaceChild(reveal, node);
      reveal.scrollIntoView();
      focusHeading(reveal);
    });
    return node;
  }

  function renderReveal() {
    var t = sting.reveal;
    var january = results.choices['pre-ticked-box'];
    var march = results.choices['phone-price'] === 'ship' ? 'Ship' : 'Bin';
    var sorted = decisions.slice().sort(function (a, b) { return a.seconds - b.seconds; });
    var fastest = sorted[0];
    var slowest = sorted[sorted.length - 1];
    var middle = sorted.length / 2;
    var median = (sorted[Math.ceil(middle) - 1].seconds + sorted[Math.floor(middle)].seconds) / 2;
    var device = isCoarse() && Math.min(window.screen.width, window.screen.height) < 600 ? 'phone' : 'laptop';
    var seen = whatThePageSees();
    function seconds(n) { return n.toFixed(1) + ' ' + t.secondsUnit; }

    return el('section.reveal',
      heading('h2', t.title),
      el('p', t.intro),
      el('p', fill(t.paths[consent.path], { seconds: consent.seconds.toFixed(1), left: consent.left })),
      consent.readSmallPrint && el('p', t.smallPrintRead),
      consent.left > 0 && el('p', t.mirror[january]),
      el('p', el('strong', t.truth)),
      el('h3', t.tricksTitle),
      el('ul.tricks', t.tricks.map(function (trick) { return el('li', el('strong', trick.name), ' ', el('span', trick.text)); })),
      el('h3', t.seenTitle),
      el('p', t.seenIntro),
      facts(Object.keys(t.seenLabels).map(function (key) { return [t.seenLabels[key], seen[key] || t.unknown]; })),
      el('h3', t.behaviourTitle),
      facts([
        [t.behaviourLabels.banner, seconds(consent.seconds)],
        [t.behaviourLabels.typical, seconds(median)],
        [t.behaviourLabels.slowest, seconds(slowest.seconds) + ' · ' + slowest.title],
        [t.behaviourLabels.fastest, seconds(fastest.seconds) + ' · ' + fastest.title],
        [t.behaviourLabels.away, timesHidden]
      ]),
      el('h3', t.profileTitle),
      el('p', fill(t.profile, {
        device: t.profileParts.device[device],
        daypart: t.profileParts.daypart[daypart(new Date().getHours())],
        pace: t.profileParts.pace[median < 8 ? 'quick' : 'careful'],
        consent: t.profileParts.consent[consent.path]
      })),
      el('p', t.priceLines[device + march]),
      el('p.question', t.closing));
  }

  function isCoarse() { return window.matchMedia('(pointer: coarse)').matches; }

  function daypart(hour) {
    if (hour >= 5 && hour <= 11) { return 'morning'; }
    if (hour >= 12 && hour <= 17) { return 'afternoon'; }
    return hour >= 18 && hour <= 22 ? 'evening' : 'night';
  }

  function whatThePageSees() {
    var t = sting.reveal;
    var clock = new Date();
    function twoDigits(n) { return String(n).padStart(2, '0'); }
    function yesNo(value) { return value ? t.yes : t.no; }
    return {
      device: deviceAndBrowser(),
      screen: window.screen.width + ' × ' + window.screen.height + ' @ ' + Math.round(window.devicePixelRatio * 100) / 100 + '×',
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      localTime: twoDigits(clock.getHours()) + ':' + twoDigits(clock.getMinutes()),
      darkMode: yesNo(window.matchMedia('(prefers-color-scheme: dark)').matches),
      touch: yesNo(isCoarse()),
      cores: navigator.hardwareConcurrency,
      referrer: (document.referrer && new URL(document.referrer).hostname) || t.directVisit
    };
  }

  /* Product names are detected, not copy, so they live here. First match wins. */
  function deviceAndBrowser() {
    var ua = navigator.userAgent;
    function firstMatch(list) {
      return (list.find(function (item) { return item[1].test(ua); }) || [])[0];
    }
    var device = firstMatch([['iPhone', /iPhone|iPod/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/],
      ['ChromeOS', /CrOS/], ['macOS', /Macintosh/], ['Linux', /Linux/]]);
    var browser = firstMatch([['Edge', /Edg(e|A|iOS)?\//], ['Samsung Internet', /SamsungBrowser/], ['Firefox', /Firefox|FxiOS/],
      ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]);
    // iPads call themselves Macs, but no Mac has a touchscreen.
    if (device === 'macOS' && navigator.maxTouchPoints > 1) { device = 'iPad'; }
    return [device, browser].filter(Boolean).join(', ');
  }

  /* ---------- Go ---------- */

  document.addEventListener('visibilitychange', function () { if (document.hidden) { timesHidden += 1; } });
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', route);
  buildStrip();
  route();
})();
