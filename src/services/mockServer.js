// MOCK GAME SERVER — answers /init, /spingrid, /spintumble and /feature in the
// browser, so the game runs without a launch token or a backend (the GitHub
// Pages demo). It plugs in as the axios adapter (axiosInstance.js), so every
// request and reply goes through the normal game code unchanged.
//
// Board: grid[reel][row], 5 reels x 3 rows, row 0 = top.
// Wins: the 20 paylines (config/paylines.js), 3+ of a kind from reel 1,
// wilds (WD) standing in for any symbol but the scatter.
// Tumbles: winning cells are removed, the rest fall, new symbols drop in at
// the top (new_grid_symbols); the round's multiplier steps up each tumble.
// 3+ scatters award free spins (multiplier starts at x3).
// All results are invented.
import { PAYLINES } from "../config/paylines.js";
import { TOKEN } from "../utils/session.js";

/** on in the GitHub Pages demo, and in `npm run dev` without a ?token */
export const USE_MOCK =
  import.meta.env.VITE_MOCK_SERVER === "true" || (import.meta.env.DEV && !TOKEN);

const REELS = 5;
const ROWS = 3;
const DELAY_MS = 250;            // pretend network time
const START_BALANCE = 10000;
const SCATTER = "SC";
const FREE_SPINS_AWARD = 10;
const FREE_SPINS_RETRIGGER = 5;
const MULTIPLIERS = { base: [1, 2, 3, 5], free: [3, 6, 9, 15] };

// how often each symbol lands (higher = more often)
// symbol ids as config/symbolConfig.js has them; WD = wild, SC = scatter
const WILD = "WD";
const WEIGHTS = { A: 4, B: 5, C: 6, D: 7, E: 8, F: 9, G: 10, WD: 1.5, SC: 1.2 };
// a line's pay as a multiple of the total bet, by how many in a row
const PAYS = {
  A: { 3: 0.5, 4: 1.5, 5: 5 },
  B: { 3: 0.3, 4: 0.8, 5: 3 },
  C: { 3: 0.25, 4: 0.6, 5: 2 },
  D: { 3: 0.2, 4: 0.5, 5: 1.5 },
  E: { 3: 0.1, 4: 0.25, 5: 0.6 },
  F: { 3: 0.08, 4: 0.2, 5: 0.5 },
  G: { 3: 0.05, 4: 0.15, 5: 0.4 },
};

let balance = START_BALANCE;
let roundCounter = 0;
let round = null; // the base / free round being tumbled
let free = null;  // the free spins in progress: { roundId, bet, total, count }

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const cents = (value) => Math.round(value * 100) / 100;

function randomSymbol() {
  const ids = Object.keys(WEIGHTS);
  let roll = Math.random() * ids.reduce((sum, id) => sum + WEIGHTS[id], 0);
  for (const id of ids) {
    roll -= WEIGHTS[id];
    if (roll < 0) return id;
  }
  return ids[0];
}

const randomGrid = () =>
  Array.from({ length: REELS }, () => Array.from({ length: ROWS }, randomSymbol));

const countScatters = (grid) => grid.flat().filter((id) => id === SCATTER).length;

/** win_lines ({ line_index, symbol, position, payout }) and their total */
function evaluate(grid, bet, multiplier) {
  const lines = [];
  PAYLINES.forEach((rows, lineIndex) => {
    // the line's symbol: the first that isn't a wild (wilds stand in for it)
    const cells = rows.map((row, reel) => grid[reel][row]);
    const symbol = cells.find((id) => id !== WILD) ?? "A";
    if (!PAYS[symbol]) return;
    let count = 0;
    while (count < REELS && (cells[count] === symbol || cells[count] === WILD)) count++;
    if (count < 3) return;
    lines.push({
      line_index: lineIndex,
      symbol,
      count,
      position: rows.slice(0, count).map((row, reel) => [reel, row]),
      payout: cents(PAYS[symbol][count] * bet * multiplier),
    });
  });
  return { lines, payout: cents(lines.reduce((sum, l) => sum + l.payout, 0)) };
}

/** the board after the winners are removed: [grid, new_grid_symbols] */
function tumbleGrid(grid, lines) {
  const hit = new Set(lines.flatMap((l) => l.position.map(([r, row]) => `${r},${row}`)));
  const dropped = [];
  const next = grid.map((col, r) => {
    const kept = col.filter((_, row) => !hit.has(`${r},${row}`));
    const fresh = Array.from({ length: ROWS - kept.length }, randomSymbol);
    dropped.push(fresh);
    return [...fresh, ...kept];
  });
  return [next, dropped];
}

