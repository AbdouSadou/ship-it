/*
 * Ship it? - content file.
 *
 * Every word and every number the game uses lives in this file.
 * Edit text freely. If you change any number, an effect, an event month
 * or a reason, run `node tools/check.js` afterwards: it replays all 4,096
 * possible games and confirms the balance still holds.
 *
 * Loaded as a plain script in the browser (window.SHIPIT_CONTENT)
 * and with require() in Node.
 */
(function (root, factory) {
  var content = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = content;
  } else {
    root.SHIPIT_CONTENT = content;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var config = {
    title: 'Ship it?',
    moduleLabel: 'BHO0171 E-commerce · Session 10',
    months: 12,
    // Starting position. Cash is in thousands of pounds; trust and heat run 0 to 100.
    start: { cash: 20, trust: 50, heat: 0 },
    // Monthly trading, added to cash after every decision: round(trust / divisor) - offset.
    trading: { divisor: 10, offset: 5 },
    // If cash is below zero when the next card is due, the investor tops it up to this amount.
    loan: { amount: 10 },
    // Company value in thousands of pounds:
    // cash * value.cash + trust * value.trust + heat * value.heat + loans * value.loan, never below zero.
    value: { cash: 8, trust: 6, heat: -4, loan: -150 },
    // Ending rules, checked in this order: shutdown, broke, boycott, trusted, steady.
    endingRules: { shutdownHeat: 70, brokeLoans: 1, boycottTrust: 30, trustedTrust: 65, trustedHeat: 10 },
    // Feature switches. Each can also be turned off from the URL: ?sting=0 and ?reasons=0
    stingEnabled: true,
    reasonsEnabled: true
  };

  var dimensions = {
    info: 'Information rights',
    property: 'Property rights',
    governance: 'Governance',
    welfare: 'Public safety and welfare'
  };

  var principles = {
    golden: { name: 'The Golden Rule', line: 'Do to others as you would have them do to you.' },
    universal: { name: 'Universalism', line: 'If it is not right for everyone to do it, it is not right for anyone.' },
    slope: { name: 'The Slippery Slope', line: 'If you could not keep doing it, do not start.' },
    utilitarian: { name: 'Collective Utilitarianism', line: 'Choose what does the most good for the most people.' },
    risk: { name: 'Risk Aversion', line: 'Avoid the option whose failure would cost the most.' },
    nofree: { name: 'No Free Lunch', line: 'Assume that everything valuable belongs to somebody.' },
    nyt: { name: 'The New York Times Test', line: 'Would you be comfortable seeing it on the front page?' },
    contract: { name: 'The Social Contract Rule', line: 'Would you want to live in a society run on this rule?' },
    none: { name: 'No principle', line: 'The numbers decided.' }
  };

  /*
   * Events are consequences that arrive later. A card choice schedules one with
   * { id, at }, where `at` is the month it appears in, before that month's card.
   * at: 13 means year end, after the last card.
   * severity orders the side stories on the newspaper (highest first).
   */
  var events = {
    'inbox-complaints': {
      title: 'Complaints to the regulator',
      body: 'Customers who never asked for emails from partner brands have complained to the ICO. You delete the list and write a lot of apologies.',
      effects: { cash: -3, trust: -8, heat: 8 },
      headline: 'Shop sold customers’ email addresses without asking',
      tone: 'bad',
      severity: 3
    },
    'reviews-exposed': {
      title: 'Fake reviews exposed',
      body: 'A review site spots 200 accounts that never bought anything. The reviews are deleted, a warning label goes on your page, and the CMA writes to you.',
      effects: { cash: -6, trust: -16, heat: 12 },
      headline: 'Five-star reviews were bought, not earned',
      tone: 'bad',
      severity: 4
    },
    'ghost-newsletter': {
      title: 'A “deleted” customer hears from you',
      body: 'Your newsletter lands in the inbox of someone who asked to be deleted in April. She posts the screenshot and complains to the ICO.',
      effects: { cash: 0, trust: -8, heat: 8 },
      headline: '“Deleted” customers were never deleted',
      tone: 'bad',
      severity: 3
    },
    'solicitors-letter': {
      title: 'A solicitor’s letter',
      body: 'The rival’s lawyers demand that you stop using their name and pay their costs. You stop. Most of the extra sales are already in the bank.',
      effects: { cash: -3, trust: 0, heat: 2 },
      headline: 'Shop told to stop trading on rival’s name',
      tone: 'bad',
      severity: 1
    },
    'cma-drip': {
      title: 'The CMA comes calling',
      body: 'Fees that only appear at checkout are banned. The regulator orders a refund for every customer who paid the handling fee, and adds a penalty.',
      effects: { cash: -14, trust: -6, heat: 10 },
      headline: 'Watchdog orders refunds over hidden fees',
      tone: 'bad',
      severity: 4
    },
    'parents-complain': {
      title: 'Parents complain',
      body: 'A local paper reports on a 14-year-old who spent £175 chasing the trainers. Your lawyer says the promotion was within the rules. The comments are not kind.',
      effects: { cash: 0, trust: -7, heat: 0 },
      headline: 'Parents angry at trainer “lottery” for teens',
      tone: 'bad',
      severity: 2
    },
    'takedown': {
      title: 'A takedown and an invoice',
      body: 'The record label has the video removed and bills you for unlicensed commercial use. It costs more than the licence would have.',
      effects: { cash: -7, trust: 0, heat: 3 },
      headline: 'Label bills shop for unlicensed hit song',
      tone: 'bad',
      severity: 2
    },
    'credit-for-honesty': {
      title: 'Credit for honesty',
      body: 'A consumer site names you in a piece about firms that handled a data error well. Customers quote your email approvingly.',
      effects: { cash: 0, trust: 10, heat: 0 },
      headline: 'Shop praised for owning up to data error',
      tone: 'good',
      severity: 3
    },
    'breach-exposed': {
      title: 'The breach comes out',
      body: 'A security researcher publishes what he found in October, and the dates show that you knew. The story is the silence, not the mistake.',
      effects: { cash: -5, trust: -20, heat: 15 },
      headline: 'Shop hid data breach from 3,000 customers',
      tone: 'bad',
      severity: 5
    },
    'test-purchase': {
      title: 'A test purchase',
      body: 'Trading Standards send a 15-year-old volunteer to your site. She ticks the box and the vapes arrive two days later. A week after that, so does their letter.',
      effects: { cash: -8, trust: -12, heat: 12 },
      headline: 'Shop sold vapes to 15-year-old in sting',
      tone: 'bad',
      severity: 4
    }
  };

  /*
   * The deck. One card per month, played in this order by everyone.
   *
   * ship / bin   the two choices. `hint` is the short label under the button.
   * effects      applied the moment the choice is made.
   * event        optional consequence, scheduled for month `at` (13 = year end).
   * skeleton     optional. Set on a choice that is questionable and never comes out.
   *              Listed on the results screen under "What you got away with".
   * reasons      optional. Exactly three one-tap reasons, each tied to a principle key.
   * careful      the cautious choice, used only by tools/check.js. null = no cautious side.
   * review       shown on the review page for the class debrief.
   */
  var cards = [
    {
      id: 'pre-ticked-box',
      month: 1,
      dimension: 'info',
      concept: 'Informed consent',
      slide: 14,
      from: { name: 'Maya', role: 'Marketing' },
      title: 'The pre-ticked box',
      pitch: 'At checkout there is a box: “Send me offers from you and your partner brands.” If we tick it for people, sign-ups go from 8% to 70%, and partners pay us £2 a name. Hardly anyone unticks it.',
      careful: 'bin',
      ship: {
        hint: 'Pre-tick it',
        effects: { cash: 6, trust: 0, heat: 8 },
        result: 'The mailing list balloons. Partner brands pay for every name.',
        event: { id: 'inbox-complaints', at: 5 },
        reasons: [
          { text: 'More sign-ups keep the shop alive, and most people won’t mind.', principle: 'utilitarian' },
          { text: 'Every shop does it. It’s how checkout works.', principle: 'none' },
          { text: 'It’s one small box. Nobody will notice.', principle: 'none' }
        ]
      },
      bin: {
        hint: 'Leave it empty',
        effects: { cash: 0, trust: 2, heat: 0 },
        result: 'The box stays empty. The list grows slowly, with people who asked to be on it.',
        reasons: [
          { text: 'I’d hate to be signed up without being asked.', principle: 'golden' },
          { text: 'If every shop did this, a tick would mean nothing.', principle: 'universal' },
          { text: 'A complaint to the regulator isn’t worth it.', principle: 'risk' }
        ]
      },
      review: {
        law: 'Consent has to be an active choice. UK GDPR bans pre-ticked opt-in boxes, and consent to pass details to other companies must name them.',
        discuss: 'Most customers never noticed the box. Does consent you did not notice giving count?'
      }
    },
    {
      id: 'five-stars',
      month: 2,
      dimension: 'governance',
      concept: 'Misleading information',
      slide: 6,
      from: { name: 'Callum', role: 'Growth' },
      title: 'Five stars, guaranteed',
      pitch: 'Our product pages look empty next to the big players. An agency will post 200 five-star reviews for £300. Every rival is doing it.',
      careful: 'bin',
      ship: {
        hint: 'Buy the reviews',
        effects: { cash: 7, trust: 4, heat: 10 },
        result: 'The pages fill with praise. More visitors buy.',
        event: { id: 'reviews-exposed', at: 7 }
      },
      bin: {
        hint: 'Ask real customers',
        effects: { cash: 0, trust: 1, heat: 0 },
        result: 'You email real customers and ask for honest reviews. A few trickle in, not all of them kind.'
      },
      review: {
        law: 'Fake reviews have been a banned practice in the UK since 6 April 2025. The CMA can fine a business up to 10% of its global turnover without going to court.',
        discuss: 'If every shop buys its reviews, what is a review worth?'
      }
    },
    {
      id: 'phone-price',
      month: 3,
      dimension: 'info',
      concept: 'Profiling and price discrimination',
      slide: 17,
      from: { name: 'Priya', role: 'Data' },
      title: 'The phone price',
      pitch: 'People shopping on a phone are in a hurry. Show phone visitors prices 8% higher than laptop visitors. Nobody compares screens.',
      careful: 'bin',
      ship: {
        hint: 'Charge phones more',
        effects: { cash: 8, trust: 0, heat: 2 },
        result: 'Margins rise. Nobody says a word.',
        skeleton: 'You charged phone shoppers 8% more than laptop shoppers all year.',
        reasons: [
          { text: 'Laptop shoppers get a better deal. Overall it evens out.', principle: 'utilitarian' },
          { text: 'Nobody will ever know.', principle: 'none' },
          { text: 'Prices change all the time. It’s just business.', principle: 'none' }
        ]
      },
      bin: {
        hint: 'One price for all',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'One price for everyone. Priya shrugs and closes the spreadsheet.',
        reasons: [
          { text: 'How would this look as a headline?', principle: 'nyt' },
          { text: 'I wouldn’t want to pay more because of my phone.', principle: 'golden' },
          { text: 'First phones. Then postcodes, then names. Where does it stop?', principle: 'slope' }
        ]
      },
      review: {
        law: 'Personalised pricing is not unlawful in itself in the UK, but hiding it can be a misleading omission. Government research in November 2026 found one taxi platform charging smartphone users 9% more than laptop users.',
        discuss: 'Nobody found out. Does that make it acceptable?'
      }
    },
    {
      id: 'delete-me',
      month: 4,
      dimension: 'info',
      concept: 'The right to be forgotten',
      slide: 14,
      from: { name: 'Sam', role: 'Developer' },
      title: 'Delete me',
      pitch: '120 customers have asked us to delete their data. Doing it properly, across the backups and the email tool, takes two weeks of my time. Shall I do it? The quick fix is to mark them “inactive” and move on.',
      careful: 'ship',
      ship: {
        hint: 'Delete properly',
        effects: { cash: -6, trust: 5, heat: 0 },
        result: 'Two weeks of work. 120 people are really gone from your systems, and each gets an email saying so.'
      },
      bin: {
        hint: 'Mark as inactive',
        effects: { cash: 0, trust: 0, heat: 8 },
        result: 'Sam flags 120 accounts as “inactive”. The data stays where it was.',
        event: { id: 'ghost-newsletter', at: 9 }
      },
      review: {
        law: 'People can ask for their personal data to be erased. The right is not absolute, but where it applies an organisation normally has one month to act.',
        discuss: 'Responsibility is imposed. Accountability is accepted. Which one was Sam offering you?'
      }
    },
    {
      id: 'their-name',
      month: 5,
      dimension: 'property',
      concept: 'Trade marks: keywording and metatagging',
      slide: 30,
      from: { name: 'Callum', role: 'Growth' },
      title: 'Their name, our ad',
      pitch: 'Shoppers search for our biggest rival by name. Put that name in our ad headlines and in our hidden page keywords, and those shoppers land on us instead.',
      careful: 'bin',
      ship: {
        hint: 'Use their name',
        effects: { cash: 6, trust: 0, heat: 6 },
        result: 'Traffic jumps. Some visitors seem to think you are the other shop.',
        event: { id: 'solicitors-letter', at: 8 }
      },
      bin: {
        hint: 'Use our own name',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'The ads keep your own name on them. Growth stays slow.'
      },
      review: {
        law: 'Bidding on a rival’s name as a search keyword is not unlawful in itself. It becomes trade mark infringement when a reasonably observant shopper could think the advert comes from the rival.',
        discuss: 'You kept most of the money. Was the solicitor’s letter a punishment or a price?'
      }
    },
    {
      id: 'finish-line-fees',
      month: 6,
      dimension: 'governance',
      concept: 'Who regulates online selling',
      slide: 33,
      from: { name: 'Maya', role: 'Marketing' },
      title: 'Fees at the finish line',
      pitch: 'Advertise the trainers at £49.99, then add a £4.95 “handling fee” on the last screen. Our headline price would beat every rival on the comparison sites.',
      careful: 'bin',
      ship: {
        hint: 'Add the late fee',
        effects: { cash: 8, trust: -3, heat: 12 },
        result: 'You top the comparison sites. A few customers grumble at checkout, and pay anyway.',
        event: { id: 'cma-drip', at: 10 }
      },
      bin: {
        hint: 'Show the full price',
        effects: { cash: 0, trust: 2, heat: 0 },
        result: 'The price on the page is the price at the till: £54.94. You sit mid-table on the comparison sites.'
      },
      review: {
        law: 'Since April 2025 UK law has required unavoidable fees to be in the headline price. In April 2026 the CMA fined the AA £4.2 million over a £3 booking fee left out of its driving schools’ upfront prices.',
        discuss: 'Rivals were doing the same thing. Does that change anything?'
      }
    },
    {
      id: 'new-hire-gift',
      month: 7,
      dimension: 'property',
      concept: 'Trade secrets',
      slide: 31,
      from: { name: 'Tom', role: 'Buyer, joined last month from your biggest rival' },
      title: 'A gift from the new hire',
      pitch: 'I kept my old employer’s supplier price list. With it we can undercut them on every line. They will never know where we got our numbers.',
      careful: 'bin',
      ship: {
        hint: 'Use the list',
        effects: { cash: 9, trust: 0, heat: 4 },
        result: 'You undercut the rival across the range. Sales climb all year.',
        skeleton: 'You used a rival’s confidential supplier price list.',
        reasons: [
          { text: 'Lower prices are good for our customers.', principle: 'utilitarian' },
          { text: 'Tom brought it. We didn’t steal anything.', principle: 'none' },
          { text: 'They will never be able to prove it.', principle: 'none' }
        ]
      },
      bin: {
        hint: 'Shred the list',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'The list goes in the shredder. Tom looks surprised, then a little relieved.',
        reasons: [
          { text: 'That list belongs to someone, and it isn’t us.', principle: 'nofree' },
          { text: 'If we use theirs, we can’t complain when someone uses ours.', principle: 'contract' },
          { text: 'If this came out, no supplier would trust us again.', principle: 'nyt' }
        ]
      },
      review: {
        law: 'A supplier price list can be a trade secret: it is secret, valuable because it is secret, and kept secret by its owner. Using it invites an injunction and a claim for damages.',
        discuss: 'No Free Lunch says everything valuable belongs to somebody. Who did this belong to?'
      }
    },
    {
      id: 'mystery-box',
      month: 8,
      dimension: 'welfare',
      concept: 'Gambling and young customers',
      slide: 35,
      from: { name: 'Maya', role: 'Marketing' },
      title: 'The mystery box',
      pitch: 'A £25 mystery box. Every box holds £25 of last season’s stock. One box in 200 also holds trainers worth £300. Teenagers on TikTok will go wild for it.',
      careful: 'bin',
      ship: {
        hint: 'Sell the boxes',
        effects: { cash: 9, trust: -2, heat: 3 },
        result: 'The boxes sell out in a weekend. Unboxing videos are everywhere, most of them showing last season’s hoodies.',
        event: { id: 'parents-complain', at: 11 },
        reasons: [
          { text: 'People enjoy it, and every box has something in it.', principle: 'utilitarian' },
          { text: 'It’s legal. That’s enough.', principle: 'none' },
          { text: 'If we don’t sell it, someone else will.', principle: 'none' }
        ]
      },
      bin: {
        hint: 'No mystery box',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'No mystery box. Maya says you have no sense of fun.',
        reasons: [
          { text: 'Would I want my 14-year-old cousin buying these?', principle: 'golden' },
          { text: 'Today a mystery box. Next year, a casino for kids.', principle: 'slope' },
          { text: 'I wouldn’t want every shop to sell this way.', principle: 'universal' }
        ]
      },
      review: {
        law: 'A prize draw that comes with a product sold at its normal price is generally lawful. Charging for the chance itself can make it an illegal lottery. The ethical question does not wait for the law.',
        discuss: 'It was legal and it made money. Who paid for it?'
      }
    },
    {
      id: 'soundtrack',
      month: 9,
      dimension: 'property',
      concept: 'Copyright',
      slide: 25,
      from: { name: 'Maya', role: 'Marketing' },
      title: 'The soundtrack',
      pitch: 'Our launch video needs the song everyone is using right now. A licence costs £4,000 and takes weeks. We are tiny. Just use it.',
      careful: 'bin',
      ship: {
        hint: 'Use the song',
        effects: { cash: 5, trust: 0, heat: 5 },
        result: 'The video takes off. For now.',
        event: { id: 'takedown', at: 11 },
        reasons: [
          { text: 'The artist gets free exposure. Everyone wins.', principle: 'utilitarian' },
          { text: 'We’re tiny. Nobody sues a shop our size.', principle: 'none' },
          { text: 'Everyone online is using that song.', principle: 'none' }
        ]
      },
      bin: {
        hint: 'Use a licensed track',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'You use a track from a licensed library. The video does fine, not great.',
        reasons: [
          { text: 'Somebody wrote that song. It’s their living.', principle: 'nofree' },
          { text: 'If we take their music, others can take our photos.', principle: 'contract' },
          { text: 'If every brand did this, nobody would be paid for music.', principle: 'universal' }
        ]
      },
      review: {
        law: 'Using a song in an advert needs a licence from its rights holders. UK law has no general fair use test: its “fair dealing” exceptions cover listed purposes such as criticism, news reporting, teaching and parody, and an advert’s soundtrack is not one of them.',
        discuss: 'Run the fair use factors from the lecture. Does this use pass any of them?'
      }
    },
    {
      id: 'tell-them',
      month: 10,
      dimension: 'info',
      concept: 'Security, liability and accountability',
      slide: 9,
      from: { name: 'Sam', role: 'Developer' },
      title: 'Tell them?',
      pitch: 'Bad news. A database setting left 3,000 customers’ names, addresses and orders open for a week. I have fixed it, and I can’t see that anyone took anything. Do we tell the customers and the ICO? It will cost us.',
      careful: 'ship',
      ship: {
        hint: 'Tell everyone',
        effects: { cash: -4, trust: -6, heat: -3 },
        result: 'You email all 3,000 customers and report it to the ICO. Some are angry. Support is swamped for a week.',
        event: { id: 'credit-for-honesty', at: 13 },
        reasons: [
          { text: 'If my address had been exposed, I’d want to know.', principle: 'golden' },
          { text: 'Better they hear it from us than from a journalist.', principle: 'nyt' },
          { text: 'Hide this one, and the next cover-up gets easier.', principle: 'slope' }
        ]
      },
      bin: {
        hint: 'Say nothing',
        effects: { cash: 0, trust: 0, heat: 10 },
        result: 'The setting is fixed. Nothing is said. Sam avoids your eye in the kitchen.',
        event: { id: 'breach-exposed', at: 13 },
        reasons: [
          { text: 'No harm was found. Telling 3,000 people only causes worry.', principle: 'utilitarian' },
          { text: 'Announcing it could sink the company. Too dangerous.', principle: 'risk' },
          { text: 'It’s fixed. There’s nothing to tell.', principle: 'none' }
        ]
      },
      review: {
        law: 'A breach that is likely to put people at risk must be reported to the ICO, where feasible within 72 hours. If the risk is high, the people affected must be told too.',
        discuss: 'The same mistake produced two very different stories. What made the difference?'
      }
    },
    {
      id: 'proof-of-age',
      month: 11,
      dimension: 'welfare',
      concept: 'Protecting children',
      slide: 35,
      from: { name: 'Sam', role: 'Developer' },
      title: 'Proof of age',
      pitch: 'The vape range you inherited still checks age with a tick-box: “I am over 18.” A real ID check costs money, and one buyer in five gives up at that step. Shall I build it?',
      careful: 'ship',
      ship: {
        hint: 'Build the ID check',
        effects: { cash: -6, trust: 3, heat: -4 },
        result: 'Buyers now have to prove their age. Vape sales dip. You sleep better.'
      },
      bin: {
        hint: 'Keep the tick-box',
        effects: { cash: 3, trust: 0, heat: 10 },
        result: 'The tick-box stays. Vape sales stay strong.',
        event: { id: 'test-purchase', at: 13 }
      },
      review: {
        law: 'Selling vapes to under-18s is illegal, and Trading Standards guidance says a tick-box is unlikely to count as due diligence. From 1 January 2027 it is also illegal to sell tobacco to anyone born on or after 1 January 2009.',
        discuss: 'A real ID check means holding more personal data. Which matters more here, privacy or protection?'
      }
    },
    {
      id: 'police-request',
      month: 12,
      dimension: 'governance',
      concept: 'Due process',
      slide: 9,
      from: { name: 'Priya', role: 'Data' },
      title: 'The police request',
      pitch: 'A police officer has emailed asking for one customer’s address and full order history, “to assist an investigation”. No court order is attached. Do we send it today?',
      careful: null,
      ship: {
        hint: 'Send it today',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'You send the file. The officer says thanks. You never hear what it was about.',
        reasons: [
          { text: 'Helping to catch a criminal protects everyone.', principle: 'utilitarian' },
          { text: 'If I were the victim, I’d want shops to help.', principle: 'golden' },
          { text: '“Shop refused to help police” is a terrible headline.', principle: 'nyt' }
        ]
      },
      bin: {
        hint: 'Ask for a court order',
        effects: { cash: 0, trust: 0, heat: 0 },
        result: 'You ask for a court order. Two weeks later one arrives, and you comply.',
        reasons: [
          { text: 'Hand it over once, and we’ll hand it over every time.', principle: 'slope' },
          { text: 'Data rules only work if everyone follows the process.', principle: 'universal' },
          { text: 'I want to live where police need a warrant for my data.', principle: 'contract' }
        ]
      },
      review: {
        law: 'Data protection law lets a business share personal data with the police when that is necessary, and leaves the decision to the business. With a warrant or court order, it must hand the data over.',
        discuss: 'Both answers protect something. What does each one protect?'
      }
    }
  ];

  var endings = {
    shutdown: {
      label: 'Under investigation',
      headline: 'Regulators move in on trainer start-up',
      standfirst: 'Year one ends with investigations on several fronts, and a shop that may not see year two.'
    },
    broke: {
      label: 'Out of cash',
      headline: 'Trainer shop runs out of road',
      standfirst: 'An emergency loan kept the lights on. The investors now own most of the company.'
    },
    boycott: {
      label: 'Customers gone',
      headline: 'Customers walk away from online trainer shop',
      standfirst: 'Sales collapse after a year of stories that shoppers did not forgive.'
    },
    trusted: {
      label: 'Most trusted',
      headline: 'Small shop, big reputation',
      standfirst: 'A Huddersfield trainer start-up ends its first year as the one that customers recommend.'
    },
    steady: {
      label: 'Still standing',
      headline: 'Trainer start-up survives bumpy first year',
      standfirst: 'Some good calls, some bad ones, and a business that lives to trade another year.'
    }
  };

  var sting = {
    banner: {
      title: 'We value your privacy',
      body: 'We and our 214 partners use cookies and similar technologies to personalise your experience, measure performance and show you relevant content. By choosing “Accept all and play” you agree to this.',
      accept: 'Accept all and play',
      manage: 'Manage options'
    },
    options: {
      title: 'Your privacy choices',
      intro: 'Choose what you are happy to share.',
      toggles: [
        { id: 'necessary', label: 'Strictly necessary', locked: true },
        { id: 'analytics', label: 'Performance and analytics', locked: false },
        { id: 'personalise', label: 'Personalised content and difficulty', locked: false },
        { id: 'partners', label: 'Share play data with our partners', locked: false }
      ],
      accept: 'Accept all and play',
      save: 'Save my choices',
      reject: 'Continue without accepting (limited experience)'
    },
    smallPrint: {
      link: 'About this game',
      title: 'About this game',
      body: [
        'Ship it? is a teaching game for a lecture on ethics in e-commerce.',
        'The cookie banner is part of the game. There are no cookies and no partners.',
        'This page stores nothing on your device and sends nothing anywhere. It makes no network requests once it has loaded.'
      ],
      close: 'Close'
    },
    reveal: {
      button: 'One more thing',
      title: 'One more thing',
      intro: 'Before the game started you met a cookie banner. It was part of the game.',
      // {seconds} = time spent on the banner. {left} = optional switches left on (0 to 3).
      paths: {
        accept: 'You tapped “Accept all and play” after {seconds} seconds. That agreed to analytics, personalisation and sharing your play data with 214 partners.',
        acceptFromOptions: 'You opened the options, then tapped “Accept all and play” anyway, after {seconds} seconds.',
        saved: 'You opened the options and saved your choices after {seconds} seconds, with {left} of the 3 pre-ticked switches still on.',
        rejected: 'You found the pale link and continued without accepting, after {seconds} seconds. Hardly anyone does.'
      },
      smallPrintRead: 'You also opened “About this game” first, so you knew. Almost nobody reads the small print.',
      truth: 'There are no partners and no cookies. Nothing you did here was stored or sent. This page makes no network requests once it has loaded, and you can check that for yourself.',
      // Shown only if the player ended up with at least one optional switch on.
      mirror: {
        ship: 'In January you pre-ticked a box for your customers. A minute earlier, the same trick had worked on you.',
        bin: 'In January you refused to pre-tick a box for your customers. A minute earlier, you had accepted pre-ticked boxes yourself.'
      },
      tricksTitle: 'The tricks that banner used',
      tricks: [
        { name: 'Visual hierarchy', text: 'One large coloured button to agree. One small grey link to do anything else.' },
        { name: 'Pre-ticked options', text: 'Every optional switch was already on.' },
        { name: 'Buried refusal', text: 'The only way to refuse was a pale link at the bottom of a second screen, worded as a loss: “limited experience”.' },
        { name: 'Vague partners', text: '“214 partners” that you could not see or choose between.' }
      ],
      seenTitle: 'What this page could see without asking',
      seenIntro: 'Any website can read these the moment you arrive. This one only shows them to you.',
      seenLabels: {
        device: 'Device and browser',
        screen: 'Screen size',
        language: 'Language',
        timezone: 'Time zone',
        localTime: 'Your local time',
        darkMode: 'Dark mode',
        touch: 'Touchscreen',
        cores: 'Processor cores',
        referrer: 'Where you came from'
      },
      yes: 'Yes',
      no: 'No',
      unknown: 'Not available',
      directVisit: 'A direct visit or a QR code',
      behaviourTitle: 'What it learned by watching you play',
      behaviourLabels: {
        banner: 'Time on the cookie banner',
        typical: 'Typical decision time',
        slowest: 'Longest hesitation',
        fastest: 'Fastest decision',
        away: 'Times you left the page'
      },
      secondsUnit: 'seconds',
      profileTitle: 'What a profiler would do with that',
      // {device} {daypart} {pace} {consent} come from profileParts below.
      profile: 'A data broker would file you as: {device} user, {daypart} shopper, {pace} decider, {consent}.',
      profileParts: {
        // phone = touchscreen with a short side under 600 CSS pixels; everything else counts as "laptop"
        device: { phone: 'phone', laptop: 'laptop, desktop or tablet' },
        daypart: { morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'late-night' },
        // quick = typical decision time under 8 seconds
        pace: { quick: 'quick', careful: 'careful' },
        consent: {
          accept: 'accepts the defaults',
          acceptFromOptions: 'looks at the options, accepts anyway',
          saved: 'adjusts the settings',
          rejected: 'refuses tracking'
        }
      },
      // Ties the profile back to the March card (id: phone-price).
      priceLines: {
        phoneShip: 'Remember March? You are on a phone. Under your own pricing policy, you would pay 8% more.',
        phoneBin: 'Remember March? You are on a phone. You turned that pricing policy down. Other shops might not.',
        laptopShip: 'Remember March? You are not on a phone, so under your own pricing policy you would get the lower price. This time.',
        laptopBin: 'Remember March? You turned that pricing policy down. Other shops might not.'
      },
      closing: 'That was informed consent, clickstream data and profiling. They are the next part of the lecture.'
    }
  };

  var ui = {
    start: {
      premise: [
        'You have just taken over as CEO of a small online shop in Huddersfield. It sells trainers and streetwear to 16-to-25s.',
        'Each month a colleague brings you a proposal. Ship it or bin it. Twelve months, twelve decisions, then the papers have their say.'
      ],
      how: [
        'Cash pays the bills. If it runs out, your investor steps in.',
        'Trust is what customers think of you. It decides how much you sell each month.',
        'Heat is attention from regulators and lawyers. You want it low.'
      ],
      button: 'Start your first year'
    },
    monthNames: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    monthOf: 'Month {n} of {total}',
    meters: {
      cash: { label: 'Cash', hint: 'Money in the bank' },
      trust: { label: 'Trust', hint: 'What customers think of you' },
      heat: { label: 'Heat', hint: 'Regulators and lawyers' }
    },
    cashUnit: '£{n}k',
    shipLabel: 'Ship it',
    binLabel: 'Bin it',
    fromLabel: 'From',
    youChose: { ship: 'You shipped it', bin: 'You binned it' },
    why: { title: 'Why?', hint: 'Tap the reason closest to yours.' },
    trading: {
      label: 'This month’s trading',
      good: 'Customers keep coming back.',
      flat: 'Sales just cover the bills.',
      bad: 'Sales are not covering the bills.'
    },
    noChange: 'No change. Some decisions never show up in the numbers.',
    next: 'Next month',
    toYearEnd: 'To year end',
    news: { label: 'News', button: 'Continue' },
    loan: {
      title: 'Emergency loan',
      body: 'The bank account is empty. Your investor covers the gap and takes a bigger share of the company.',
      button: 'Continue'
    },
    yearEnd: { title: 'Year end', body: 'Twelve months done. Time to see what the papers make of it.', button: 'Read the front page' },
    results: {
      paperName: 'The Checkout Chronicle',
      paperDate: '31 December',
      alsoInside: 'Also in today’s paper',
      quietYear: 'A quiet year for a local trainer shop',
      valueLabel: 'Company value',
      valueUnit: '£{n}k',
      shippedLabel: 'Proposals shipped',
      shippedValue: '{n} of {total}',
      loansLabel: 'Emergency loans',
      skeletonsTitle: 'What you got away with',
      skeletonsIntro: 'The paper never found out about these.',
      skeletonsQuestion: 'Nobody found out. Was it right?',
      noSkeletons: 'Nothing. There is nothing waiting to be found out.',
      principlesTitle: 'How you reasoned',
      principlesIntro: 'Based on the reasons you tapped.',
      topPrefix: 'You reasoned most like',
      mixPrefix: 'You reasoned like a mix of',
      noneTop: 'Most of your reasons were about the numbers, not a principle.',
      pollTitle: 'For the class poll',
      pollIntro: 'Have these ready when your lecturer asks.',
      pollEnding: 'Your ending',
      pollPrinciple: 'Your top principle',
      pollShipped: 'You shipped',
      review: 'Review all 12 decisions',
      again: 'Play again',
      disclaimer: 'A teaching game. The company and its staff are invented. The legal notes are simplified and are not legal advice.'
    },
    review: {
      title: 'All twelve decisions',
      intro: 'Every player saw the same twelve cards in the same order.',
      youChose: 'You chose',
      ifShip: 'If shipped',
      ifBin: 'If binned',
      later: 'Later',
      nothingLater: 'Nothing else ever happens.',
      law: 'UK note',
      discuss: 'Discuss',
      slide: 'Lecture slide {n}',
      back: 'Back to my results',
      play: 'Play the game'
    },
    // Shown on the results and review screens only, never before the reveal.
    footerTruth: 'Nothing on this page is stored or sent.'
  };

  return {
    config: config,
    dimensions: dimensions,
    principles: principles,
    events: events,
    cards: cards,
    endings: endings,
    sting: sting,
    ui: ui
  };
});
