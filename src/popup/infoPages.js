// infoPages.js — the HOW TO PLAY text. Each page is one section of the
// scrolling rules; the left menu jumps to it. A block is either
//   { title?, desc }  a paragraph (desc may be a function, called each time
//                     the popup is built, for values the server sends)
//   { rows: [...] }   a table of { textures: [icons], layers?, large?, wild?,
//                     label, desc } (large: a symbol picture, filling the
//                     icon column; wild: shows the Question tile)
//   { paytable: PAYTABLE }  the symbols' pays, at the bet in play
//   { paylines: PAYLINES }  every payline as a numbered 5 x 3 diagram
//   { image: { texture, layers?, texts?, width } }  a picture of a HUD piece

import { autoplayRoundChoices } from "../config/autoplayConfig";
import { Database } from "../Database.js";
import { formatMoney } from "../betPanel.js";
import { PAYLINES } from "../config/paylines.js";

// ── VALUES THE GAME ITSELF CAN'T TELL US ────────────────────────────────
export const INFO_VALUES = {
  rtp: "95.97%",
  scatterReels: "reels 1, 2 and 3",
  scattersNeeded: 3,
  freeSpinsAwarded: 10,
  rulesDate: "06-11-2026",
  gameVersion: "0.0.1",
};

// what each symbol pays, as a multiple of the bet, by how many are on the line
export const PAYTABLE = {
  A: { 3: 2.5, 4: 12.5, 5: 125 },
  B: { 3: 1, 4: 5, 5: 50 },
  C: { 3: 0.75, 4: 2.5, 5: 25 },
  D: { 3: 0.5, 4: 1.25, 5: 10 },
  E: { 3: 0.25, 4: 1, 5: 5 },
  F: { 3: 0.2, 4: 0.75, 5: 3.75 },
  G: { 3: 0.15, 4: 0.5, 5: 2.5 },
};

// the round choices the autoplay popup offers, e.g. "10, 20, 30, 50 or 100"
// (read when the rules are built: the range comes from /init)
const autoplayRounds = () => {
  const choices = autoplayRoundChoices(Database.minAutoCount, Database.maxAutoCount);
  return choices.length > 1
    ? `${choices.slice(0, -1).join(", ")} or ${choices[choices.length - 1]}`
    : String(choices[0]);
};

// Unfinished game rounds: shown under Technical Information (QA #19: the
// design's menu has no item of its own for it)
const PAGES_UNFINISHED_BLOCKS = [
  {
    title: "Unfinished Game Rounds",
    desc: "If you leave during a round, it is waiting for you when you come back. A base game round is played out without taking a new bet, and free spins carry on from where they stopped, at the bet they were won on.",
  },
  { desc: "If a spin fails, your bet for that spin is returned to your balance." },
];

