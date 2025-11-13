const { pool } = require('../config/db');

exports.getSubjects = async (req, res) => {
  try {
    // Get only subjects that have verified tutors
    const query = `
      SELECT DISTINCT s.subject_id as id, s.name
      FROM subjects s
      INNER JOIN tutor_subjects ts ON s.subject_id = ts.subject_id
      INNER JOIN tutor_profiles tp ON ts.tutor_user_id = tp.user_id
      WHERE tp.verification_status = 'verified'
      ORDER BY s.name ASC
    `;

    const [rows] = await pool.execute(query);
    res.json(rows);

  } catch (error) {
    console.error('Database error fetching subjects:', error.message);
    res.status(500).json({
      error: 'Failed to fetch subjects',
      message: error.message
    });
  }
};

exports.getDepartments = async (req, res) => {
  try {
    const query = `
      SELECT d.department_id AS id, d.code, d.name
      FROM departments d
      ORDER BY d.code ASC, d.name ASC
    `;
    const [rows] = await pool.execute(query);
    res.json(rows);
  } catch (error) {
    console.error('Database error fetching departments:', error.message);
    res.status(500).json({
      error: 'Failed to fetch departments',
      message: error.message
    });
  }
};


//courses dropdown
exports.getCourses = async (req, res) => {
  try {
    const query = `
      SELECT c.course_id AS id, c.code, c.name
      FROM courses c
      ORDER BY c.code ASC, c.name ASC
    `;
    const [rows] = await pool.execute(query);
    res.json(rows);
  } catch (error) {
    console.error('Database error fetching courses:', error.message);
    res.status(500).json({
      error: 'Failed to fetch courses',
      message: error.message
    });
  }
};

