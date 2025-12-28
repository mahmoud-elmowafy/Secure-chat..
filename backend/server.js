// ========================
// server.js (FINAL – STABLE + DOUBLE ENCRYPT)
// ========================

import express from "express";
import http from "http";
import { Server } from "socket.io";
import cors from "cors";
import path from "path";
import dotenv from "dotenv";

import authRoutes from "./routes/authRoutes.js";
import messageRoutes from "./routes/messageRoutes.js";

import db from "./data/db.js";
import Message from "./models/messageModel.js";
import UserKey from "./models/userKeyModel.js";

dotenv.config();

// -----------------------
// APP + SOCKET
// -----------------------
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*" },
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(process.cwd(), "public")));

app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

app.get("/", (req, res) => {
  res.sendFile(path.join(process.cwd(), "public", "index.html"));
});

// -----------------------
// TEST DB CONNECTION
// -----------------------
(async () => {
  try {
    await db.query("SELECT 1");
    console.log("✅ MySQL connected");
  } catch (err) {
    console.error("❌ MySQL error:", err.message);
  }
})();

// ---------------------------
// PUBLIC KEY STORAGE
// ---------------------------
app.post("/api/uploadKey", async (req, res) => {
  const { username, publicKeyBase64 } = req.body;
  if (!username || !publicKeyBase64) {
    return res.status(400).json({ error: "username + key required" });
  }

  await UserKey.upsertUserKey({ username, publicKeyBase64 });
  res.json({ ok: true });
});

app.get("/api/userKey/:username", async (req, res) => {
  const key = await UserKey.getPublicKeyByUsername(req.params.username);
  if (!key) return res.status(404).json({ error: "Key not found" });
  res.json({ publicKeyBase64: key });
});

// ---------------------------
// ONLINE USERS
// ---------------------------
const onlineUsers = new Map(); // username -> socketId

io.on("connection", (socket) => {
  console.log("🟢 Socket connected:", socket.id);

  socket.on("register", (username) => {
    if (!username) return;

    onlineUsers.set(username, socket.id);

    io.emit(
      "onlineUsers",
      [...onlineUsers.keys()].map((u) => ({ username: u }))
    );
  });

  // -------------------------
  // SEND MESSAGE (DOUBLE ENCRYPT)
  // -------------------------
  socket.on("sendMessage", async (msg) => {
    try {
      const {
        from,
        to,
        ciphertextForReceiver,
        ivForReceiver,
        ciphertextForSender,
        ivForSender,
        time,
      } = msg;

      if (
        !from ||
        !to ||
        !ciphertextForReceiver ||
        !ciphertextForSender
      ) {
        console.log("❌ Invalid message payload:", msg);
        return;
      }

      // SAVE TO DB (BOTH COPIES)
      await Message.createMessage({
        senderUsername: from,
        recipientUsername: to,
        ciphertextForReceiver,
        ivForReceiver,
        ciphertextForSender,
        ivForSender,
      });

      // REALTIME DELIVERY
      const toSocket = onlineUsers.get(to);
      const fromSocket = onlineUsers.get(from);

   if (toSocket) io.to(toSocket).emit("incomingMessage", msg);
if (fromSocket) io.to(fromSocket).emit("incomingMessage", msg);


    } catch (err) {
      console.error("❌ Message error:", err);
    }
  });

  socket.on("disconnect", () => {
    for (const [username, sid] of onlineUsers.entries()) {
      if (sid === socket.id) {
        onlineUsers.delete(username);
        break;
      }
    }

    io.emit(
      "onlineUsers",
      [...onlineUsers.keys()].map((u) => ({ username: u }))
    );

    console.log("🔴 Disconnected:", socket.id);
  });
});

// ---------------------------
// START SERVER
// ---------------------------
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
