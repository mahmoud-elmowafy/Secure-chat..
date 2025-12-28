// ==========================================
// backend/controllers/messageController.js
// UPDATED FOR DOUBLE ENCRYPTION
// ==========================================

import db from "../data/db.js";

/**
 * GET MESSAGES FOR A USER
 * (used on refresh)
 */
export const getMessagesForUser = async (req, res) => {
  try {
    const username = req.user.username;

    const [rows] = await db.query(
      `
      SELECT
        sender_username,
        recipient_username,
        ciphertext_for_sender,
        iv_for_sender,
        ciphertext_for_receiver,
        iv_for_receiver,
        created_at
      FROM messages
      WHERE sender_username = ? OR recipient_username = ?
      ORDER BY created_at ASC
      `,
      [username, username]
    );

    res.json(rows);
  } catch (err) {
    console.error("❌ Error fetching messages:", err);
    res.status(500).json({ error: "Failed to load messages" });
  }
};

/**
 * ADD MESSAGE (DOUBLE ENCRYPTED)
 */
export const addMessage = async (req, res) => {
  try {
    const {
      senderUsername,
      recipientUsername,
      ciphertextForSender,
      ivForSender,
      ciphertextForReceiver,
      ivForReceiver,
    } = req.body;

    if (
      !senderUsername ||
      !recipientUsername ||
      !ciphertextForSender ||
      !ciphertextForReceiver
    ) {
      return res.status(400).json({ error: "Invalid payload" });
    }

    const [result] = await db.query(
      `
      INSERT INTO messages (
        sender_username,
        recipient_username,
        ciphertext_for_sender,
        iv_for_sender,
        ciphertext_for_receiver,
        iv_for_receiver,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, NOW())
      `,
      [
        senderUsername,
        recipientUsername,
        ciphertextForSender,
        ivForSender,
        ciphertextForReceiver,
        ivForReceiver,
      ]
    );

    res.json({
      id: result.insertId,
      ok: true,
    });
  } catch (err) {
    console.error("❌ Failed to save message:", err);
    res.status(500).json({ error: "Failed to save message" });
  }
};