// the pages; INFO_PAGES (end of file) puts them in the design's order
const PAGES = {
  gameBasics: {
    menuTitle: "Game Basic",
    title: "Game Basic",
    blocks: [
      { image: { texture: "logo.png", width: 520 } },
      {
        desc: "Mayan Quest is played on 5 reels and 3 rows with 20 paylines. All 20 lines are always in play, so the only thing you choose is your bet.",
      },
      {
        desc: "Set your bet and press SPIN. When the reels stop, the numbered badges beside the board light up to show which paylines won.",
      },
      // the board picture (public/assets/sprites/background/frame.png)
      // centred under the text, smaller than the column (as in the reference)
      { image: { texture: "infoFrame", fraction: 0.75, center: true, gapAbove: 10 } },
    ],
  },

  // QA #19: the design's "Avalanche Feature" page, in place of Tumbling Wins
  // (written for this game; without the reference game's trademark sign)
  avalanche: {
    menuTitle: "Avalanche Feature",
    title: "Avalanche Feature",
    blocks: [
      {
        desc: "Every win sets off an avalanche: the symbols of the winning lines crumble away and new symbols fall into the empty spaces. The board is then checked for wins again, and the avalanches carry on until a board has no more wins.",
      },
      {
        title: "Win multiplier",
        desc: "The MULTIPLIER bar above the reels shows the multiplier on the win. It steps up with each avalanche that wins again: x1, x2, x3, then x5 in the base game, and x3, x6, x9, then x15 in free spins. x5 and x15 are the highest.",
      },
      {
        desc: "When the avalanches end, the multiplier goes back to x1 for the next round (x3 in free spins).",
      },
    ],
  },

  wildSymbols: {
    menuTitle: "Wild Symbols",
    title: "Wild Symbols",
    blocks: [
      {
        rows: [
          {
            textures: ["8.png"],
            wild: true,
            large: true,
            label: "WILD",
            desc: "The question mark tile is the wild. It stands in for other symbols to help complete a winning line, and when a winning line uses it, it flips over to show that line's symbol.",
          },
        ],
      },
    ],
  },

  freeSpins: {
    menuTitle: "Free Falls",
    title: "Free Falls",
    blocks: [
      {
        rows: [
          {
            textures: ["2.png"],
            large: true,
            label: "SCATTER",
            desc: `Land ${INFO_VALUES.scattersNeeded} scatter symbols on ${INFO_VALUES.scatterReels} to win ${INFO_VALUES.freeSpinsAwarded} Free Falls (free spins). The feature starts once the round that won it has finished, including all of its avalanches.`,
          },
        ],
      },
      {
        title: "During Free Falls",
        desc: "Free spins cost nothing and are played at the bet of the round that won them. They play by themselves, one after another, and a counter shows your progress. Autoplay and the spin speed can't be changed until the feature ends.",
      },
      {
        desc: "The multiplier is higher here: it starts at x3 and moves up to x6, x9 and x15 with each avalanche.",
      },
      {
        desc: "If more free spins are awarded during the feature, they are added to the spins you have left. When the last one has played, your total free spin win is shown and the base game returns.",
      },
    ],
  },

  paytable: {
    menuTitle: "Paytable",
    title: "Paytable",
    blocks: [
      {
        desc: "These are the amounts each symbol pays at your current bet. They change when you change your bet.",
      },
      { paytable: PAYTABLE },
      // QA #19: the pay mechanic and the 20 lines, as in the design's reference
      { title: "Pay Mechanic", desc: "The game has 20 fixed paylines, always all in play:" },
      { paylines: PAYLINES },
      {
        desc: "A line wins when matching symbols run along it from the leftmost reel to the right, on adjacent reels with no gaps. Only the highest win on each line is paid, and wins on different lines are added together.",
      },
      {
        desc: "Malfunction voids all pays and plays.",
      },
    ],
  },

  autoplay: {
    menuTitle: "Autoplay",
    title: "Autoplay",
    blocks: [
      {
        desc: () =>
          `Autoplay repeats your current bet for a number of rounds. Set your bet, press the autoplay button, then pick ${autoplayRounds()} rounds. The popup shows the bet per round, and play starts as soon as you choose.`,
      },
      {
        desc: "While it runs, the autoplay button shows how many rounds are left and SPIN turns into STOP. Press STOP to stop it. The round in progress still finishes first.",
      },
      {
        title: "Autoplay also stops when",
        desc: "• all the rounds you chose have been played\n• your balance can't cover the next bet\n• a spin fails\n\nFree spins won during autoplay pause it: the rounds left carry on once the free spins are over. Round counts that cost more than your balance cannot be chosen.",
      },
    ],
  },

  betting: {
    menuTitle: "Betting",
    title: "Betting",
    blocks: [
      {
        desc: "To play, you need enough funds to cover your bet. Your current funds are shown in the BALANCE box, and what the current round has won so far in the WIN box.",
      },
      {
        desc: "To start playing, first set your bet: press + to raise it or - to lower it, one step at a time. The amount in the middle is your bet for each spin.",
      },
      {
        // the BET panel as the HUD draws it (betPanel.js / uiConfig betPanel)
        image: {
          texture: "add-remove-bg.png",
          width: 330,
          layers: [
            { texture: "add-remove.png", x: -242, y: -5, scale: 0.94 },
            { texture: "add.png", x: 242, y: -5, scale: 0.94 },
          ],
          texts: [
            { text: "BET", y: -45, size: 30, fill: "#ffffff" },
            {
              text: () => formatMoney(Database.totalBet),
              y: 20,
              size: 70,
              fill: "#f3cf6a",
              stroke: { color: "#2a1606", width: 4 },
            },
          ],
        },
      },
      {
        // the limits come from the server (/init), so they're read each time
        desc: () =>
          Database.betValues?.length
            ? `Minimum bet: ${formatMoney(Database.minBet)}
Maximum bet: ${formatMoney(Database.maxBet)}`
            : "The minimum and maximum bet are shown here once the game has connected.",
      },
      {
        desc: "Your bet can only be changed between rounds, not during a round, autoplay or free spins. If your balance can't cover the bet, SPIN is dimmed: lower the bet to keep playing. The bet comes off your balance when the reels start, and goes back on if the spin fails.",
      },
      {
        desc: "Once you have chosen your bet, press SPIN to start playing.",
      },
    ],
  },

  returnToPlayer: {
    menuTitle: "Return to player",
    title: "Return to player",
    blocks: [
      {
        desc: `The theoretical return to player for this game is ${INFO_VALUES.rtp}. This is a long-term average worked out over a very large number of rounds, so your own results in any session can be higher or lower.`,
      },
    ],
  },

  otherControls: {
    menuTitle: "Other Controls",
    title: "Other Controls",
    blocks: [
      {
        rows: [
          {
            textures: ["spin.png"],
            label: "SPIN",
            desc: "Starts a round. Shows STOP while autoplay is running.",
          },
          {
            textures: ["reload.png"],
            label: "AUTOPLAY",
            desc: "Opens the autoplay choices. While autoplay runs it shows the rounds left; press STOP to stop.",
          },
          {
            textures: ["add-remove.png", "add.png"],
            label: "BET",
            desc: "Lowers or raises your bet.",
          },
          {
            textures: ["speed-btn-bg.png"],
            // the dial's pieces, as the HUD places them (offsets from the
            // base's centre, in texture pixels)
            layers: [
              { texture: "speed-btn-bg4.png", x: -42, y: 22 },
              { texture: "speed-btn-bg5.png", x: 0, y: -28 },
              { texture: "speed-btn-bg3.png", x: 42, y: 22 },
              { texture: "speed-btn-bg7.png", x: 0, y: 17 },
            ],
            label: "SPIN SPEED",
            desc: "Each press moves to the next speed: Regular, Quick, Super Quick, then back to Regular. The needle shows the current speed.",
          },
          {
            textures: ["menu.png"],
            label: "SETTINGS",
            desc: "SOUND tab: turns All Sounds, Game Effects and Music on or off. General tab: chooses the spin speed.",
          },
          {
            textures: ["info.png"],
            label: "HOW TO PLAY",
            desc: "Opens these game rules.",
          },
        ],
      },
    ],
  },

  gameNumber: {
    menuTitle: "Game Number",
    title: "Game Number",
    blocks: [
      {
        desc: "Every game round has its own game number. If you contact support about a round, quote its game number so it can be found.",
      },
      {
        // the last round's number, from the server
        desc: () =>
          Database.roundId
            ? `Your last game number: ${Database.roundId}`
            : "Your last game number is shown here once you have played a round.",
      },
    ],
  },

  shortcutKeys: {
    menuTitle: "Shortcut Keys",
    title: "Shortcut Keys",
    blocks: [
      {
        desc: "SPACEBAR: starts a round, the same as pressing SPIN. While the reels are spinning it stops them, and during autoplay it stops autoplay, the same as pressing STOP.",
      },
      {
        desc: "You can switch the spacebar on or off in Settings > General (Spacebar to spin / stop spin). It does nothing while a window like this one is open.",
      },
    ],
  },

  technicalInformation: {
    menuTitle: "Technical Information",
    title: "Technical Information",
    blocks: [
      {
        desc: `Game rules generated: ${INFO_VALUES.rulesDate}\nGame version: ${INFO_VALUES.gameVersion}`,
      },
      // the design's menu has no Unfinished Rounds item: its rules live here
      ...PAGES_UNFINISHED_BLOCKS,
    ],
  },
};

// the menu / page order, as in the design
const PAGE_ORDER = [
  "gameBasics",
  "avalanche",
  "wildSymbols",
  "freeSpins",
  "paytable",
  "returnToPlayer",
  "betting",
  "autoplay",
  "otherControls",
  "gameNumber",
  "shortcutKeys",
  "technicalInformation",
];
export const INFO_PAGES = Object.fromEntries(PAGE_ORDER.map((key) => [key, PAGES[key]]));
