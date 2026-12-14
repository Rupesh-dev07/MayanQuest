export const WIN_LINE_ANIMATIONS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
];

export const WIN_LINES = {
  // Indexed by the server's line_index; `name` is the animation in
  // win_lines.json that draws that payline. The art is shared with the Egypt
  // slot, where the straight lines are numbered middle / top / bottom while
  // the server numbers them top / middle / bottom, so 0 and 1 are swapped.
  //
  // The art is drawn for 240px reels and 234px rows. Mayan's cells are
  // 260×260 (landscape) and 220×220 (portrait), so each line is stretched to
  // fit (scaleX / scaleY) and placed so its points sit on the cell centres.
  landscape: [
    { name: "2", x: 952, y: 605, scaleX: 1.083, scaleY: 1.111 }, // index 0 — top row
    { name: "1", x: 952, y: 865, scaleX: 1.083, scaleY: 1.111 }, // index 1 — middle row
    { name: "3", x: 952, y: 1125, scaleX: 1.083, scaleY: 1.111 }, // index 2 — bottom row
    { name: "4", x: 968, y: 599, scaleX: 1.083, scaleY: 1.111 }, // index 3
    { name: "5", x: 968, y: 615, scaleX: 1.083, scaleY: 1.111 }, // index 4
    { name: "6", x: 967, y: 94, scaleX: 1.083, scaleY: 1.111 }, // index 5
    { name: "7", x: 967, y: 345, scaleX: 1.083, scaleY: 1.111 }, // index 6
    { name: "8", x: 969, y: 349, scaleX: 1.083, scaleY: 1.111 }, // index 7
    { name: "9", x: 963, y: 351, scaleX: 1.083, scaleY: 1.111 }, // index 8
    { name: "10", x: 969, y: 856, scaleX: 1.083, scaleY: 1.111 }, // index 9
  ],

  // portrait: x moved 39 px left with the reels when they were centred
  portrait: [
    { name: "2", x: 606, y: 1128, scaleX: 0.917, scaleY: 0.94 }, // index 0 — top row
    { name: "1", x: 606, y: 1348, scaleX: 0.917, scaleY: 0.94 }, // index 1 — middle row
    { name: "3", x: 606, y: 1568, scaleX: 0.917, scaleY: 0.94 }, // index 2 — bottom row
    { name: "4", x: 620, y: 1122, scaleX: 0.917, scaleY: 0.94 },
    { name: "5", x: 620, y: 1136, scaleX: 0.917, scaleY: 0.94 },
    { name: "6", x: 618, y: 696, scaleX: 0.917, scaleY: 0.94 },
    { name: "7", x: 618, y: 908, scaleX: 0.917, scaleY: 0.94 },
    { name: "8", x: 620, y: 911, scaleX: 0.917, scaleY: 0.94 },
    { name: "9", x: 615, y: 913, scaleX: 0.917, scaleY: 0.94 },
    { name: "10", x: 620, y: 1340, scaleX: 0.917, scaleY: 0.94 },
  ],
};

// How long each line stays up before the next one when several lines won.
export const LINE_HOLD_MS = 1500;

// playAllWinLines: each line pops in this long after the previous one, and
// they all stay up until the next spin.
export const RAPID_LINE_STAGGER_MS = 70;
