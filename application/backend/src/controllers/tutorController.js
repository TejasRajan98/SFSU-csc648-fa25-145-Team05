const { pool } = require('../config/db');

/**
 * Submit a tutor application
 * Creates a tutor_profiles record with verification_status = 'pending'
 */
const applyToBeTutor = async (req, res) => {
  // Check if user is logged in
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'You must be logged in to apply'
    });
  }

  const userId = req.session.userId;
  const { yearsExperience, hourlyRate, description, bio } = req.body;

  // Validate required fields
  if (yearsExperience === undefined || !hourlyRate || !description || !bio) {
    return res.status(400).json({
      success: false,
      message: 'All fields are required'
    });
  }

  try {
    // Check if user is already a tutor
    const [existingUser] = await pool.query(
      'SELECT role FROM users WHERE user_id = ?',
      [userId]
    );

    if (existingUser.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (existingUser[0].role === 'Tutor') {
      return res.status(400).json({
        success: false,
        message: 'You are already a tutor'
      });
    }

    // Check if user already has a pending or rejected application
    const [existingApplication] = await pool.query(
      'SELECT verification_status FROM tutor_profiles WHERE user_id = ?',
      [userId]
    );

    if (existingApplication.length > 0) {
      const status = existingApplication[0].verification_status;
      if (status === 'pending') {
        return res.status(400).json({
          success: false,
          message: 'You already have a pending application'
        });
      }
      if (status === 'verified') {
        return res.status(400).json({
          success: false,
          message: 'Your application has already been approved'
        });
      }
      // If rejected, allow them to update their application
      await pool.query(
        `UPDATE tutor_profiles
         SET years_experience = ?, hourly_rate = ?, description = ?, bio = ?, verification_status = 'pending'
         WHERE user_id = ?`,
        [yearsExperience, hourlyRate, description, bio, userId]
      );

      return res.status(200).json({
        success: true,
        message: 'Your application has been resubmitted for review'
      });
    }

    // Create new tutor profile with pending status
    await pool.query(
      `INSERT INTO tutor_profiles (user_id, years_experience, hourly_rate, description, bio, verification_status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [userId, yearsExperience, hourlyRate, description, bio]
    );

    return res.status(201).json({
      success: true,
      message: 'Your tutor application has been submitted successfully'
    });

  } catch (error) {
    console.error('Error submitting tutor application:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit application. Please try again.'
    });
  }
};

/**
 * Get current user's application status
 */
const getApplicationStatus = async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({
      success: false,
      message: 'Not authenticated'
    });
  }

  const userId = req.session.userId;

  try {
    const [application] = await pool.query(
      `SELECT verification_status, years_experience, hourly_rate, description, bio
       FROM tutor_profiles WHERE user_id = ?`,
      [userId]
    );

    if (application.length === 0) {
      return res.status(200).json({
        success: true,
        hasApplication: false,
        status: null
      });
    }

    return res.status(200).json({
      success: true,
      hasApplication: true,
      status: application[0].verification_status,
      application: application[0]
    });

  } catch (error) {
    console.error('Error fetching application status:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch application status'
    });
  }
};

module.exports = {
  applyToBeTutor,
  getApplicationStatus
};
