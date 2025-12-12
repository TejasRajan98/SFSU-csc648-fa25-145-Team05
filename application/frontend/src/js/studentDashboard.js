/**
 * Student Dashboard - Loads and displays student data from the database
 */

const API_BASE_URL = window.location.origin;

// Format date for display
function formatDate(dateString) {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// Format academic level
function formatAcademicLevel(level) {
  if (!level) return '';
  return level.charAt(0).toUpperCase() + level.slice(1);
}

// Load and populate student dashboard
async function loadStudentDashboard() {
  try {
    const response = await fetch(`${API_BASE_URL}/api/dashboard/student`, {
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
      // Hide loading, show content
      document.getElementById('loading').style.display = 'none';
      document.getElementById('dashboardContent').style.display = 'block';
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
    showError('Failed to load dashboard data. Please refresh the page.');
  }
}

// Populate the dashboard with data
function populateDashboard(data) {
  const { profile, courses, stats } = data;

  // Update profile header
  const nameElement = document.querySelector('.profile-info h1');
  if (nameElement) {
    nameElement.textContent = `${profile.firstName} ${profile.lastName}`;
  }

  const subtitleElement = document.querySelector('.profile-subtitle');
  if (subtitleElement) {
    const major = profile.major || 'Undeclared';
    const level = formatAcademicLevel(profile.academicLevel);
    subtitleElement.textContent = level ? `${major} • ${level}` : major;
  }

  // Update profile info grid
  updateInfoItem('Email', profile.email);
  updateInfoItem('Expected Graduation', formatDate(profile.expectedGraduation));
  updateInfoItem('GPA', profile.gpa ? profile.gpa.toFixed(2) : 'N/A');

  // Update bio
  const bioElement = document.querySelector('.bio-text');
  if (bioElement) {
    bioElement.textContent = profile.bio || 'No bio added yet.';
  }

  // Update stats
  updateStat('Courses Enrolled', stats.coursesEnrolled);
  updateStat('Total Credits', stats.totalCredits);
  updateStat('Tutoring Sessions', stats.tutoringSessions);

  // Update courses
  populateCourses(courses);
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

// Populate courses grid
function populateCourses(courses) {
  const coursesGrid = document.querySelector('.courses-grid');
  if (!coursesGrid) return;

  // Filter to current courses only
  const currentCourses = courses.filter(c => c.status === 'current');

  if (currentCourses.length === 0) {
    coursesGrid.innerHTML = `
      <div class="empty-state">
        <h3>No Current Courses</h3>
        <p>You are not enrolled in any courses yet.</p>
      </div>
    `;
    return;
  }

  coursesGrid.innerHTML = currentCourses.map(course => `
    <div class="course-card">
      <div class="course-header">
        <div>
          <h3>${escapeHtml(course.title)}</h3>
          <span class="course-code">${escapeHtml(course.code)}</span>
        </div>
      </div>
      <div class="course-meta">
        ${course.instructor ? `<div><strong>Instructor:</strong> ${escapeHtml(course.instructor)}</div>` : ''}
        ${course.schedule ? `<div><strong>Schedule:</strong> ${escapeHtml(course.schedule)}</div>` : ''}
        ${course.termLabel ? `<div><strong>Term:</strong> ${escapeHtml(course.termLabel)}</div>` : ''}
      </div>
      <div class="course-actions">
        <button class="btn btn-primary" onclick="viewCourse(${course.courseId})">View Course</button>
        <button class="btn btn-secondary" onclick="findTutor(${course.courseId})">Find Tutor</button>
      </div>
    </div>
  `).join('');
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
  document.getElementById('loading').style.display = 'none';
  document.getElementById('dashboardContent').style.display = 'none';
  const errorState = document.getElementById('errorState');
  errorState.style.display = 'block';
  errorState.querySelector('p').textContent = message;
}

// Placeholder functions for button actions
function viewCourse(courseId) {
  console.log('View course:', courseId);
}

function findTutor(courseId) {
  console.log('Find tutor for course:', courseId);
  window.location.href = `search.html?course=${courseId}`;
}

// Load dashboard when page loads
document.addEventListener('DOMContentLoaded', loadStudentDashboard);
