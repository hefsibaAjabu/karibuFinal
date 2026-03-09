// Agent Dashboard JavaScript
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

// Handle browser back/forward buttons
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

// basic session initialization
if(!localStorage.getItem('token')) {
    window.location.replace('index.html');
}
// update header name
const uname = localStorage.getItem('username')||'';
const branchName = localStorage.getItem('branch')||'';
document.querySelector('.badge.bg-success').innerHTML = '<i class="bi bi-person-circle me-1"></i>Sales Agent: ' + uname + (branchName ? ' [' + branchName + ']' : '');

let agentProduceCatalog = new Map();

async function initializeAgentProduceOptions() {
    agentProduceCatalog = await KGL.getProduceCatalog();
    KGL.populateProduceSelects(['cashProduce', 'creditProduce'], agentProduceCatalog, 'Select Produce');
}

function updatePrice(type) {
    const produce = document.getElementById(type + 'Produce').value;
    const priceField = document.getElementById(type + 'Price');
    const alertBox = document.getElementById('stockAlert');
    const details = agentProduceCatalog.get(produce);
    const val = Number(details?.stockKg || 0);
    if (produce) {
        if (priceField) priceField.value = `UGX ${Number(details?.sellingPrice || 0)}`;
        alertBox.style.display = val <= 0 ? 'block' : 'none';
    } else {
        if (priceField) priceField.value = 'UGX 0';
        alertBox.style.display = 'none';
    }
}

function showSection(sectionId) {
    ['home-section', 'cash-section', 'credit-section', 'profile-section'].forEach(id => {
        document.getElementById(id).classList.add('hidden-section');
    });
    document.getElementById(sectionId).classList.remove('hidden-section');

    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    const navMap = {
        'home-section': { nav: 'nav-home', text: 'Agent / <strong>Overview</strong>' },
        'cash-section': { nav: 'nav-cash', text: 'Agent / <strong>Cash Sale</strong>' },
        'credit-section': { nav: 'nav-credit', text: 'Agent / <strong>Credit Sale</strong>' },
        'profile-section': { nav: 'nav-profile', text: 'Agent / <strong>My Profile</strong>' }
    };
    document.getElementById(navMap[sectionId].nav).classList.add('active');
    document.getElementById('breadcrumb').innerHTML = navMap[sectionId].text;
}

async function loadAgentOverview() {
    const today = new Date().toISOString().split('T')[0];
    const branch = localStorage.getItem('branch');

    const [salesResult, inventoryResult] = await Promise.all([
        KGL.getSales(),
        KGL.getInventory()
    ]);

    const sales = salesResult.success && Array.isArray(salesResult.data) ? salesResult.data : [];
    const inventoryPayload = inventoryResult.success ? inventoryResult.data : {};
    const inventoryList = Array.isArray(inventoryPayload?.data?.inventory)
        ? inventoryPayload.data.inventory
        : (Array.isArray(inventoryPayload?.inventory) ? inventoryPayload.inventory : []);
    const branchInventory = inventoryList.filter(item => !branch || item.branch === branch);
    const branchStock = branchInventory.reduce((sum, item) => sum + Number(item.stockKg || 0), 0);

    const todaysSales = sales.filter(item => (item.date || item.createdAt || '').toString().startsWith(today));
    const salesTotal = todaysSales.reduce(
        (sum, item) => sum + Number(item.amountPaid || item.amountDue || item.totalExpected || 0),
        0
    );
    const creditCount = todaysSales.filter(item => item.saleType === 'Credit').length;
    const soldKg = todaysSales.reduce((sum, item) => sum + Number(item.tonnage || 0), 0);

    document.getElementById('sessionTotalDisplay').textContent = `UGX ${KGL.formatNumber(salesTotal)}`;
    document.getElementById('transactionCountDisplay').textContent = KGL.formatNumber(todaysSales.length);
    document.getElementById('creditCountDisplay').textContent = KGL.formatNumber(creditCount);
    document.getElementById('soldKgDisplay').textContent = KGL.formatNumber(soldKg);
    document.getElementById('branchStockDisplay').textContent = KGL.formatNumber(branchStock);
}

