// Session token from the launch URL: https://game.example/?token=<token>
// Sent as-is as the `data` field of every API request. Without it the game
// does not start: App shows an error instead (see App.jsx).
export const TOKEN = window.location.href.split("?")[1] || ""
console.log("check all params", window.location.href.split("?")[1], TOKEN)
let a = window.location.href.split("?")[1];


