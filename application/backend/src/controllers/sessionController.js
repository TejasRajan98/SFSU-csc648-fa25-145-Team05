const { pool } = require('../config/db');

/**
 * Create a new tutoring session
 */
const createSession = async (req, res) => {
  const userId = req.session?.userId;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated'
    });
  }

  try {
    const { title, sessionType, courseIds, startTime, endTime, capacity, locationDetails } = req.body;

    // Validate required fields
    if (!title || !sessionType || !courseIds || !startTime || !endTime || !capacity) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: title, sessionType, courseIds, startTime, endTime, and capacity are required'
      });
    }

    // Validate courseIds is an array
    if (!Array.isArray(courseIds) || courseIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one course must be selected'
      });
    }

    // Validate title length
    if (title.trim().length > 150) {
      return res.status(400).json({
        success: false,
        message: 'Session title must be 150 characters or less'
      });
    }

    // Validate session type
    if (!['open', 'one_on_one'].includes(sessionType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid session type. Must be "open" or "one_on_one"'
      });
    }

    // Verify user is a tutor
    const [tutorCheck] = await pool.query(
      'SELECT user_id FROM users WHERE user_id = ? AND role = "Tutor"',
      [userId]
    );

    if (tutorCheck.length === 0) {
      return res.status(403).json({
        success: false,
        message: 'Only tutors can create sessions'
      });
    }

    // Verify all courses exist and tutor is associated with them
    const placeholders = courseIds.map(() => '?').join(',');
    const [courseCheck] = await pool.query(
      `SELECT tc.course_id, c.course_title, c.course_number, d.code as department_code
       FROM tutor_courses tc
       JOIN courses c ON tc.course_id = c.course_id
       JOIN departments d ON c.department_id = d.department_id
       WHERE tc.tutor_user_id = ? AND tc.course_id IN (${placeholders})`,
      [userId, ...courseIds]
    );

    if (courseCheck.length !== courseIds.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more courses not found or you are not registered to tutor them'
      });
    }

    // Validate times
    const startDate = new Date(startTime);
    const endDate = new Date(endTime);
    const now = new Date();

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date/time format'
      });
    }

    if (startDate <= now) {
      return res.status(400).json({
        success: false,
        message: 'Session must be scheduled in the future'
      });
    }

    if (endDate <= startDate) {
      return res.status(400).json({
        success: false,
        message: 'End time must be after start time'
      });
    }

    // Validate capacity
    const capacityNum = parseInt(capacity);
    if (isNaN(capacityNum) || capacityNum < 1 || capacityNum > 50) {
      return res.status(400).json({
        success: false,
        message: 'Capacity must be between 1 and 50'
      });
    }

    // For one-on-one sessions, enforce capacity of 1
    const finalCapacity = sessionType === 'one_on_one' ? 1 : capacityNum;

    // Format datetime for MySQL - preserve the local time as-is (don't convert to UTC)
    // Input format is "YYYY-MM-DDTHH:mm:ss", we just need to replace T with space
    const formatDateForMySQL = (dateStr) => {
      return dateStr.replace('T', ' ');
    };

    // Create the session
    const [sessionResult] = await pool.query(
      `INSERT INTO sessions (tutor_id, title, start_time, end_time, session_type, capacity, location_details, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'scheduled')`,
      [
        userId,
        title.trim(),
        formatDateForMySQL(startTime),
        formatDateForMySQL(endTime),
        sessionType,
        finalCapacity,
        locationDetails || null
      ]
    );

    const sessionId = sessionResult.insertId;

    // Link the session to all selected courses
    const courseInserts = courseIds.map(courseId => [sessionId, courseId]);
    await pool.query(
      'INSERT INTO session_courses (session_id, course_id) VALUES ?',
      [courseInserts]
    );

    // Build course names string for response
    const courseNames = courseCheck.map(c => `${c.department_code} ${c.course_number}`).join(', ');

    return res.status(201).json({
      success: true,
      message: 'Session created successfully',
      data: {
        sessionId: sessionId,
        title: title.trim(),
        sessionType: sessionType,
        courseIds: courseIds,
        courseNames: courseNames,
        startTime: startTime,
        endTime: endTime,
        capacity: finalCapacity,
        locationDetails: locationDetails
      }
    });

  } catch (error) {
    console.error('Error creating session:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create session'
    });
  }
};

/**
 * Get a specific session by ID
 */
const getSessionById = async (req, res) => {
  const { id } = req.params;

  try {
    const [sessions] = await pool.query(
      `SELECT
        s.session_id,
        s.tutor_id,
        s.title,
        s.start_time,
        s.end_time,
        s.session_type,
        s.capacity,
        s.location_details,
        s.status,
        s.created_at,
        u.first_name as tutor_first_name,
        u.last_name as tutor_last_name,
        GROUP_CONCAT(DISTINCT CONCAT(d.code, ' ', c.course_number) SEPARATOR ', ') as course_names,
        COUNT(DISTINCT sa.user_id) as enrolled_count
      FROM sessions s
      JOIN users u ON s.tutor_id = u.user_id
      LEFT JOIN session_courses sc ON s.session_id = sc.session_id
      LEFT JOIN courses c ON sc.course_id = c.course_id
      LEFT JOIN departments d ON c.department_id = d.department_id
      LEFT JOIN session_attendees sa ON s.session_id = sa.session_id
      WHERE s.session_id = ?
      GROUP BY s.session_id`,
      [id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: sessions[0]
    });

  } catch (error) {
    console.error('Error fetching session:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch session'
    });
  }
};

/**
 * Delete a session (only by the tutor who created it)
 */
const deleteSession = async (req, res) => {
  const userId = req.session?.userId;
  const { id } = req.params;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated'
    });
  }

  try {
    // Verify the session exists and belongs to this tutor
    const [sessions] = await pool.query(
      'SELECT session_id, tutor_id, status FROM sessions WHERE session_id = ?',
      [id]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Session not found'
      });
    }

    if (sessions[0].tutor_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own sessions'
      });
    }

    // Delete related records first (session_courses, session_attendees)
    await pool.query('DELETE FROM session_courses WHERE session_id = ?', [id]);
    await pool.query('DELETE FROM session_attendees WHERE session_id = ?', [id]);

    // Delete the session
    await pool.query('DELETE FROM sessions WHERE session_id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Session deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting session:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete session'
    });
  }
};

module.exports = {
  createSession,
  getSessionById,
  deleteSession
};
