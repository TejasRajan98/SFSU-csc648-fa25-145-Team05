const pool = require('../models/db');

exports.search = async (req, res) => {
  try {
    const category = (req.query.category || '').trim();
    const q = (req.query.query || '').trim();

    let sql = `
      SELECT id, title, price, description, image, category
      FROM items
      WHERE 1=1
    `;
    const params = [];

    if (category && !['All', 'Default'].includes(category)) {
      sql += ' AND category = ?';
      params.push(category);
    }

    if (q) {
      sql += ' AND CONCAT_WS(" ", title, description) LIKE ?';
      params.push(`%${q}%`);
    }

    sql += ' ORDER BY id DESC';

    const [rows] = await pool.query(sql, params);

    res.json({ count: rows.length, items: rows });

  } catch (e) {
    console.error(e);

    res.status(500).json({ error: 'Search failed' });
  }
};
