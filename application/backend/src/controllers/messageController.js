const { pool } = require('../config/db');

/**
 * Send a session join request to a tutor
 * Creates a message in the messages table from the student to the tutor
 */
const sendSessionRequest = async (req, res) => {
  // Check if user is logged in
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in to send a request'
    });
  }

  const studentId = req.session.userId;
  const { sessionId, tutorId, message } = req.body;

  // Validate required fields
  if (!sessionId || !tutorId) {
    return res.status(400).json({
      success: false,
      message: 'Session ID and Tutor ID are required'
    });
  }

  try {
    // Verify the session exists and get its details
    const [sessions] = await pool.query(
      `SELECT s.session_id, s.tutor_id, s.start_time, s.session_type,
              sub.name as subject_name
       FROM sessions s
       LEFT JOIN tutor_subjects ts ON s.tutor_id = ts.tutor_user_id
       LEFT JOIN subjects sub ON ts.subject_id = sub.subject_id
       WHERE s.session_id = ?
       LIMIT 1`,
      [sessionId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    const session = sessions[0];

    // Verify the tutor ID matches the session's tutor
    if (session.tutor_id !== parseInt(tutorId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid tutor for this session'
      });
    }

    // Prevent students from requesting their own sessions (if they're also a tutor)
    if (studentId === session.tutor_id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot request to join your own session'
      });
    }

    // Get the student's name for the message
    const [students] = await pool.query(
      'SELECT first_name, last_name FROM users WHERE user_id = ?',
      [studentId]
    );

    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    const studentName = `${students[0].first_name} ${students[0].last_name}`;

    // Format the session date/time for the message
    const sessionDate = new Date(session.start_time);
    const formattedDate = sessionDate.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    const formattedTime = sessionDate.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });

    // Build the message content
    const sessionType = session.session_type === 'one_on_one' ? 'One-on-One' : 'Group';
    const subjectName = session.subject_name || 'Tutoring';

    // Create subject line for session request
    const messageSubject = `Session Request - ${subjectName} (${formattedDate})`;

    let messageContent = `${studentName} would like to join your ${sessionType} session.\n\n`;
    messageContent += `Session: ${subjectName}\n`;
    messageContent += `Date: ${formattedDate}\n`;
    messageContent += `Time: ${formattedTime}\n`;

    if (message && message.trim()) {
      messageContent += `\nMessage from student:\n"${message.trim()}"`;
    }

    // Insert the message into the messages table
    const [result] = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, subject, message_content)
       VALUES (?, ?, ?, ?)`,
      [studentId, tutorId, messageSubject, messageContent]
    );

    return res.status(201).json({
      success: true,
      message: 'Your request has been sent to the tutor',
      messageId: result.insertId
    });

  } catch (error) {
    console.error('Error sending session request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send request. Please try again.'
    });
  }
};

/**
 * Get inbox messages (messages received by the current user)
 */
const getInboxMessages = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in to view messages'
    });
  }

  const userId = req.session.userId;

  try {
    const [messages] = await pool.query(
      `SELECT
        m.message_id,
        m.sender_id,
        CONCAT(u.first_name, ' ', u.last_name) AS sender_name,
        u.email AS sender_email,
        m.subject,
        m.message_content,
        m.time_sent,
        m.is_read
      FROM messages m
      INNER JOIN users u ON m.sender_id = u.user_id
      WHERE m.receiver_id = ?
      ORDER BY m.time_sent DESC`,
      [userId]
    );

    return res.json({
      success: true,
      messages: messages.map(msg => ({
        id: msg.message_id,
        from: msg.sender_name,
        fromId: msg.sender_id,
        fromEmail: msg.sender_email,
        subject: msg.subject || 'No Subject',
        body: msg.message_content,
        date: msg.time_sent,
        unread: !msg.is_read
      }))
    });
  } catch (error) {
    console.error('Error fetching inbox messages:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch messages'
    });
  }
};

/**
 * Get sent messages (messages sent by the current user)
 */
const getSentMessages = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in to view messages'
    });
  }

  const userId = req.session.userId;

  try {
    const [messages] = await pool.query(
      `SELECT
        m.message_id,
        m.receiver_id,
        CONCAT(u.first_name, ' ', u.last_name) AS receiver_name,
        u.email AS receiver_email,
        m.subject,
        m.message_content,
        m.time_sent,
        m.is_read
      FROM messages m
      INNER JOIN users u ON m.receiver_id = u.user_id
      WHERE m.sender_id = ?
      ORDER BY m.time_sent DESC`,
      [userId]
    );

    return res.json({
      success: true,
      messages: messages.map(msg => ({
        id: msg.message_id,
        to: msg.receiver_name,
        toId: msg.receiver_id,
        toEmail: msg.receiver_email,
        subject: msg.subject || 'No Subject',
        body: msg.message_content,
        date: msg.time_sent,
        read: !!msg.is_read
      }))
    });
  } catch (error) {
    console.error('Error fetching sent messages:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch messages'
    });
  }
};

/**
 * Send a new message to another user
 */
const sendMessage = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in to send messages'
    });
  }

  const senderId = req.session.userId;
  const { receiverId, receiverEmail, subject, message } = req.body;

  // Need either receiverId or receiverEmail
  if (!receiverId && !receiverEmail) {
    return res.status(400).json({
      success: false,
      message: 'Recipient is required'
    });
  }

  if (!subject || !subject.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Subject is required'
    });
  }

  if (!message || !message.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Message content is required'
    });
  }

  try {
    let targetUserId = receiverId;

    // If email provided instead of ID, look up the user
    if (!targetUserId && receiverEmail) {
      const [users] = await pool.query(
        'SELECT user_id FROM users WHERE email = ?',
        [receiverEmail.trim().toLowerCase()]
      );

      if (users.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Recipient not found. Please check the email address.'
        });
      }

      targetUserId = users[0].user_id;
    }

    // Prevent sending to self
    if (parseInt(targetUserId) === senderId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot send a message to yourself'
      });
    }

    // Verify recipient exists
    const [recipient] = await pool.query(
      'SELECT user_id, first_name, last_name FROM users WHERE user_id = ?',
      [targetUserId]
    );

    if (recipient.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Recipient not found'
      });
    }

    // Insert the message
    const [result] = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, subject, message_content)
       VALUES (?, ?, ?, ?)`,
      [senderId, targetUserId, subject.trim(), message.trim()]
    );

    return res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      messageId: result.insertId,
      recipient: `${recipient[0].first_name} ${recipient[0].last_name}`
    });

  } catch (error) {
    console.error('Error sending message:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send message. Please try again.'
    });
  }
};

