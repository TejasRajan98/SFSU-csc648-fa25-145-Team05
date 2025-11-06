require('dotenv').config();

const express = require('express');
const path = require('path');
const routes = require('./src/routes'); 

const app = express();

app.use(express.json());

app.use(express.static(path.join(__dirname, 'src', 'public')));

app.use('/', routes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
