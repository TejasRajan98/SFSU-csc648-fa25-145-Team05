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

    let messageContent = `[Session Request]\n\n`;
    messageContent += `${studentName} would like to join your ${sessionType} session.\n\n`;
    messageContent += `Session: ${subjectName}\n`;
    messageContent += `Date: ${formattedDate}\n`;
    messageContent += `Time: ${formattedTime}\n`;

    if (message && message.trim()) {
      messageContent += `\nMessage from student:\n"${message.trim()}"`;
    }

    // Insert the message into the messages table
    const [result] = await pool.query(
      `INSERT INTO messages (sender_id, receiver_id, message_content)
       VALUES (?, ?, ?)`,
      [studentId, tutorId, messageContent]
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

module.exports = {
  sendSessionRequest
};