exports.search = async (req, res) => {
  try {
    const q = (req.query.q || '').trim();
    const subject = (req.query.subject || '').trim();
    const minRating = parseFloat(req.query.minRating || '0');
    const startDate = req.query.startDate || '';
    const endDate = req.query.endDate || '';

    //new
    const department = (req.query.department || '').trim();
    const course = (req.query.course || '').trim(); 

    // ===== SEARCH SESSIONS =====
    let sessionQuery = `
      SELECT DISTINCT
        sess.session_id,
        sess.start_time,
        sess.end_time,
        sess.session_type,
        sess.capacity,
        sess.location_details,
        sess.status,
        CONCAT(u.first_name, ' ', u.last_name) as tutor_name,
        u.user_id as tutor_id,
        COALESCE(tr.rating_avg, 0) as tutor_rating,
        GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') as subjects,
        
        c.code AS course_code,
        c.name AS course_name,
        d.code AS department_code,
        d.name AS department_name

      FROM sessions sess
      INNER JOIN users u ON sess.tutor_id = u.user_id
      INNER JOIN tutor_profiles tp ON u.user_id = tp.user_id
      LEFT JOIN tutor_ratings tr ON u.user_id = tr.tutor_user_id
      LEFT JOIN tutor_subjects ts ON u.user_id = ts.tutor_user_id
      LEFT JOIN subjects s ON ts.subject_id = s.subject_id
      WHERE tp.verification_status = 'verified'
        AND sess.status IN ('scheduled', 'active')
    `;

    const sessionParams = [];
    
    // Filter for sessions
    if (q) {
      sessionQuery += ` AND (
        CONCAT(u.first_name, ' ', u.last_name) LIKE ? OR
        s.name LIKE ?
      )`;
      const searchPattern = `%${q}%`;
      sessionParams.push(searchPattern, searchPattern, searchPattern, searchPattern,);
    }

    // Subject filter for sessions
    if (subject) {
      sessionQuery += ` AND s.name LIKE ?`;
      sessionParams.push(`%${subject}%`);
    }

    if (department) {
      sessionQuery += ' AND (d.code = ? OR d.name LIKE ?)';
      sessionParams.push(department, `%${department}%`);
    }
    
    // Course filter for sessions
    if (course) {
      sessionQuery += ' AND (c.code = ? OR c.name LIKE ?)';
      sessionParams.push(course, `%${course}%`);
    }

    // Minimum rating filter for sessions
    if (!Number.isNaN(minRating) && minRating > 0) {
      sessionQuery += ' AND COALESCE(tr.rating_avg, 0) >= ?';
      sessionParams.push(minRating);
    }

    // Date range filters for sessions
    if (startDate) {
      // Filter sessions that start on or after the beginning of startDate
      sessionQuery += ` AND DATE(sess.start_time) >= ?`;
      sessionParams.push(startDate);
    }

    if (endDate) {
      // Filter sessions that end on or before the end of endDate
      sessionQuery += ` AND DATE(sess.end_time) <= ?`;
      sessionParams.push(endDate);
    }

    sessionQuery += `
      GROUP BY sess.session_id, sess.start_time, sess.end_time, sess.session_type,
               sess.capacity, sess.location_details, sess.status,
               u.user_id, u.first_name, u.last_name, tr.rating_avg
      ORDER BY sess.start_time ASC
    `;

    // ===== SEARCH TUTORS =====
    let tutorQuery = `
      SELECT DISTINCT
        u.user_id as id,
        CONCAT(u.first_name, ' ', u.last_name) as name,
        tp.description as bio,
        COALESCE(tr.rating_avg, 0) as rating,
        GROUP_CONCAT(DISTINCT s.name ORDER BY s.name SEPARATOR ', ') as subjects
        GROUP_CONCAT(DISTINCT c.code ORDER BY c.code SEPARATOR ', ') as course_codes,
        GROUP_CONCAT(DISTINCT c.name ORDER BY c.name SEPARATOR ', ') as course_names,
        GROUP_CONCAT(DISTINCT d.code ORDER BY d.code SEPARATOR ', ') as department_codes,
        GROUP_CONCAT(DISTINCT d.name ORDER BY d.name SEPARATOR ', ') as department_names
      FROM users u
      INNER JOIN tutor_profiles tp ON u.user_id = tp.user_id
      LEFT JOIN tutor_ratings tr ON u.user_id = tr.tutor_user_id
      LEFT JOIN tutor_subjects ts ON u.user_id = ts.tutor_user_id
      LEFT JOIN subjects s ON ts.subject_id = s.subject_id
      WHERE tp.verification_status = 'verified'
    `;

    const tutorParams = [];

    // Add search query filter for tutors
    if (q) {
      tutorQuery += ` AND (
        CONCAT(u.first_name, ' ', u.last_name) LIKE ? OR
        tp.description LIKE ? OR
        s.name LIKE ?
        c.code LIKE ? OR
        c.name LIKE ? 
      )`;
      const searchPattern = `%${q}%`;
      tutorParams.push(searchPattern, searchPattern, searchPattern, searchPattern, searchPattern);
    }

    // Add subject filter for tutors
    if (subject) {
      tutorQuery += ` AND s.name LIKE ?`;
      tutorParams.push(`%${subject}%`);
    }
    // Department filter for tutors
      if (department) {
      tutorQuery += ' AND (d.code = ? OR d.name LIKE ?)';
      tutorParams.push(department, `%${department}%`);
    }

    // Course filter for tutors
    if (course) {
      tutorQuery += ' AND (c.code = ? OR c.name LIKE ?)';
      tutorParams.push(course, `%${course}%`);
    }
    // Add minimum rating filter for tutors
    if (!Number.isNaN(minRating) && minRating > 0) {
      tutorQuery += ` AND COALESCE(tr.rating_avg, 0) >= ?`;
      tutorParams.push(minRating);
    }

    tutorQuery += `
      GROUP BY u.user_id, u.first_name, u.last_name, tp.description, tr.rating_avg
      ORDER BY COALESCE(tr.rating_avg, 0) DESC
    `;



    // Execute both queries
    const [sessionRows] = await pool.execute(sessionQuery, sessionParams);
    const [tutorRows] = await pool.execute(tutorQuery, tutorParams);

    // Transform session results
    const sessions = sessionRows.map(row => ({
      session_id: row.session_id,
      start_time: row.start_time,
      end_time: row.end_time,
      session_type: row.session_type,
      capacity: row.capacity,
      location_details: row.location_details,
      status: row.status,
      tutor_name: row.tutor_name,
      tutor_id: row.tutor_id,
      tutor_rating: parseFloat(row.tutor_rating) || 0,
      subjects: row.subjects ? row.subjects.split(', ') : [],
      department: {
        code: row.department_code || null,
        name: row.department_name || null
      },
      course: {
        code: row.course_code || null,
        name: row.course_name || null
      }
    }));

    // Transform tutor results
    const tutors = tutorRows.map(row => ({
      id: row.id,
      name: row.name,
      rating: parseFloat(row.rating) || 0,
      bio: row.bio || '',
      subjects: row.subjects ? row.subjects.split(', ') : [],
      departments: row.department_names
        ? row.department_names.split(', ')
        : [],
      departmentCodes: row.department_codes
        ? row.department_codes.split(', ')
        : [],
      courses: row.course_names ? row.course_names.split(', ') : [],
      courseCodes: row.course_codes ? row.course_codes.split(', ') : []
    }));

    res.json({
      sessions: {
        count: sessions.length,
        results: sessions
      },
      tutors: {
        count: tutors.length,
        results: tutors
      }
    });

  } catch (error) {
    console.error('Database error:', error.message);
    res.status(500).json({
      error: 'Database query failed',
      message: error.message
    });
  }
};
