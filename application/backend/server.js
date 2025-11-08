const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const express = require('express');
const cors = require('cors');
const { testConnection } = require('./src/config/db');

const app = express();

app.use(cors());

app.use(express.json());

// Serve static files from frontend
app.use(express.static(path.join(__dirname, '../frontend/src')));

// API routes
app.use('/', require('./src/routes'));

const PORT = process.env.PORT || 3000;

// Start server and test database connection
app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  await testConnection();
});
