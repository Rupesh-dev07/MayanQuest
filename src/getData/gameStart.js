// import { Database } from "../Database";
// import { TOKEN } from "../utils/session";
import { pathObj } from "../services/apiPath";
// import { apiPost } from "../services/httpServices";
// import { useGameStore } from "../gameStore/useGameStore";

import { Database } from "../Database";
import { apiPost } from "../services/httpServices";
import { TOKEN } from "../utils/session";
import { useGameStore } from "../gameStore/useGameStore";

// The request, kept on Database so GameCanvas can build the HUD after the
// bet limits and starting bet are in (gameStartPromise).
export const startGame = (data) => {
  Database.gameStartPromise = runStartGame(data);
  return Database.gameStartPromise;
};
const runStartGame = async (data) => {
  const payloadData = {
    data: TOKEN,
  };

  try {
    const response = await apiPost(pathObj.gameStart, payloadData);

    if (response.status === 200) {
      const data = response?.data ?? {};
      console.log("Spin response", data);
      // first: setting the balance below redraws it in this currency
      Database.setCurrency(
        data?.userresponse?.currency,
        data?.userresponse?.currency_type ?? data?.currency_type,
      );
      Database.totalBalance = data?.userresponse?.totalBalance;
      Database.gameInfo = data?.gameData?.gameInfo ?? "";

      const config = data?.gameData?.gameConfig?.[0] ?? {};

      // the limits: betLimits, or minBet / maxBet on gameData itself (the
      // current /init), or the game config
      Database.minBet =
        data?.gameData?.betLimits?.minBet ?? data?.gameData?.minBet ?? config.min_bet ?? null;

      Database.maxBet =
        data?.gameData?.betLimits?.maxBet ?? data?.gameData?.maxBet ?? config.max_bet ?? null;

      // the autoplay popup's round choices stay within these
      Database.minAutoCount = Number(config.min_auto_count) || null;
      Database.maxAutoCount = Number(config.max_auto_count) || null;

      // a base round left running last session (e.g. mid-tumble): played
      // out first, at its own bet, without charging again
      const open = data?.gameData?.openRound;
      const openData = open?.spinData?.data;
      Database.openRound =
        open?.roundId && open.roundStatus === "running" && openData
          ? {
              roundId: open.roundId,
              betAmount: Number(open.betAmount) || null,
              spinData: openData,
            }
          : null;

      // the bet steps: ONLY the min and max bet are used (betLimits, or
      // minBet / maxBet on gameData, or the game config; set above), and the
      // steps are made between them by partitioning the range into the
      // usual round amounts (Database.betStepsBetween: 10..50 -> 10, 12, 15,
      // 20, 25, 30, 40, 50). Any bet list from the backend (gameData.bets,
      // betvalues) is ignored on purpose. Old /init without min / max: the
      // betvalue range.
      const range = data?.gameData?.betvalue;
      const steps =
        Database.minBet != null && Database.maxBet != null
          ? Database.betStepsBetween(Database.minBet, Database.maxBet)
          : Database.betStepsBetween(range?.min, range?.max);
      if (!steps.length) console.error("/init: no min / max bet in the response (bet - / + stay locked)", data?.gameData);
      Database.setBetValues(steps, Database.openRound?.betAmount);

      const feature = data?.gameData?.featureRound ?? null;
      const spinsLeft = Number(feature?.spinsLeft) || 0;

      Database.featureRoundActive = Boolean(feature) && spinsLeft > 0;
      Database.featureSpinsLeft = spinsLeft;
      Database.featureAccumulatedWin = Number(feature?.accumulatedWin) || 0;

      if (Database.featureRoundActive) {
        Database.roundId = feature.roundId ?? "";

        const resumeBet = Number(feature.betAmount);

        if (Number.isFinite(resumeBet) && resumeBet > 0) {
          Database.betAmount = resumeBet;
          // the free spins are played at the bet they were won on
          Database.setTotalBet(resumeBet);
        }

        Database.freeGameStatus = true;
        // the next spin enters free spin mode without an intro (GameCanvas)
        Database.resumeFreeSpins = true;

        if (typeof Database.resumeHandler === "function") {
          Database.resumeHandler();
        }
      } else if (Database.openRound) {
        // its bet, even if it isn't one of the steps
        if (Database.openRound.betAmount) Database.setTotalBet(Database.openRound.betAmount);
        console.log(`open round from /init: ${Database.openRound.roundId} — playing it out`);
        if (typeof Database.resumeHandler === "function") Database.resumeHandler();
      }

      // The loader stays up until this is true and the game scene is ready
      // (GameCanvas).
      Database.initSucceeded = true;
    } else {
      console.log("Something went wrong");
    }
  } catch (error) {
    console.error(error);

    const errorData = error?.response?.data;
    console.log("=========", errorData?.returnURL);
    console.error(error, errorData);

    if (errorData?.returnURL) {
      setTimeout(() => {
        window.location.href = errorData.returnURL;
      }, 2000);
    }
  }
};