/**
 * Mark a message as read
 */
const markMessageAsRead = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in'
    });
  }

  const userId = req.session.userId;
  const messageId = req.params.id;

  try {
    // Only mark as read if the user is the receiver
    const [result] = await pool.query(
      `UPDATE messages SET is_read = 1
       WHERE message_id = ? AND receiver_id = ?`,
      [messageId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Message not found or you do not have permission'
      });
    }

    return res.json({
      success: true,
      message: 'Message marked as read'
    });
  } catch (error) {
    console.error('Error marking message as read:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update message'
    });
  }
};

/**
 * Get unread message count for the current user
 */
const getUnreadCount = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in'
    });
  }

  const userId = req.session.userId;

  try {
    const [result] = await pool.query(
      `SELECT COUNT(*) AS unread_count
       FROM messages
       WHERE receiver_id = ? AND is_read = 0`,
      [userId]
    );

    return res.json({
      success: true,
      unreadCount: result[0].unread_count
    });
  } catch (error) {
    console.error('Error getting unread count:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to get unread count'
    });
  }
};

/**
 * Search users by email or name (for compose autocomplete)
 */
const searchUsers = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in'
    });
  }

  const query = (req.query.q || '').trim();
  const userId = req.session.userId;

  if (query.length < 2) {
    return res.json({
      success: true,
      users: []
    });
  }

  try {
    const [users] = await pool.query(
      `SELECT user_id, email, first_name, last_name, role
       FROM users
       WHERE user_id != ?
         AND (
           email LIKE ? OR
           CONCAT(first_name, ' ', last_name) LIKE ?
         )
       LIMIT 10`,
      [userId, `%${query}%`, `%${query}%`]
    );

    return res.json({
      success: true,
      users: users.map(u => ({
        id: u.user_id,
        email: u.email,
        name: `${u.first_name} ${u.last_name}`,
        role: u.role
      }))
    });
  } catch (error) {
    console.error('Error searching users:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to search users'
    });
  }
};

/**
 * Delete a message (permanently removes from database)
 */
const deleteMessage = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in'
    });
  }

  const userId = req.session.userId;
  const messageId = req.params.id;

  try {
    // First verify the user owns this message (either sender or receiver)
    const [messages] = await pool.query(
      `SELECT sender_id, receiver_id FROM messages WHERE message_id = ?`,
      [messageId]
    );

    if (messages.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    const message = messages[0];

    // Only allow deletion if user is the sender or receiver
    if (message.sender_id !== userId && message.receiver_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to delete this message'
      });
    }

    // Delete the message
    await pool.query(
      `DELETE FROM messages WHERE message_id = ?`,
      [messageId]
    );

    return res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting message:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete message'
    });
  }
};

module.exports = {
  sendSessionRequest,
  getInboxMessages,
  getSentMessages,
  sendMessage,
  markMessageAsRead,
  getUnreadCount,
  searchUsers,
  deleteMessage
};
