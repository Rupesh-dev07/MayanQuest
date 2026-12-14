// paylines.js — the game's 20 paylines, as the server defines them.
//
// PAYLINES[line_index] lists the row (0 = top, 1 = middle, 2 = bottom) the
// line takes on each of the 5 reels; line_index is what spin responses
// send in win_lines, and the badge shows line_index + 1.
export const PAYLINES = [
  [0, 0, 0, 0, 0],
  [1, 1, 1, 1, 1],
  [2, 2, 2, 2, 2],

  [2, 1, 0, 1, 2],
  [0, 1, 2, 1, 0],

  [0, 0, 1, 0, 0],
  [2, 2, 1, 2, 2],

  [1, 2, 2, 2, 1],
  [1, 0, 0, 0, 1],

  [1, 0, 1, 0, 1],
  [1, 2, 1, 2, 1],
  [0, 1, 0, 1, 0],
  [2, 1, 2, 1, 2],
  [1, 1, 0, 1, 1],
  [1, 1, 2, 1, 1],

  [0, 1, 1, 1, 0],
  [2, 1, 1, 1, 2],

  [0, 1, 2, 2, 2],
  [2, 1, 0, 0, 0],
  [0, 2, 0, 2, 0],
];
