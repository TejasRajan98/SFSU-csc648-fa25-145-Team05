/**
 * Authentication utility for managing user session and nav bar state
 */

const AUTH_API_URL = `${window.location.origin}/api/auth`;

// Global user state
let currentUser = null;

/**
 * Check if user is logged in
 */
async function checkAuthStatus() {
    try {
        const response = await fetch(`${AUTH_API_URL}/me`, {
            credentials: 'include'
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success && data.user) {
                currentUser = data.user;
                return currentUser;
            }
        }
        currentUser = null;
        return null;
    } catch (error) {
        console.error('Auth check failed:', error);
        currentUser = null;
        return null;
    }
}

/**
 * Update navigation bar based on authentication status
 */
async function updateNavBar() {
    const user = await checkAuthStatus();
    const navMenu = document.querySelector('.nav-menu');

    if (!navMenu) return;

    // Find the login nav item
    const loginNavItem = Array.from(navMenu.children).find(item => {
        const link = item.querySelector('.nav-link');
        return link && (link.textContent.trim() === 'Login' || link.textContent.trim() === 'Logout');
    });

    if (!loginNavItem) return;

    if (user) {
        // User is logged in - show Profile and Logout
        updateNavBarLoggedIn(navMenu, loginNavItem, user);
    } else {
        // User is logged out - show Login only
        updateNavBarLoggedOut(navMenu, loginNavItem);
    }
}

/**
 * Update nav bar for logged-in state
 */
function updateNavBarLoggedIn(navMenu, loginNavItem, user) {
    // Determine dashboard filename based on role
    let dashboardFilename = 'studentDashboard.html';
    if (user.role === 'Tutor') {
        dashboardFilename = 'tutorDashboard.html';
    }

    // Create absolute URL to dashboard (works from any folder depth)
    const dashboardPath = `${window.location.origin}/${dashboardFilename}`;

    // Check if Profile link already exists
    let profileNavItem = Array.from(navMenu.children).find(item => {
        const link = item.querySelector('.nav-link');
        return link && link.textContent.trim() === 'Profile';
    });

    // Add Profile link if it doesn't exist
    if (!profileNavItem) {
        profileNavItem = document.createElement('li');
        profileNavItem.className = 'nav-item';
        profileNavItem.innerHTML = `<a href="${dashboardPath}" class="nav-link">Profile</a>`;
        navMenu.insertBefore(profileNavItem, loginNavItem);
    } else {
        // Update existing profile link
        const profileLink = profileNavItem.querySelector('.nav-link');
        profileLink.href = dashboardPath;
    }

    // Change Login to Logout
    const logoutLink = loginNavItem.querySelector('.nav-link');
    logoutLink.textContent = 'Logout';
    logoutLink.href = '#';

    // Remove old event listener by cloning and replacing
    const newLogoutLink = logoutLink.cloneNode(true);
    logoutLink.parentNode.replaceChild(newLogoutLink, logoutLink);

    // Add logout click handler
    newLogoutLink.addEventListener('click', async (e) => {
        e.preventDefault();
        await handleLogout();
    });
}

/**
 * Update nav bar for logged-out state
 */
function updateNavBarLoggedOut(navMenu, loginNavItem) {
    // Remove Profile link if it exists
    const profileNavItem = Array.from(navMenu.children).find(item => {
        const link = item.querySelector('.nav-link');
        return link && link.textContent.trim() === 'Profile';
    });

    if (profileNavItem) {
        profileNavItem.remove();
    }

    // Change Logout to Login
    const loginLink = loginNavItem.querySelector('.nav-link');
    loginLink.textContent = 'Login';

    // Use absolute URL to login page (works from any folder depth)
    loginLink.href = `${window.location.origin}/auth/login.html`;

    // Remove logout event listener by cloning
    const newLoginLink = loginLink.cloneNode(true);
    loginLink.parentNode.replaceChild(newLoginLink, loginLink);
}

/**
 * Handle logout
 */
async function handleLogout() {
    try {
        const response = await fetch(`${AUTH_API_URL}/logout`, {
            method: 'POST',
            credentials: 'include'
        });

        if (response.ok) {
            // Clear current user
            currentUser = null;

            // Update nav bar to logged-out state
            await updateNavBar();

            // Redirect to home page using absolute URL (works from any folder depth)
            window.location.href = `${window.location.origin}/index.html`;
        } else {
            console.error('Logout failed');
            alert('Logout failed. Please try again.');
        }
    } catch (error) {
        console.error('Logout error:', error);
        alert('Logout failed. Please try again.');
    }
}

/**
 * Get current user
 */
function getCurrentUser() {
    return currentUser;
}

/**
 * Require authentication - redirect to login if not logged in
 */
async function requireAuth() {
    const user = await checkAuthStatus();
    if (!user) {
        // Redirect to login using absolute URL (works from any folder depth)
        window.location.href = `${window.location.origin}/auth/login.html`;
        return false;
    }
    return true;
}

/**
 * Require specific role - redirect if user doesn't have required role
 */
async function requireRole(requiredRole) {
    const user = await checkAuthStatus();
    if (!user || user.role !== requiredRole) {
        // Redirect to home using absolute URL (works from any folder depth)
        window.location.href = `${window.location.origin}/index.html`;
        return false;
    }
    return true;
}

// Initialize auth state when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', updateNavBar);
} else {
    updateNavBar();
}

// Export functions for use in other scripts
window.authUtils = {
    checkAuthStatus,
    updateNavBar,
    handleLogout,
    getCurrentUser,
    requireAuth,
    requireRole
};
