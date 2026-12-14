import { useEffect, useState } from "react";
import { socket } from "./socket";
import { decryptData } from "./utils/encriptHelper";
import { useGameStore } from "./gameStore/useGameStore";

export function useSocketConnection() {
  const [socketConnected, setSocketConnected] = useState(false);
  const {
    setCreditPoint,
    setReelData,
    reelData,
    setWinSymbol,
    setTumbled_Data,
    winsymbol,
  } = useGameStore.getState();
  useEffect(() => {
    const sendUserInfo = () => {
      const payload = {
        key: "JmdhbWVjb2RlPVMzWDUma2V5PWRlbW9fdTFKMGRsQ0ZwZVQ0SlQ1UkNmMmRlWjltSDA0dGU3JmF1dGg9ZXlKMGVYQWlPaUpLVjFRaUxDSmhiR2NpT2lKSVV6STFOaUo5LmV5SnBjM01pT2lKb2RIUndPaTh2TkRVdU56a3VNVEl4TGpFME5DOW5kR1Z6ZEM5c2IyZHBiaUlzSW1saGRDSTZNVGM0T1RNMk56WXpNQ3dpWlhod0lqb3hOemc1TXpjeE1qTXdMQ0p1WW1ZaU9qRTNPRGt6TmpjMk16QXNJbXAwYVNJNklrMTBNa1YyUkVaclVVNXVVVU15T0VvaUxDSnpkV0lpT2lJME9TSXNJbkJ5ZGlJNklqSXpZbVExWXpnNU5EbG1OakF3WVdSaU16bGxOekF4WXpRd01EZzNNbVJpTjJFMU9UYzJaamNpTENKMWMyVnlhV1FpT2pRNUxDSjFjMlZ5Ym1GdFpTSTZJbk5rWlhZaUxDSnliMnhsSWpvaU15SjkuVzFpcHZMa2xCeE9vTjRTdWZLNWdGY010azFSQ3BmcHpYcTVTU2JpeFFUVSZjdXJyZW5jeT1JTlImYmFja1VSTD1udWxs",
      };

      socket.emit("onRoomJoin", payload.key);

      console.log("Sent Token:", payload.key);
    };

    const onConnect = () => {
      setSocketConnected(true);
      console.log("Socket connected:", socket.id);
      sendUserInfo();
    };

    const onDisconnect = () => {
      setSocketConnected(false);
      console.log("Socket disconnected");
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.connect();

    socket.on("game_features", (encryptedData, key, iv) => {
      const decrypted = decryptData(encryptedData, key, iv);
      const data = decrypted ? JSON.parse(decrypted) : null;
      console.log("=> game features:", data);
    });

    socket.on("user_info", (encryptedData, key, iv) => {
      const decrypted = decryptData(encryptedData, key, iv);
      const data = decrypted ? JSON.parse(decrypted) : null;
      console.log("=> user info:", data);
      setCreditPoint(data.balance);
    });

    socket.on("spin_grid", (encryptedData, key, iv) => {
      const decrypted = decryptData(encryptedData, key, iv);
      const data = decrypted ? JSON.parse(decrypted) : null;
      setReelData(data.grid);
      console.log("=> game Data:", data);
    });
    socket.on("spin_result", (encryptedData, key, iv) => {
      const decrypted = decryptData(encryptedData, key, iv);
      const data = decrypted ? JSON.parse(decrypted) : null;
      // setWinner(data.grid);
      setWinSymbol(data.win_symbol);
      console.log("=> spin Result data:", data);
    });

    socket.on("tumble_grid", (encryptedData, key, iv) => {
      const decrypted = decryptData(encryptedData, key, iv);
      const data = decrypted ? JSON.parse(decrypted) : null;
      // setWinner(data.grid);
      // setWinSymbol(data.win_symbol);
      setTumbled_Data(data.tumbled_data);
      console.log("=> tumble_grid data:", data);
    });

    socket.on("tumble_result", (encryptedData, key, iv) => {
      const decrypted = decryptData(encryptedData, key, iv);
      const data = decrypted ? JSON.parse(decrypted) : null;
      // setWinner(data.grid);
      // setWinSymbol(data.win_symbol);
      console.log("=> tumble_grid data:", data);
    });
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("game_features");
      socket.off("user_info");
      socket.off("spin_grid");
      socket.disconnect();
    };
  }, []);

  return useSocketConnection;
}
