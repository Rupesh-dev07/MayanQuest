import { Database } from "../Database";
import { pathObj } from "../services/apiPath";
import { apiPost } from "../services/httpServices";
import { applyFreeGameFlags, spinPayload } from "./getReelData";

const REELS = 5;
const ROWS = 3;

/**
 * getTumbleData — asks /spintumble for the next board of the round being
 * tumbled (same body as /spingrid, with this round's id). Resolves to the
 * board after the tumble, [reel][row] top to bottom, or null if the request
 * failed or the board doesn't fit this game.
 *
 * Tumble result fields used:
 *   grid              board after the tumble
 *   new_grid_symbols  per reel, the new symbols that dropped in at the top
 *   win_lines         wins on the new board (same shape as a spin's)
 *   tumbling_status   true while the round tumbles on
 *   multiplier        the round's win multiplier after this tumble
 *   accumulated_raw_win  the round's win so far
 *   tumble_payout / final_payout / round_status / round_id / tumble_no
 */
export const getTumbleData = async () => {
  try {
    const response = await apiPost(pathObj.TumbleData, spinPayload(Database.roundId));
    console.log("Tumble Response======>", response?.data);
    if (response?.status !== 200) return null;

    // wrapped like a /spingrid response, or the tumble result on its own
    const body = response.data ?? {};
    const data = body.spinData?.data ?? body;

    const grid = data.grid;
    const fits =
      Array.isArray(grid) &&
      grid.length === REELS &&
      grid.every((reel) => Array.isArray(reel) && reel.length === ROWS);
    if (!fits) {
      console.error(
        `getTumbleData: expected a ${REELS}x${ROWS} grid, got`,
        grid,
        "— is this response from another game?",
      );
      return null;
    }

    const roundId = data.round_id ?? body.roundId;
    if (roundId) Database.roundId = roundId;

    // the new board's wins replace the last ones
    const lines = Array.isArray(data.win_lines) ? data.win_lines : [];
    Database.winLines = lines;
    Database.winSymbol = lines.map((l) => l.symbol);
    Database.tumblingStatus = data.tumbling_status === true;
    Database.tumbleNo = Number(data.tumble_no) || 0;
    Database.tumbleMultiplier =
      Number(data.multiplier) || Database.tumbleMultiplier || 1;
    Database.newGridSymbols = Array.isArray(data.new_grid_symbols)
      ? data.new_grid_symbols
      : null;
    // this tumble's win, and the round's total so far
    // What the NEW board's win lines pay: its `payout`, or else how much the
    // round total grew with this response. (tumble_payout is what the
    // blasted wins paid, so it isn't this board's.)
    const grewBy =
      (Number(data.accumulated_raw_win) || 0) - (Number(Database.roundWin) || 0);
    Database.boardWin = lines.length
      ? Number(data.payout) || Math.max(0, grewBy)
      : 0;
    Database.payout = Number(data.tumble_payout ?? data.payout) || 0;
    Database.finalPayout = Number(data.final_payout) || 0;
    // the round's running win total so far
    Database.roundWin =
      Number(data.accumulated_raw_win ?? data.final_payout) || Database.roundWin;
    Database.roundStatus = data.round_status ?? Database.roundStatus;
    // scatters that dropped in with this tumble can win free spins (QA #53)
    if ("free_game_trigger" in data) {
      applyFreeGameFlags(data, { onlySent: true });
      console.log(
        `tumble free game: trigger=${data.free_game_trigger} status=${data.free_game_status} award=${data.free_game_spins_award} total=${data.free_spins_total_alloted} count=${data.free_spin_count}`,
      );
    }
    Database.newReelData = grid;

    const balance = Number(body.balance?.new);
    if (Number.isFinite(balance)) Database.pendingCreditPoints = balance;

    return grid;
  } catch (error) {
    console.error(error);
    return null;
  }
};
