import { Database } from "../Database";
import { TOKEN } from "../utils/session";
import { useGameStore } from "../gameStore/useGameStore";
import { pathObj } from "../services/apiPath";
import { apiPost } from "../services/httpServices";

// The bet the next spin request sends, and the one autoplay checks the
// balance against: the BET panel's step (Database.betValues from /init).
// 10 only until /init has answered.
export const getSpinBet = () => Number(Database.totalBet) || 10;

// The /spingrid request body; /spintumble sends the same one (getTumbleData),
// with the round being tumbled as round_id.
export const spinPayload = (roundId) => ({
  data: TOKEN,
  game_id: "S0005",
  round_id: roundId,
  game_mode: "L", // This Defines Which Game to Play "Live (L)" or "Stream (S)".
  bet_amount: getSpinBet(), // This is the base bet amount on which behalf win caluculated.
  // lines: useGameStore.getState().values.linesText, // selected lines (HUD / Settings)
  feature_game_status: false, // It needs to be send True when user playing feature game ex.: 25x multiplier or Buy feature

  feature_game_data: {
    gamble_feature: true,
    multiplier: "",
    colour_choise: "",
    card_choise: "",
  },
});

export const getReelData = async (data) => {
  const { setReelData } = useGameStore.getState();
  // round_id identifies the round being continued. Sent only while a feature
  // round is live (resumed from /init, or still running from a trigger); a
  // base game spin keeps sending "" so normal play is unchanged.
  const payloadData = spinPayload(
    Database.featureRoundActive ? Database.roundId : "",
  );

  // A round left running last session (/init openRound): already paid for,
  // so no request and no stake — its spin is played out as if it had just
  // been answered, and its tumbles continue with its round_id.
  const open = !Database.featureRoundActive ? Database.openRound : null;
  Database.openRound = null;

  // A paid spin: the bet comes off the balance as the reels start. Free
  // spins cost nothing. Refunded below if the spin fails.
  if (!Database.featureRoundActive && !open) Database.takeStake(payloadData.bet_amount);

  try {
    const response = open
      ? {
          status: 200,
          data: {
            success: true,
            roundId: open.roundId,
            spinData: { data: { round_id: open.roundId, ...open.spinData } },
          },
        }
      : await apiPost(pathObj.reelData, payloadData);
    // the axios interceptor turns a failed request (e.g. 500 "Spin failed,
    // bet refunded") into no response at all; a 200 can still say
    // success: false. Either way the server kept nothing: credit it back.
    if (
      !response ||
      response.status != 200 ||
      response.data?.success === false ||
      response.data?.refunded === true
    ) {
      console.warn("spin: failed, bet refunded", response?.data);
      Database.refundStake();
      Database.winLines = [];
      Database.winSymbol = [];
      Database.freeGameTrigger = false;
      return;
    }
    Database.settleStake();
    Database.roundId = response?.data.roundId ?? response?.data?.spinData?.data?.round_id ?? "";
    if (response.status == 200) {
      const spinData = response.data.spinData.data;
      console.log("spinData", spinData);
      

      // Expanding symbol: `grid` is the board AFTER expansion, and
      // `before_expand_grid` is what the reels should actually stop on. Land
      // on the pre-expand outcome so the expansion can be played out, and fall
      // back to `grid` on spins that have no expansion.
      Database.payout = Number(spinData.payout) || 0;
      // what this board's win lines paid (shown over the board as they play)
      Database.boardWin = Database.payout;
      // "running": the win waits to be collected (GameCanvas collects it).
      Database.roundStatus = spinData.round_status ?? null;

      Database.expandStatus = spinData.expand_status === true;
      Database.expandedGrid = spinData.grid ?? null;
      Database.beforeExpandGrid = spinData.before_expand_grid ?? null;

      const landingGrid =
        Database.expandStatus && Database.beforeExpandGrid
          ? Database.beforeExpandGrid
          : spinData.grid;

      setReelData(landingGrid);
      Database.newReelData = spinData.grid;
      Database.winLines = spinData.win_lines ?? [];
      const lines = Array.isArray(spinData.win_lines) ? spinData.win_lines : [];
      Database.winLines = lines;
      Database.winSymbol = lines.map((l) => l.symbol); // always an array now
      // true while this round's board keeps tumbling (blast winners, refill
      // via /spintumble); see getTumbleData
      Database.tumblingStatus = spinData.tumbling_status === true;
      // the round's win multiplier; it steps up with each tumble
      Database.tumbleMultiplier = Number(spinData.multiplier) || 1;
      // A new base-game round must start at x1 (free spins start at x3). The
      // bar shows what the server sends, so a higher value here means the
      // server carried a multiplier over from an earlier round / free spins.
      if (spinData.free_game_status !== true && Database.tumbleMultiplier > 1) {
        console.error(
          `MULTIPLIER NOT RESET by the server: base spin starts at x${Database.tumbleMultiplier}`,
          { round_id: spinData.round_id, tumble_no: spinData.tumble_no, spinData },
        );
      }
      // the round's running win total (tumbles add to it)
      Database.roundWin =
        Number(spinData.accumulated_raw_win ?? spinData.payout) || 0;

      // Free game flags. `free_game_status` stays true for EVERY free spin of
      // the round, so it can't be the thing that opens the popup on its own —
      // GameCanvas opens on the transition into the round instead.
      applyFreeGameFlags(spinData);
      Database.expandingSymbol = spinData.expanding_symbol ?? null;

      // Bumped once per answered spin; the free spin loop uses it to count
      // only spins the server actually played.
      Database.spinResponses += 1;

      // Balance after this spin, staged until the reels and win animation
      // finish (handleSpin -> Database.commitCreditPoints). The bet was
      // already taken off when the spin started. A balance in the response
      // is authoritative; otherwise credit the payout ourselves.
      //
      // The server sends balance: { old, new } at the top level. `new` is
      // after the bet only: while round_status is "running" (the win still
      // waits to be collected) this spin's payout is not in it yet, so
      // it is added for display. Once the round has settled, `new` already
      // includes it.
      const serverAfterSpin = Number(response.data?.balance?.new);
      const unsettledWin =
        spinData.round_status === "running" ? Database.payout : 0;

      Database.pendingCreditPoints = Number.isFinite(serverAfterSpin)
        ? Database.roundMoney(serverAfterSpin + unsettledWin)
        : Database.balance + Database.payout;

      // One line per spin to compare against the strip if the count drifts.
      console.log(
        `free game: trigger=${spinData.free_game_trigger} status=${spinData.free_game_status} award=${spinData.free_game_spins_award} total=${spinData.free_spins_total_alloted} count=${spinData.free_spin_count} -> left=${Database.featureSpinsLeft}`,
      );
    } else {
      Database.winLines = [];
      Database.winSymbol = [];
      Database.freeGameTrigger = false;
      console.log("Something went wrong");
    }
  } catch (error) {
    console.error(error);
    // the request never completed (or its answer was unusable): only a
    // spin the server confirmed keeps the bet. A stake already settled
    // above is not refunded.
    Database.refundStake();
  }
};