function getSaleAmount(sale) {
    return Number(sale.amountPaid || sale.amountDue || sale.totalExpected || 0);
}

function formatSaleDate(sale) {
    const raw = sale.date || sale.createdAt;
    if (!raw) return '--';
    const asDate = new Date(raw);
    if (Number.isNaN(asDate.getTime())) return String(raw).slice(0, 10);
    return asDate.toISOString().split('T')[0];
}

async function loadRecentTransactions() {
    const tableBody = document.getElementById('salesTableBody');
    if (!tableBody) return;

    const result = await KGL.getSales();
    const sales = result.success && Array.isArray(result.data) ? result.data : [];

    if (sales.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No records found for this session.</td></tr>';
        return;
    }

    tableBody.innerHTML = sales.slice(0, 10).map((sale) => `
        <tr>
            <td>${formatSaleDate(sale)}</td>
            <td>${sale.buyerName || '--'}</td>
            <td>${sale.produceName || '--'}</td>
            <td>${Number(sale.tonnage || 0)} kg</td>
            <td><span class="badge ${sale.saleType === 'Cash' ? 'bg-success' : 'bg-warning text-dark'}">${sale.saleType || '--'}</span></td>
            <td>${KGL.formatCurrency(getSaleAmount(sale))}</td>
            <td><span class="badge bg-secondary">Recorded</span></td>
        </tr>
    `).join('');
}

