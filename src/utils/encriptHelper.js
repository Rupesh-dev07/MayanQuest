import CryptoJS from "crypto-js";

// Generate key + IV once (IMPORTANT: keep consistent per session if needed)
const KEY = CryptoJS.lib.WordArray.random(32);
const IV = CryptoJS.lib.WordArray.random(16);

export const aesKeyBase64 = CryptoJS.enc.Base64.stringify(KEY);
export const aesIVBase64 = CryptoJS.enc.Base64.stringify(IV);

//encriptedargs
export function makeEncryptedArgs(payloadObj) {
  const key = CryptoJS.lib.WordArray.random(32); // 256-bit
  const iv = CryptoJS.lib.WordArray.random(16); // 128-bit

  const aesKeyBase64 = CryptoJS.enc.Base64.stringify(key);
  const aesIVBase64 = CryptoJS.enc.Base64.stringify(iv);

  const plaintext = JSON.stringify(payloadObj);

  const encrypted = CryptoJS.AES.encrypt(plaintext, key, { iv });
  const cipherTextBase64 = encrypted.toString(); // Base64

  // return exactly 3 args the backend expects:
  return [cipherTextBase64, aesKeyBase64, aesIVBase64];
}

// Encrypt
export function encryptData(text, key64, iv64) {
  const key = CryptoJS.enc.Base64.parse(key64);
  const iv = CryptoJS.enc.Base64.parse(iv64);

  return CryptoJS.AES.encrypt(text, key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  }).toString();
}

// Decrypt
export function decryptData(cipherText, key64, iv64) {
  try {
    const key = CryptoJS.enc.Base64.parse(key64);
    const iv = CryptoJS.enc.Base64.parse(iv64);

    const bytes = CryptoJS.AES.decrypt(cipherText, key, {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    });

    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (e) {
    console.error("Decryption failed:", e);
    return null;
  }
}
