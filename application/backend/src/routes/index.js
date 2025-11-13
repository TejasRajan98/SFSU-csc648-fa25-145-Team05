const express = require('express');
const router = express.Router();

const searchController = require('../controllers/searchController');

router.get('/health', (req, res) => {
  res.json({ ok: true, message: 'server is running' });
});

router.get('/api/subjects', searchController.getSubjects);

router.get('/api/search', searchController.search);

router.get('/api/departments', searchController.getDepartments);

router.get('/api/courses', searchController.getCourses);

module.exports = router;
