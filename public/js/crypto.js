// public/js/crypto.js
console.log("🔐 crypto.js loaded");

// =======================
// GLOBAL STATE
// =======================
window.identityKeyPair = null;

// =======================
// BASE64 HELPERS
// =======================
const ab2b64 = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)));

const b642ab = (b64) => {
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr.buffer;
};

// =======================
// CRYPTO CORE
// =======================
async function generateKeys() {
  return crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveKey"]
  );
}

async function exportPublicKey(key) {
  return ab2b64(await crypto.subtle.exportKey("spki", key));
}

async function importPublicKey(b64) {
  return crypto.subtle.importKey(
    "spki",
    b642ab(b64),
    { name: "ECDH", namedCurve: "P-256" },
    true,
    []
  );
}

async function deriveAES(privateKey, publicKey) {
  return crypto.subtle.deriveKey(
    { name: "ECDH", public: publicKey },
    privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encrypt(aesKey, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    aesKey,
    new TextEncoder().encode(text)
  );
  return { content: ab2b64(encrypted), iv: ab2b64(iv) };
}

async function decrypt(aesKey, content, iv) {
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(b642ab(iv)) },
    aesKey,
    b642ab(content)
  );
  return new TextDecoder().decode(decrypted);
}

// =======================
// INIT KEYS (ONCE)
// =======================
window.ensureKeysReady = async () => {
  if (window.identityKeyPair) return;

  const storedPriv = localStorage.getItem("privKey");
  const storedPub = localStorage.getItem("pubKey");

  if (storedPriv && storedPub) {
    const privateKey = await crypto.subtle.importKey(
      "pkcs8",
      b642ab(storedPriv),
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveKey"]
    );
    const publicKey = await importPublicKey(storedPub);
    window.identityKeyPair = { privateKey, publicKey };
    return;
  }

  const kp = await generateKeys();
  const pub = await exportPublicKey(kp.publicKey);
  const priv = ab2b64(await crypto.subtle.exportKey("pkcs8", kp.privateKey));

  localStorage.setItem("pubKey", pub);
  localStorage.setItem("privKey", priv);

  await fetch("/api/uploadKey", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: JSON.parse(localStorage.getItem("currentUser")).username,
      publicKeyBase64: pub,
    }),
  });

  window.identityKeyPair = kp;
};

// =======================
// SEND MESSAGE
// =======================
window.sendEncryptedMessage = async (to, text) => {
  await ensureKeysReady();
  const me = JSON.parse(localStorage.getItem("currentUser")).username;

  const r = await fetch(`/api/userKey/${to}`);
  const { publicKeyBase64: rPub } = await r.json();
  const receiverPub = await importPublicKey(rPub);

  const s = await fetch(`/api/userKey/${me}`);
  const { publicKeyBase64: sPub } = await s.json();
  const senderPub = await importPublicKey(sPub);

  const aesR = await deriveAES(window.identityKeyPair.privateKey, receiverPub);
  const aesS = await deriveAES(window.identityKeyPair.privateKey, senderPub);

  const encR = await encrypt(aesR, text);
  const encS = await encrypt(aesS, text);

  return {
    from: me,
    to,
    ciphertextForReceiver: encR.content,
    ivForReceiver: encR.iv,
    ciphertextForSender: encS.content,
    ivForSender: encS.iv,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
};

// =======================
// RECEIVE / DECRYPT (FIXED)
// =======================
window.onIncomingMessage = async (msg, cb) => {
  await ensureKeysReady();

  const me = JSON.parse(localStorage.getItem("currentUser")).username;
  const isSender = msg.from === me;

  // ✅ choose correct ciphertext + iv
  const content = isSender
    ? msg.ciphertextForSender
    : msg.ciphertextForReceiver;

  const iv = isSender
    ? msg.ivForSender
    : msg.ivForReceiver;

  // ✅ CRITICAL FIX:
  // if I am sender → derive with MY public key
  // if I am receiver → derive with SENDER public key
  const keyOwner = isSender ? me : msg.from;

  const res = await fetch(`/api/userKey/${keyOwner}`);
  const { publicKeyBase64 } = await res.json();
  const pubKey = await importPublicKey(publicKeyBase64);

  const aes = await deriveAES(
    window.identityKeyPair.privateKey,
    pubKey
  );

  const text = await decrypt(aes, content, iv);

  cb({
    sender: msg.from,
    content: text,
    time: msg.time,
  });
};


