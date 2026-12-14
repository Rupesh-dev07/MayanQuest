// boardLayout.js — one coordinate space for the reels in both orientations.
//
// Every symbol sprite (and everything attached to it: win effects, symbol
// Spines, wilds, scatters) is laid out and animated in BOARD space — the
// landscape grid. Orientation only changes the board container's position
// and scale (boardTransform), which puts each cell exactly on that
// orientation's grid. So a flip mid-spin, mid-tumble or mid-win just moves
// the container: running animations carry on, already in the new layout.

import { GAME_CONFIG } from "./config/gameConfig.js";

export const BOARD = GAME_CONFIG.landscape;

// a cell's centre in board space (row 0 = the top visible row)
export const cellX = (reel) => BOARD.startX + reel * BOARD.reelGap;
export const cellY = (row) => BOARD.startY + row * BOARD.rowGap;

// the board container's transform that maps board space onto an
// orientation's grid (GAME_CONFIG startX / startY / reelGap)
export function boardTransform(landscape) {
  const grid = landscape ? GAME_CONFIG.landscape : GAME_CONFIG.portrait;
  const scale = grid.reelGap / BOARD.reelGap;
  return {
    x: grid.startX - BOARD.startX * scale,
    y: grid.startY - BOARD.startY * scale,
    scale,
  };
}