/**
 * applyFreeGameFlags — the free game fields of a /spingrid or /spintumble
 * result into Database. Shared so scatters that land on a tumble start free
 * spins too (QA #53: the tumble's free_game_trigger was ignored).
 */
export function applyFreeGameFlags(data, { onlySent = false } = {}) {
  // onlySent (tumbles): a field the response leaves out keeps its value.
  // Zeroing a missing total / count made a running free spins round look
  // endless (freeRoundActive), so the game stayed in free spin mode and the
  // bet - / +, autoplay and speed dial stayed greyed out.
  const take = (field) => !onlySent || field in data;
  if (take("free_game_trigger")) Database.freeGameTrigger = data.free_game_trigger === true;
  if (take("free_game_status")) Database.freeGameStatus = data.free_game_status === true;
  if (take("free_game_spins_award")) Database.freeSpinsAward = data.free_game_spins_award ?? 0;
  if (take("free_spins_total_alloted")) Database.freeSpinsTotal = data.free_spins_total_alloted ?? 0;
  if (take("free_spin_count")) Database.freeSpinCount = data.free_spin_count ?? 0;

  // Keep the feature round in step with the server: how many spins are
  // left, and whether we are still inside it. Once it ends this goes
  // false, so round_id stops being sent and the next spin is a fresh
  // base game round.
  Database.featureSpinsLeft = Math.max(
    0,
    Database.freeSpinsTotal - Database.freeSpinCount,
  );
  // Not free_game_status alone: the last free spin can still say true
  // with no spins left, and then the next (base) spin would carry the
  // free round's round_id, cost nothing, and be played by the server
  // as part of the free round (at its x3 multiplier). freeRoundActive
  // also needs spins left.
  Database.featureRoundActive = Database.freeRoundActive;
}
