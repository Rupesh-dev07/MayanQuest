import { socket } from "../socket";
import { makeEncryptedArgs } from "./encriptHelper";

export const handleSpinData = () => {
  return new Promise((resolve) => {
    const payload = {
      username: "dev2",
      bet_amount: 10,
      spin_type: 1,
      buyFeatureId: null,
    };

    const [arg1, arg2, arg3] = makeEncryptedArgs(payload);

    socket.emit("spin", arg1, arg2, arg3);

    socket.once("spinResult", (data) => {
      resolve(data);
    });
  });
};
