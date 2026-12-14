import { io } from "socket.io-client";

const USERNAME = import.meta.env.VITE_USER_NAME;
const CURRENCY = import.meta.env.VITE_CURRENCY_CODE;

const URL = import.meta.env.VITE_SOCKET_URL || "https://machine.ai1games.com";

export const socket = io(URL, {
  autoConnect: false,
  transports: ["websocket", "polling"],
  query: {
    username: USERNAME,
    currency: CURRENCY,
  },
});
