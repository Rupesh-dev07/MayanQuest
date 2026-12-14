import { Database } from "../Database";
import { TOKEN } from "../utils/session";
import { useGameStore } from "../gameStore/useGameStore";
import { pathObj } from "../services/apiPath";
import { apiPost } from "../services/httpServices";

/**
 * collectWin()
 *
 * Settles a spin win the server keeps open (round_status "running") on the
 * /feature endpoint with feature_game_status false, which ends the round.
 * Resolves to { ok, balance } — balance is the server's balance.new when it
 * sends one.
 */
export const collectWin = async () => {
  const payloadData = {
    data: TOKEN,
    game_id: "S0005",
    round_id: Database.roundId,
    game_mode: "L",
    bet_amount: Database.betAmount,
    lines: useGameStore.getState().values.linesText, // selected lines, as in the spin
    feature_game_status: false, // collect: the feature round ends here

    feature_game_data: {
      gamble_feature: false,
      multiplier: "",
      colour_choise: "",
      card_choise: "",
    },
  };

  try {
    const response = await apiPost(pathObj.gambleData, payloadData);
    console.log("collect Response======>", response?.data);

    if (!response || response.status !== 200) return { ok: false };

    const balance = Number(response.data?.balance?.new);
    return { ok: true, balance: Number.isFinite(balance) ? balance : null };
  } catch (error) {
    console.error(error);
    return { ok: false };
  }
};
