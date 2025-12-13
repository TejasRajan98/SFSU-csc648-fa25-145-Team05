/**
 * Tutor Dashboard - Loads and displays tutor data from the database
 */

const API_BASE_URL = window.location.origin;

// Format date for display
function formatDate(dateString) {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// Format datetime for sessions
function formatDateTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

// Format time
function formatTime(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

// Load and populate tutor dashboard
async function loadTutorDashboard() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/tutor`, {
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 401) {
        window.location.href = 'auth/login.html';
        return;
      }
      throw new Error('Failed to load dashboard data');
    }

    const result = await response.json();
    if (result.success && result.data) {
      populateDashboard(result.data);
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
    showError('Failed to load dashboard data. Please refresh the page.');
  }
}

// Populate the dashboard with data
function populateDashboard(data) {
  const { profile, courses, sessions, stats } = data;

  // Update profile header
  const nameElement = document.querySelector('.profile-info h1');
  if (nameElement) {
    nameElement.textContent = `${profile.firstName} ${profile.lastName}`;
  }

  const subtitleElement = document.querySelector('.profile-subtitle');
  if (subtitleElement) {
    // Get unique subjects/departments from courses
    const subjects = [...new Set(courses.map(c => c.code.split(' ')[0]))].join(', ');
    subtitleElement.textContent = subjects ? `${subjects} Tutor` : 'Tutor';
  }

  // Update profile info grid
  updateInfoItem('Email', profile.email);
  updateInfoItem('Member Since', formatDate(profile.memberSince));
  updateInfoItem('Rating', stats.rating ? `${stats.rating} / 5.0` : 'No ratings yet');

  // Update bio
  const bioElement = document.querySelector('.bio-text');
  if (bioElement) {
    bioElement.textContent = profile.bio || profile.description || 'No bio added yet.';
  }

  // Update stats
  updateStat('Courses Offered', stats.coursesOffered);
  updateStat('Active Sessions', stats.activeSessions);
  updateStat('Students Helped', stats.studentsHelped);

  // Update courses
  populateCourses(courses, sessions);

  // Update sessions
  populateSessions(sessions);
}

// Update info item by label
function updateInfoItem(label, value) {
  const items = document.querySelectorAll('.info-item');
  items.forEach(item => {
    const labelElement = item.querySelector('.info-label');
    if (labelElement && labelElement.textContent === label) {
      const valueElement = item.querySelector('.info-value');
      if (valueElement) {
        valueElement.textContent = value;
      }
    }
  });
}

// Update stat by label
function updateStat(label, value) {
  const statCards = document.querySelectorAll('.stat-card');
  statCards.forEach(card => {
    const labelElement = card.querySelector('.stat-label');
    if (labelElement && labelElement.textContent === label) {
      const numberElement = card.querySelector('.stat-number');
      if (numberElement) {
        numberElement.textContent = value;
      }
    }
  });
}

// Calculate active students per course (from sessions)
function calculateActiveStudents(courseId, sessions) {
  const uniqueStudents = new Set();
  sessions.forEach(session => {
    if (session.status === 'scheduled' || session.status === 'active') {
      uniqueStudents.add(session.enrolledCount);
    }
  });
  return uniqueStudents.size;
}

// Populate courses grid
function populateCourses(courses, sessions) {
  const coursesGrid = document.querySelector('.courses-grid');
  if (!coursesGrid) return;

  if (courses.length === 0) {
    coursesGrid.innerHTML = `
      <div class="empty-state">
        <h3>No Courses</h3>
        <p>You haven't added any courses to tutor yet.</p>
      </div>
    `;
    return;
  }

  coursesGrid.innerHTML = courses.map(course => `
    <div class="course-card">
      <div class="course-header">
        <div>
          <h3>${escapeHtml(course.title)}</h3>
          <span class="course-code">${escapeHtml(course.code)}</span>
        </div>
      </div>
      <div class="course-meta">
        <div><strong>Credits:</strong> ${course.credits || 'N/A'}</div>
      </div>
      <div class="course-actions">
        <button class="btn btn-primary" onclick="viewStudents(${course.courseId})">View Students</button>
        <button class="btn btn-secondary" onclick="editCourse(${course.courseId})">Edit Details</button>
      </div>
    </div>
  `).join('');
}

// Get session status badge class
function getStatusClass(status) {
  switch (status) {
    case 'active':
      return 'status-active';
    case 'scheduled':
      return 'status-upcoming';
    case 'over':
      return 'status-completed';
    default:
      return 'status-upcoming';
  }
}

// Get session status display text
function getStatusText(status) {
  switch (status) {
    case 'active':
      return 'Active';
    case 'scheduled':
      return 'Upcoming';
    case 'over':
      return 'Completed';
    default:
      return 'Scheduled';
  }
}

// Populate sessions grid
function populateSessions(sessions) {
  const sessionsGrid = document.querySelector('.sessions-grid');
  if (!sessionsGrid) return;

  if (sessions.length === 0) {
    sessionsGrid.innerHTML = `
      <div class="empty-state">
        <h3>No Sessions</h3>
        <p>You haven't created any tutoring sessions yet.</p>
      </div>
    `;
    return;
  }

  sessionsGrid.innerHTML = sessions.map(session => {
    const isCompleted = session.status === 'over';
    const primaryBtnText = isCompleted ? 'View Summary' : 'Manage Session';
    const secondaryBtnText = isCompleted ? 'View Feedback' : 'View Enrollments';

    return `
    <div class="session-card">
      <div class="session-header">
        <h3>${session.sessionType === 'one_on_one' ? 'One-on-One' : 'Group'} Session</h3>
        <span class="session-status ${getStatusClass(session.status)}">${getStatusText(session.status)}</span>
      </div>
      <div class="session-info">
        <div class="session-info-item">
          <strong>Course:</strong> ${escapeHtml(session.courseNames)}
        </div>
        <div class="session-info-item">
          <strong>Date:</strong> ${formatDateTime(session.startTime)}
        </div>
        <div class="session-info-item">
          <strong>Time:</strong> ${formatTime(session.startTime)} - ${formatTime(session.endTime)}
        </div>
        ${session.locationDetails ? `
        <div class="session-info-item">
          <strong>Location:</strong> ${escapeHtml(session.locationDetails)}
        </div>` : ''}
        <div class="session-info-item">
          <strong>Enrolled:</strong> ${session.enrolledCount} / ${session.capacity} students
        </div>
      </div>
      <div class="session-actions">
        <button class="btn btn-primary" onclick="manageSession(${session.sessionId})">${primaryBtnText}</button>
        <button class="btn btn-secondary" onclick="viewEnrollments(${session.sessionId})">${secondaryBtnText}</button>
      </div>
    </div>
  `}).join('');
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Show error message
function showError(message) {
  const coursesGrid = document.querySelector('.courses-grid');
  if (coursesGrid) {
    coursesGrid.innerHTML = `
      <div class="empty-state">
        <h3>Error</h3>
        <p>${escapeHtml(message)}</p>
      </div>
    `;
  }
}

// Placeholder functions for button actions
function viewStudents(courseId) {
  console.log('View students for course:', courseId);
}

function editCourse(courseId) {
  console.log('Edit course:', courseId);
}

function manageSession(sessionId) {
  console.log('Manage session:', sessionId);
}

function viewEnrollments(sessionId) {
  console.log('View enrollments for session:', sessionId);
}

// Load dashboard when page loads
document.addEventListener('DOMContentLoaded', loadTutorDashboard);


// Manage Courses Modal Functions
function openManageCourseModal() {
  document.getElementById('manageCourseModal').style.display = 'flex';
}

function closeModal() {
  document.getElementById('manageCourseModal').style.display = 'none';
  const form = document.getElementById('courseForm');
  if (form) form.reset();
}

async function saveCourse() {
  const courseName = document.getElementById('courseName').value;
  const courseCode = document.getElementById('courseCode').value;
  const hourlyRate = document.getElementById('hourlyRate').value;
  const description = document.getElementById('courseDescription').value;

  try {
    const response = await fetch(`${API_BASE_URL}/api/tutor/courses`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        title: courseName,
        code: courseCode,
        hourlyRate: parseFloat(hourlyRate),
        description: description
      })
    });

    const result = await response.json();
    
    if (result.success) {
      alert('Course added successfully!');
      closeModal();
      // Reload the dashboard to show the new course
      loadTutorDashboard();
    } else {
      alert('Failed to add course: ' + (result.message || 'Unknown error'));
    }
  } catch (error) {
    console.error('Error saving course:', error);
    alert('Failed to save course. Please try again.');
  }
}

// Update the editCourse function to open the modal with course data
async function editCourse(courseId) {
  // TODO: Fetch course details and populate form
  console.log('Edit course:', courseId);
  openManageCourseModal();
  // You can add logic here to fetch and populate the form with existing course data
}