/** one board of the round: its wins, at the round's current multiplier */
function playBoard(grid, extra = {}) {
  const steps = round.free ? MULTIPLIERS.free : MULTIPLIERS.base;
  const multiplier = steps[Math.min(round.tumbleNo, steps.length - 1)];
  const { lines, payout } = evaluate(grid, round.bet, multiplier);
  round.grid = grid;
  round.lines = lines;
  round.win = cents(round.win + payout);
  balance = cents(balance + payout); // paid as it lands
  return {
    round_id: round.roundId,
    grid,
    win_lines: lines,
    payout,
    tumble_payout: payout,
    multiplier,
    tumble_no: round.tumbleNo,
    tumbling_status: lines.length > 0,
    accumulated_raw_win: round.win,
    final_payout: round.win,
    round_status: "completed",
    expand_status: false,
    ...extra,
  };
}

/** free game fields after this spin (trigger / retrigger / count) */
function freeGameFields(grid, isFreeSpin) {
  const scatters = countScatters(grid);
  let trigger = false;
  if (scatters >= 3) {
    trigger = true;
    if (free) free.total += FREE_SPINS_RETRIGGER;
    else free = { roundId: round.roundId, bet: round.bet, total: FREE_SPINS_AWARD, count: 0 };
  }
  if (!free) {
    return { free_game_trigger: false, free_game_status: false, free_game_spins_award: 0, free_spins_total_alloted: 0, free_spin_count: 0, scatter_count: scatters };
  }
  const out = {
    free_game_trigger: trigger,
    free_game_status: isFreeSpin ? free.count < free.total : true,
    free_game_spins_award: trigger ? (isFreeSpin ? FREE_SPINS_RETRIGGER : FREE_SPINS_AWARD) : 0,
    free_spins_total_alloted: free.total,
    free_spin_count: free.count,
    scatter_count: scatters,
  };
  if (isFreeSpin && free.count >= free.total) free = null; // the last free spin
  return out;
}

function init() {
  return {
    success: true,
    userresponse: { currency: "USD", totalBalance: balance },
    gameData: {
      gameInfo: "",
      betLimits: { minBet: 1, maxBet: 100 },
      gameConfig: [{ min_bet: 1, max_bet: 100, min_auto_count: 10, max_auto_count: 100 }],
      openRound: null,
      featureRound: null,
    },
  };
}

function spin(body) {
  const bet = Number(body.bet_amount) || 10;
  const isFreeSpin = Boolean(free && body.round_id && body.round_id === free.roundId);
  const old = balance;
  if (isFreeSpin) free.count += 1;
  else balance = cents(balance - bet);

  round = {
    roundId: isFreeSpin ? free.roundId : `MOCK-${++roundCounter}`,
    bet: isFreeSpin ? free.bet : bet,
    free: isFreeSpin,
    tumbleNo: 0,
    win: 0,
  };
  const grid = randomGrid();
  const data = playBoard(grid);
  Object.assign(data, freeGameFields(grid, isFreeSpin));
  return {
    success: true,
    roundId: round.roundId,
    spinData: { data },
    balance: { old, new: balance },
  };
}

function tumble() {
  if (!round?.lines?.length) {
    return { success: true, spinData: { data: { ...round, tumbling_status: false } }, balance: { new: balance } };
  }
  const [grid, dropped] = tumbleGrid(round.grid, round.lines);
  round.tumbleNo += 1;
  const data = playBoard(grid, { new_grid_symbols: dropped });
  return {
    success: true,
    roundId: round.roundId,
    spinData: { data },
    balance: { new: balance },
  };
}

/** axios adapter: answers the game's requests with mock server replies */
export async function mockAdapter(config) {
  await wait(DELAY_MS);
  const body = typeof config.data === "string" ? JSON.parse(config.data || "{}") : config.data ?? {};
  const path = (config.url ?? "").replace(/^.*(?=\/[a-z]+$)/i, "");
  const replies = {
    "/init": () => init(),
    "/spingrid": () => spin(body),
    "/spintumble": () => tumble(),
    "/feature": () => ({ success: true, balance: { new: balance } }),
  };
  const data = (replies[path] ?? (() => ({ success: false, message: `mock: no ${path}` })))();
  return { data, status: 200, statusText: "OK", headers: {}, config, request: {} };
}
