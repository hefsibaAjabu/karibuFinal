// Check authentication on page load
if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
    window.location.replace('index.html');
}

// Prevent back button navigation
window.addEventListener('load', function() {
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
        return;
    }
});

// Handle browser back/forward buttons and page visibility
window.addEventListener('pageshow', function(event) {
    if (event.persisted || !localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
    }
});

// Check periodically for logout status
setInterval(function() {
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
    }
}, 1000); // Check every second

// Set Date
document.getElementById('currentDate').innerText = new Date().toDateString();
const role = KGL.getRole() || 'agent';
if (role !== 'manager') document.querySelectorAll('.manager-only').forEach(el => el.style.display = 'none');
if (role !== 'director') document.querySelectorAll('.director-only').forEach(el => el.style.display = 'none');
if (role !== 'agent') document.querySelectorAll('.agent-only').forEach(el => el.style.display = 'none');
// show actual user name & branch if set
const un = localStorage.getItem('username') || '';
if(un) document.getElementById('userName').innerText = un.charAt(0).toUpperCase() + un.slice(1);