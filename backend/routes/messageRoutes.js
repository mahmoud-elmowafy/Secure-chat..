// ============================================
// backend/routes/messageRoutes.js
// FINAL – DOUBLE ENCRYPTION ONLY
// ============================================

import express from "express";
import { verifyToken } from "../controllers/authController.js";
import Message from "../models/messageController.js";

const router = express.Router();

/**
 * 🔐 PRIVATE MESSAGES FOR LOGGED USER
 * Used for REFRESH
 */
router.get("/user/:username", verifyToken, async (req, res) => {
  try {
    const username = req.params.username;

    // security check
    if (username !== req.user.username) {
      return res.status(403).json({ error: "Access denied" });
    }

    const rows = await Message.getMessagesForUser(username);
    res.json(rows);
  } catch (err) {
    console.error("❌ Failed to fetch messages:", err);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;
