// ==========================================
// backend/models/messageModel.js
// ==========================================
import db from "../data/db.js";

/**
 * CREATE MESSAGE
 * Stores TWO encrypted copies:
 * - for receiver
 * - for sender
 */
async function createMessage({
  senderUsername,
  recipientUsername = null, // null = public (not used later)
  ciphertextForReceiver,
  ivForReceiver,
  ciphertextForSender,
  ivForSender,
}) {
  const [result] = await db.query(
    `
    INSERT INTO messages (
      sender_username,
      recipient_username,
      ciphertext_for_receiver,
      iv_for_receiver,
      ciphertext_for_sender,
      iv_for_sender,
      created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, NOW())
    `,
    [
      senderUsername,
      recipientUsername,
      ciphertextForReceiver,
      ivForReceiver,
      ciphertextForSender,
      ivForSender,
    ]
  );

  return { id: result.insertId };
}

/**
 * GET PRIVATE MESSAGES FOR USER
 * (used on refresh)
 */
async function getMessagesForUser(username) {
  const [rows] = await db.query(
    `
    SELECT
      sender_username,
      recipient_username,
      ciphertext_for_receiver,
      iv_for_receiver,
      ciphertext_for_sender,
      iv_for_sender,
      created_at
    FROM messages
    WHERE sender_username = ? OR recipient_username = ?
    ORDER BY created_at ASC
    `,
    [username, username]
  );

  return rows;
}

export default {
  createMessage,
  getMessagesForUser,
};
