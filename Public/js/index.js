// Ensure store initialized
KGL && KGL.initializeStore && KGL.initializeStore();

const forgotToggle = document.getElementById('forgotPasswordToggle');
const forgotPanel = document.getElementById('forgotPanel');
const closeForgotPanelBtn = document.getElementById('closeForgotPanelBtn');
const requestResetBtn = document.getElementById('requestResetBtn');
const resetPasswordBtn = document.getElementById('resetPasswordBtn');
const forgotEmailInput = document.getElementById('forgotEmail');
const resetTokenInput = document.getElementById('resetToken');
const newPasswordInput = document.getElementById('newPassword');

document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    // Validation
    if (!username) {
        alert('Username is required');
        return;
    }
    if (username.length < 3) {
        alert('Username must be at least 3 characters');
        return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        alert('Username can only contain letters, numbers, and underscores');
        return;
    }
    if (!password) {
        alert('Password is required');
        return;
    }
    if (password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }

    try {
        const res = await fetch('/api/users/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || data.error || 'Login failed');
        localStorage.removeItem('logoutTime');
        sessionStorage.removeItem('justLoggedOut');
        // save token and role/branch for future requests
        localStorage.setItem('token', data.token);
        localStorage.setItem('username', data.user.username);
        localStorage.setItem('role', data.user.role.toLowerCase());
        if (data.user.branch) localStorage.setItem('branch', data.user.branch);
        if (data.user.role === 'Director') window.location.href = 'director.html';
        else if (data.user.role === 'Manager') window.location.href = 'manager.html';
        else if (data.user.role === 'SalesAgent') window.location.href = 'agent.html';
        else window.location.href = 'home.html';
    } catch (err) {
        alert(err.message);
    }
});

if (forgotToggle && forgotPanel) {
    forgotToggle.addEventListener('click', function(e) {
        e.preventDefault();
        forgotPanel.classList.toggle('show');
    });
}

if (closeForgotPanelBtn && forgotPanel) {
    closeForgotPanelBtn.addEventListener('click', function() {
        forgotPanel.classList.remove('show');
    });
}

if (requestResetBtn) {
    requestResetBtn.addEventListener('click', async function() {
        const email = (forgotEmailInput && forgotEmailInput.value || '').trim();
        if (!email) {
            alert('Please enter your email');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            alert('Please enter a valid email address');
            return;
        }

        try {
            const res = await fetch('/api/users/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Failed to request reset token');

            if (data.resetToken && resetTokenInput) {
                resetTokenInput.value = data.resetToken;
                alert('Reset token generated. It has been filled in the token field.');
            } else {
                alert(data.message || 'If the email exists, reset instructions have been sent.');
            }
        } catch (error) {
            alert(error.message);
        }
    });
}

if (resetPasswordBtn) {
    resetPasswordBtn.addEventListener('click', async function() {
        const token = (resetTokenInput && resetTokenInput.value || '').trim();
        const newPassword = (newPasswordInput && newPasswordInput.value || '').trim();

        if (!token) {
            alert('Reset token is required');
            return;
        }
        if (!newPassword || newPassword.length < 6) {
            alert('New password must be at least 6 characters');
            return;
        }

        try {
            const res = await fetch('/api/users/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, newPassword })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Failed to reset password');

            alert('Password reset successful. You can now log in.');
            if (newPasswordInput) newPasswordInput.value = '';
            if (resetTokenInput) resetTokenInput.value = '';
            if (forgotPanel) forgotPanel.classList.remove('show');
        } catch (error) {
            alert(error.message);
        }
    });
}
