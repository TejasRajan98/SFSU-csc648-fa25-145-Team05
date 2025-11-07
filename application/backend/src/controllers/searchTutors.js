const tutors = [
  {
    id: 1,
    name: 'Ethan Park',
    subjects: ['Computer Science', 'Python', 'Data Structures'],
    rating: 4.9,
    bio: 'CS tutor focusing on Python and algorithms.'
  },
  {
    id: 2,
    name: 'Alice Chen',
    subjects: ['Essay Writing', 'English', 'Literature'],
    rating: 4.8,
    bio: 'Helps with thesis statements and editing.'
  },
  {
    id: 3,
    name: 'Jasmine Patel',
    subjects: ['Physics', 'Calculus'],
    rating: 4.7,
    bio: 'Explains concepts with real-world intuition.'
  },
  {
    id: 4,
    name: 'Ben Johnson',
    subjects: ['History', 'World History', 'Essay Writing'],
    rating: 4.6,
    bio: 'Primary/secondary sources and argument flow.'
  }
];

exports.search = (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  const subject = (req.query.subject || '').trim().toLowerCase();
  const minRating = parseFloat(req.query.minRating || '0');

  let results = tutors.slice();

  if (q) {
    results = results.filter(t =>
      (t.name + ' ' + t.subjects.join(' ') + ' ' + (t.bio || '')).toLowerCase().includes(q)
    );
  }

  if (subject) {
    results = results.filter(t =>
      t.subjects.some(s => s.toLowerCase() === subject)
    );
  }

  if (!Number.isNaN(minRating) && minRating > 0) {
    results = results.filter(t => t.rating >= minRating);
  }

  res.json({ count: results.length, tutors: results });
};
