// ===================================
// public/js/chat.js (FINAL – FIXED)
// ===================================

console.log("✅ chat.js loaded");

const socket = io();

// ---------- STATE ----------
let selectedUser = null;
let chatBox = null;
let messageInput = null;

// ---------- USER ----------
const currentUserData = JSON.parse(localStorage.getItem("currentUser"));
if (!currentUserData || !currentUserData.username) {
  window.location.href = "index.html";
}

const CURRENT_USERNAME = currentUserData.username;
const token = currentUserData.token;

// ---------- SOCKET ----------
socket.on("connect", async () => {
  console.log("🟢 Connected as", CURRENT_USERNAME);
  socket.emit("register", CURRENT_USERNAME);
  await window.ensureKeysReady();
});

// ---------- ONLINE USERS ----------
socket.on("onlineUsers", (users) => {
  const usersList = document.getElementById("usersList");
  if (!usersList) return;

  usersList.innerHTML = "";

  users
    .filter((u) => u.username !== CURRENT_USERNAME)
    .forEach((u) => {
      const div = document.createElement("div");
      div.className = "user-item";
      div.textContent = "💬 " + u.username;
      div.onclick = () => openChat(u.username);
      usersList.appendChild(div);
    });
});

// ---------- UI ----------
function renderMessage(sender, content, time) {
  const el = document.createElement("div");
  el.className = `msg ${sender === CURRENT_USERNAME ? "me" : "other"}`;
  el.innerHTML = `
    <div class="sender">${sender}</div>
    <div class="text">${content}</div>
    <div class="time">${time}</div>
  `;
  chatBox.appendChild(el);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// ---------- SEND MESSAGE ----------
async function sendMessage() {
  if (!selectedUser) return alert("Select a user first");

  const text = messageInput.value.trim();
  if (!text) return;

  // 🔐 encrypt (camelCase ONLY)
  const encrypted = await window.sendEncryptedMessage(selectedUser, text);

  // 🚀 send to server (camelCase ONLY)
  socket.emit("sendMessage", {
    from: encrypted.from,
    to: encrypted.to,
    ciphertextForSender: encrypted.ciphertextForSender,
    ivForSender: encrypted.ivForSender,
    ciphertextForReceiver: encrypted.ciphertextForReceiver,
    ivForReceiver: encrypted.ivForReceiver,
    time: encrypted.time,
  });

  // 🖥 render immediately
  await window.onIncomingMessage(encrypted, (plain) => {
    renderMessage(plain.sender, plain.content, plain.time);
  });

  messageInput.value = "";
}

// ---------- RECEIVE REALTIME ----------
socket.on("incomingMessage", async (msg) => {
  if (!selectedUser) return;

  const other =
    msg.from === CURRENT_USERNAME ? msg.to : msg.from;

  if (other !== selectedUser) return;

  await window.onIncomingMessage(msg, (plain) => {
    renderMessage(plain.sender, plain.content, plain.time);
  });
});

// ---------- LOAD HISTORY (REFRESH FIX) ----------
async function loadHistory(withUser) {
  chatBox.innerHTML = "";

  const res = await fetch(`/api/messages/user/${CURRENT_USERNAME}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const rows = await res.json();

  for (const r of rows) {
    const match =
      (r.sender_username === CURRENT_USERNAME &&
        r.recipient_username === withUser) ||
      (r.sender_username === withUser &&
        r.recipient_username === CURRENT_USERNAME);

    if (!match) continue;

    // 🔁 map snake_case (DB) → camelCase (JS)
    const msg = {
      from: r.sender_username,
      to: r.recipient_username,
      ciphertextForSender: r.ciphertextForSender,
      ivForSender: r.ivForSender,
      ciphertextForReceiver: r.ciphertextForReceiver,
      ivForReceiver: r.ivForReceiver,
      time: new Date(r.created_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    await window.onIncomingMessage(msg, (plain) => {
      renderMessage(plain.sender, plain.content, plain.time);
    });
  }
}

// ---------- OPEN CHAT ----------
function openChat(username) {
  selectedUser = username;
  localStorage.setItem("activeChat", username);

  document.getElementById("chatTitle").textContent =
    `💬 Chat with ${username}`;

  const wait = setInterval(() => {
    if (window.identityKeyPair && socket.connected) {
      clearInterval(wait);
      loadHistory(username);
    }
  }, 100);
}

// ---------- INIT ----------
document.addEventListener("DOMContentLoaded", () => {
  chatBox = document.getElementById("chatBox");
  messageInput = document.getElementById("messageInput");

  document.getElementById("currentUser").textContent =
    `👋 ${CURRENT_USERNAME}`;

  document.getElementById("sendBtn").onclick = sendMessage;

  messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendMessage();
  });

  document.getElementById("logoutBtn").onclick = () => {
    localStorage.clear();
    window.location.href = "index.html";
  };

  // 🔁 RESTORE CHAT AFTER REFRESH
  const last = localStorage.getItem("activeChat");
  if (last) {
    const wait = setInterval(() => {
      if (window.identityKeyPair && socket.connected) {
        clearInterval(wait);
        openChat(last);
      }
    }, 100);
  }
});