// Handle agent cash sale form submission
document.getElementById('agentCashForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const produce = document.getElementById('cashProduce').value;
    const tonnage = parseInt(document.querySelector('#agentCashForm input[name="tonnage"]').value);
    const amount = parseInt(document.querySelector('#agentCashForm input[name="amount"]').value);
    const buyer = document.querySelector('#agentCashForm input[name="buyer"]').value.trim();

    // Validation
    if (!produce) {
        alert('Please select a produce');
        return;
    }
    if (!tonnage || tonnage < 1) {
        alert('Tonnage must be at least 1 kg');
        return;
    }
    if (!amount || amount < 10000) {
        alert('Amount must be at least 10,000 UGX');
        return;
    }
    if (!buyer || buyer.length < 2 || !/^[A-Za-z0-9 ]+$/.test(buyer)) {
        alert('Buyer name must be at least 2 characters and contain only letters, numbers, and spaces');
        return;
    }

    const data = {
        produceName: produce,
        produceType: Array.from((agentProduceCatalog.get(produce)?.types || []))[0] || 'Standard',
        tonnage,
        amountPaid: amount,
        buyerName: buyer,
        branch: localStorage.getItem('branch'),
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().slice(0, 5),
        salesAgentName: localStorage.getItem('username')
    };

    try {
        const result = await KGL.createCashSale(data);
        if (result.success) {
            alert('Cash sale recorded successfully!');
            document.getElementById('agentCashForm').reset();
            await loadAgentOverview();
            await loadRecentTransactions();
        } else {
            alert('Error: ' + result.error);
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

// Handle agent credit sale form submission
document.getElementById('agentCreditForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const buyer = document.querySelector('#agentCreditForm input[name="buyer"]').value.trim();
    const nin = document.querySelector('#agentCreditForm input[name="nin"]').value.trim();
    const dueDate = document.querySelector('#agentCreditForm input[name="dueDate"]').value;
    const produce = document.getElementById('creditProduce').value;
    const tonnage = parseInt(document.querySelector('#agentCreditForm input[name="tonnage"]').value);
    const amount = parseInt(document.querySelector('#agentCreditForm input[name="amount"]').value);
    const location = document.querySelector('#agentCreditForm input[name="location"]').value.trim();
    const contact = document.querySelector('#agentCreditForm input[name="contact"]').value.trim();

    // Validation
    if (!buyer || buyer.length < 2 || !/^[A-Za-z0-9 ]+$/.test(buyer)) {
        alert('Buyer name must be at least 2 characters and contain only letters, numbers, and spaces');
        return;
    }
    if (!nin || !/^(CM|CF)[A-Z0-9]{12}$/i.test(nin)) {
        alert('NIN must be in format CM/CA followed by 12 alphanumeric characters');
        return;
    }
    if (!dueDate) {
        alert('Due date is required');
        return;
    }
    const today = new Date().toISOString().split('T')[0];
    if (dueDate <= today) {
        alert('Due date must be in the future');
        return;
    }
    if (!produce) {
        alert('Please select a produce');
        return;
    }
    if (!tonnage || tonnage < 1) {
        alert('Tonnage must be at least 1 kg');
        return;
    }
    if (!amount || amount < 10000) {
        alert('Amount must be at least 10,000 UGX');
        return;
    }
    if (!location || location.length < 2 || !/^[A-Za-z0-9 ]+$/.test(location)) {
        alert('Location must be at least 2 characters and contain only letters, numbers, and spaces');
        return;
    }
    if (!contact || !/^\+?[0-9]{10,15}$/.test(contact)) {
        alert('Contact must be a valid phone number (10-15 digits)');
        return;
    }

    const data = {
        produceName: produce,
        produceType: Array.from((agentProduceCatalog.get(produce)?.types || []))[0] || 'Standard',
        tonnage,
        amountDue: amount,
        buyerName: buyer,
        nationalId: nin.toUpperCase(),
        location,
        contacts: contact,
        dueDate,
        branch: localStorage.getItem('branch'),
        dispatchDate: new Date().toISOString().split('T')[0],
        salesAgentName: localStorage.getItem('username')
    };

    try {
        const result = await KGL.createCreditSale(data);
        if (result.success) {
            alert('Credit sale recorded successfully!');
            document.getElementById('agentCreditForm').reset();
            await loadAgentOverview();
            await loadRecentTransactions();
        } else {
            alert('Error: ' + result.error);
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

// Load profile data when profile section is shown
document.getElementById('nav-profile').addEventListener('click', loadProfileData);

async function loadProfileData() {
    try {
        const result = await KGL.getCurrentUser();
        if (result.success) {
            const user = result.data;
            document.getElementById('profileUsername').value = user.username;
            document.getElementById('profileEmail').value = user.email;
            document.getElementById('profileRole').value = user.role;
            document.getElementById('profileBranch').value = user.branch || 'Not Assigned';
            document.getElementById('lastLogin').textContent = new Date().toLocaleString();
            document.getElementById('accountCreated').textContent = new Date(user.createdAt || Date.now()).toLocaleDateString();
        } else {
            alert('Error loading profile: ' + result.error);
        }
    } catch (error) {
        alert('Error loading profile: ' + error.message);
    }
}

// Handle profile form submission
document.getElementById('profileForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const username = document.getElementById('profileUsername').value.trim();
    const email = document.getElementById('profileEmail').value.trim();
    const password = document.getElementById('profilePassword').value;
    const confirmPassword = document.getElementById('profileConfirmPassword').value;

    // Validation
    if (!username || username.length < 3 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        alert('Username must be at least 3 characters and contain only letters, numbers, and underscores');
        return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        alert('Please enter a valid email address');
        return;
    }
    if (password && password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }
    if (password !== confirmPassword) {
        alert('Passwords do not match');
        return;
    }

    try {
        const updateData = { username, email };
        if (password) {
            updateData.password = password;
        }

        const result = await KGL.updateProfile(updateData);
        if (result.success) {
            alert('Profile updated successfully!');
            // Update local storage if username changed
            if (username !== localStorage.getItem('username')) {
                localStorage.setItem('username', username);
            }
            // Clear password fields
            document.getElementById('profilePassword').value = '';
            document.getElementById('profileConfirmPassword').value = '';
        } else {
            alert('Error updating profile: ' + result.error);
        }
    } catch (error) {
        alert('Error updating profile: ' + error.message);
    }
});

document.addEventListener('DOMContentLoaded', async () => {
    await initializeAgentProduceOptions();
    await loadAgentOverview();
    await loadRecentTransactions();
});


