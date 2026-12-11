// public/js/auth.js
let authMode = 'login';

function toggleAuthMode(mode) {
    authMode = mode;
    const tabLogin = document.getElementById('tabLogin');
    const tabRegister = document.getElementById('tabRegister');
    const globalPasswordGroup = document.getElementById('globalPasswordGroup');
    const globalPasswordInput = document.getElementById('globalPassword');
    const submitBtn = document.getElementById('authSubmitBtn');
    const authStatus = document.getElementById('authStatus');
    if (authStatus) authStatus.style.display = 'none';
    const form = document.getElementById('authForm');
    if (form) form.reset();

    if (mode === 'login') {
        tabLogin.classList.add('active');
        tabRegister.classList.remove('active');
        globalPasswordGroup.style.display = 'none';
        globalPasswordInput.removeAttribute('required');
        submitBtn.textContent = "Login";
    } else {
        tabRegister.classList.add('active');
        tabLogin.classList.remove('active');
        globalPasswordGroup.style.display = 'flex';
        globalPasswordInput.setAttribute('required', 'true');
        submitBtn.textContent = "Register Admin";
    }
}

function showAuthStatus(msg, isError = false) {
    const statusBox = document.getElementById('authStatus');
    statusBox.textContent = msg;
    statusBox.className = `status-msg ${isError ? 'error' : 'success'}`;
    statusBox.style.display = 'block';
}

document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const globalPassword = document.getElementById('globalPassword').value;

    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const payload = authMode === 'login' ? { username, password } : { username, password, globalPassword };

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok) {
            showAuthStatus(data.error || "Authentication failed", true);
            return;
        }

        if (authMode === 'login') {
            // Cookie is set by server, just redirect
            window.location.href = '/admin'; 
        } else {
            showAuthStatus("Registration successful! You can now log in.", false);
            document.getElementById('authForm').reset();
            toggleAuthMode('login');
        }
    } catch (error) {
        showAuthStatus("Server connection failed. Try again later.", true);
    }
});

document.getElementById('tabLogin').addEventListener('click', () => toggleAuthMode('login'));
document.getElementById('tabRegister').addEventListener('click', () => toggleAuthMode('register'));

async function checkAuthStatus() {
    try {
        const response = await fetch('/api/auth/status');
        const data = await response.json();
        const navChatBtn = document.getElementById('navChatBtn');
        const navAdminBtn = document.getElementById('navAdminBtn');
        
        if (data.loggedIn) {
            if (navChatBtn) navChatBtn.textContent = 'Chat';
            if (navAdminBtn) {
                navAdminBtn.textContent = 'Dashboard';
                const parentLink = navAdminBtn.closest('a');
                if (parentLink) parentLink.setAttribute('href', '/admin');
            }
        } else {
            if (navChatBtn) navChatBtn.textContent = 'User Chat';
            if (navAdminBtn) {
                navAdminBtn.textContent = 'Admin Login';
                const parentLink = navAdminBtn.closest('a');
                if (parentLink) parentLink.setAttribute('href', '/login');
            }
        }
    } catch (e) {
        console.error('Error fetching auth status:', e);
    }
}
window.addEventListener('DOMContentLoaded', checkAuthStatus);



