const express = require('express');
const router = express.Router();

const searchController = require('../controllers/searchController');

router.get('/health', (req, res) => {
  res.json({ ok: true, message: 'server is running' });
});

router.get('/api/categories', (req, res) => {
  res.json(['Electronics', 'Books', 'Furniture', 'Computer Science', 'History']);
});

router.get('/api/search', searchController.search);

module.exports = router;
