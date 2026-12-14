import { create } from "zustand";

// The settings popup's choices last for this visit only: every time the
// game opens it starts on the defaults (sound and music on), never from
// localStorage / sessionStorage. A copy saved by an older build is cleared.
try {
  localStorage.removeItem("mayanQuest.settings");
} catch {
  /* storage blocked: nothing to clear */
}

const MAX_COIN = 5;
const MAX_LINES = 10;

const COIN_VALUES = [
  0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.2, 0.3, 0.4, 0.5,
  0.6, 0.7, 0.8, 0.9, 1.0, 1.5, 2.0,
];

const calculateBet = (coinValue, coinPlus, linesText) =>
  Number((coinValue * coinPlus * linesText).toFixed(2));

export const useGameStore = create((set, get) => ({
  values: {
    coin1: 1,
    coin2: 1,
    coin3: 1,

    coinPlus: 1,
    linesText: 1,

    coinValue: 0.01,

    coins1Value: 10000,

    bet: 0.01,
  },

  reelData: [],
  credit_point: null,

  // Where the current round is. Controls derive their enabled state from
  // this (and from `autoplay`), so there is one source of truth:
  //   idle      — nothing running, a spin may start
  //   spinning  — request sent / reels moving
  //   resolving — reels landed; wins, tumbles and transitions playing
  roundPhase: "idle",
  setRoundPhase: (roundPhase) => set({ roundPhase }),

  // Autoplay session (autoplayController.js is the only writer).
  //   active    — a session is running
  //   remaining — rounds still to play; drops by one per completed round
  //   stopping  — Stop was pressed; the session ends once the round in
  //               flight has finished
  autoplay: { active: false, remaining: 0, stopping: false },
  // STOP was pressed during a manual spin: the reels land straight away
  // (spinAnimation.js requestQuickStop; cleared when the next spin starts)
  quickStop: false,
  setAutoplay: (patch) =>
    set((state) => ({ autoplay: { ...state.autoplay, ...patch } })),
  winsymbol: null,
  tumbled_data: [],
  blackScreen: false,

  setBlackScreen: (value) => set({ blackScreen: value }),
  setTumbled_Data: (value) => set({ tumbled_data: value }),
  setReelData: (value) => set({ reelData: value }),
  setWinSymbol: (value) => set({ winsymbol: value }),
  setCreditPoint: (value) => set({ credit_point: value }),

  maxBet: () =>
    set((state) => {
      const coinPlus = MAX_COIN;
      const linesText = MAX_LINES;

      return {
        values: {
          ...state.values,
          coinPlus,
          linesText,
          bet: calculateBet(state.values.coinValue, coinPlus, linesText),
        },
      };
    }),

  toggleStates: [false, false, false, false],

  // settings popup: SOUND and General tabs. Always the defaults when the
  // game opens (not saved between visits).
  settings: {
    allSounds: true,
    gameEffects: true,
    music: true,
    spinSpeed: "regular", // "regular" | "quick" | "superQuick"
    // the space bar works as SPIN / STOP (Settings > General)
    spacebarSpin: true,
  },

  // true while free spins run: autoplay and the spin speed are locked
  // (GameCanvas follows freeSpinFlow; spinControls / speedDial read it)
  freeSpinMode: false,
  setFreeSpinMode: (freeSpinMode) => set({ freeSpinMode }),
  // true while the game plays the free spins by itself (GameCanvas
  // runFreeSpinsAuto): SPIN takes no taps meanwhile
  freeSpinAuto: false,
  setFreeSpinAuto: (freeSpinAuto) => set({ freeSpinAuto }),

  setSetting: (key, value) =>
    set((state) => {
      // the spin speed can't change during free spins
      if (key === "spinSpeed" && state.freeSpinMode) return {};
      const settings = { ...state.settings, [key]: value };
      // "All Sounds" drives both channels; either channel on means sound is on
      if (key === "allSounds") {
        settings.gameEffects = value;
        settings.music = value;
      } else if (key === "gameEffects" || key === "music") {
        settings.allSounds = settings.gameEffects || settings.music;
      }
      return { settings };
    }),

  autoPlayToggleStates: [false, false],

  setAutoPlayToggleState: (index, value) =>
    set((state) => ({
      autoPlayToggleStates: state.autoPlayToggleStates.map((item, i) =>
        i === index ? value : item,
      ),
    })),

  setToggleState: (index, value) =>
    set((state) => {
      const arr = [...state.toggleStates];
      arr[index] = value;
      return { toggleStates: arr };
    }),

  incrementValue: (key) =>
    set((state) => {
      const values = {
        ...state.values,
        [key]: state.values[key] + 1,
      };

      values.bet = calculateBet(
        values.coinValue,
        values.coinPlus,
        values.linesText,
      );

      return { values };
    }),

  decrementValue: (key) =>
    set((state) => {
      const values = {
        ...state.values,
        [key]: Math.max(1, state.values[key] - 1),
      };

      values.bet = calculateBet(
        values.coinValue,
        values.coinPlus,
        values.linesText,
      );

      return { values };
    }),

  incrementCoinValue: () =>
    set((state) => {
      const currentIndex = COIN_VALUES.indexOf(state.values.coinValue);
      const nextIndex = Math.min(currentIndex + 1, COIN_VALUES.length - 1);

      const coinValue = COIN_VALUES[nextIndex];

      return {
        values: {
          ...state.values,
          coinValue,
          bet: calculateBet(
            coinValue,
            state.values.coinPlus,
            state.values.linesText,
          ),
          coins1Value: (coinValue / 0.4) * 1000000,
        },
      };
    }),

  decrementCoinValue: () =>
    set((state) => {
      const currentIndex = COIN_VALUES.indexOf(state.values.coinValue);
      const prevIndex = Math.max(currentIndex - 1, 0);

      const coinValue = COIN_VALUES[prevIndex];

      return {
        values: {
          ...state.values,
          coinValue,
          bet: calculateBet(
            coinValue,
            state.values.coinPlus,
            state.values.linesText,
          ),
          coins1Value: (coinValue / 0.4) * 10000,
        },
      };
    }),

  getValue: (key) => get().values[key],

  getCoinValue: () => get().values.coinValue.toFixed(2),

  getCoins1Value: () => get().values.coins1Value.toFixed(2),

  getBet: () => get().values.bet,

  getTotalBet: () => {
    const { coinPlus, linesText } = get().values;
    return coinPlus * linesText;
  },
}));
