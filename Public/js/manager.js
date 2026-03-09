// Manager Dashboard JavaScript
if(!localStorage.getItem('token')) window.location.replace('index.html');
const uname = localStorage.getItem('username')||'';
const branchName = localStorage.getItem('branch')||'';
document.querySelector('.badge.bg-primary').innerHTML = '<i class="bi bi-person-circle me-1"></i>Manager: ' + uname + (branchName ? ' [' + branchName + ']' : '');

const tableBody = document.getElementById('activityTableBody');
let activityCount = 0;
let managerProduceCatalog = new Map();
const sourceTypeField = document.getElementById('pSourceType');
const sourceNameLabel = document.getElementById('pSourceNameLabel');
const dealerField = document.getElementById('pDealer');
const farmField = document.getElementById('pFarmName');

function configureManagerFarmOptions() {
    const managerBranch = (localStorage.getItem('branch') || '').trim();
    farmField.innerHTML = '<option value="">Select Farm</option>';

    if (managerBranch) {
        const option = document.createElement('option');
        option.value = managerBranch;
        option.textContent = managerBranch;
        farmField.appendChild(option);
    }
}

function syncProcurementSourceFields() {
    const isFarm = sourceTypeField.value === 'Farm';

    if (isFarm) {
        sourceNameLabel.textContent = 'Farm Name';
        dealerField.classList.add('d-none');
        dealerField.disabled = true;
        dealerField.required = false;
        dealerField.value = '';

        farmField.classList.remove('d-none');
        farmField.disabled = false;
        farmField.required = true;
    } else {
        sourceNameLabel.textContent = 'Dealer Name';
        farmField.classList.add('d-none');
        farmField.disabled = true;
        farmField.required = false;
        farmField.value = '';

        dealerField.classList.remove('d-none');
        dealerField.disabled = false;
        dealerField.required = true;
    }
}

function showSection(id) {
    document.getElementById('overview-section').classList.add('hidden-section');
    document.getElementById('procure-section').classList.add('hidden-section');
    document.getElementById('sales-section').classList.add('hidden-section');
    document.getElementById('profile-section').classList.add('hidden-section');
    document.getElementById(id).classList.remove('hidden-section');
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    const navId = id === 'profile-section' ? 'nav-profile' : 'nav-' + id.split('-')[0];
    document.getElementById(navId).classList.add('active');
    const sectionNames = {
        'overview-section': 'Overview',
        'procure-section': 'Procurement',
        'sales-section': 'Direct Sale',
        'profile-section': 'My Profile'
    };
    document.getElementById('breadcrumb').innerHTML = `Manager / <strong>${sectionNames[id]}</strong>`;
}

async function loadManagerOverview() {
    const branch = localStorage.getItem('branch');
    const today = new Date().toISOString().split('T')[0];

    const [inventoryResult, procurementResult, salesResult] = await Promise.all([
        KGL.getInventory(),
        KGL.getProcurements(),
        KGL.getSales()
    ]);

    const inventoryPayload = inventoryResult.success ? inventoryResult.data : {};
    const inventoryList = Array.isArray(inventoryPayload?.data?.inventory)
        ? inventoryPayload.data.inventory
        : (Array.isArray(inventoryPayload?.inventory) ? inventoryPayload.inventory : []);
    const procurements = procurementResult.success && Array.isArray(procurementResult.data)
        ? procurementResult.data
        : [];
    const sales = salesResult.success && Array.isArray(salesResult.data)
        ? salesResult.data
        : [];

    const branchInventory = inventoryList.filter(item => !branch || item.branch === branch);
    const stockKg = branchInventory.reduce((sum, item) => sum + Number(item.stockKg || 0), 0);
    const todayProcurements = procurements.filter(item => (item.date || '').startsWith(today));
    const todaySalesTotal = sales
        .filter(item => (item.date || item.createdAt || '').toString().startsWith(today))
        .reduce((sum, item) => sum + Number(item.amountPaid || item.amountDue || item.totalExpected || 0), 0);

    document.getElementById('overviewInventoryItems').textContent = KGL.formatNumber(branchInventory.length);
    document.getElementById('overviewStockKg').textContent = KGL.formatNumber(stockKg);
    document.getElementById('overviewTodayProcurements').textContent = KGL.formatNumber(todayProcurements.length);
    document.getElementById('overviewTodaySales').textContent = KGL.formatNumber(todaySalesTotal);
}

function addActivityRow(data) {
    if (activityCount === 0) tableBody.innerHTML = '';
    activityCount++;
    const now = new Date();
    const timeStr = now.toLocaleDateString() + ' ' + now.getHours() + ':' + now.getMinutes();
    const row = `
        <tr>
            <td class="small">${timeStr}</td>
            <td><span class="badge ${data.isProcurement ? 'bg-primary' : 'bg-success'}">${data.type}</span></td>
            <td><strong>${data.item}</strong></td>
            <td>${data.weight} kg</td>
            <td>${parseInt(data.amount).toLocaleString()}</td>
            <td>${data.entity}</td>
            <td><i class="bi bi-check-circle-fill text-success"></i> Recorded</td>
        </tr>
    `;
    tableBody.insertAdjacentHTML('afterbegin', row);
}

async function refreshActivities() {
    try {
        activityCount = 0;
        tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4 small">No activities recorded for this session.</td></tr>';
        const procurementResult = await KGL.getProcurements();
        if (procurementResult.success && Array.isArray(procurementResult.data)) {
            procurementResult.data.forEach(p =>
                addActivityRow({
                    isProcurement: true,
                    type: 'Procurement',
                    item: p.produceName,
                    weight: p.tonnage,
                    amount: p.cost,
                    entity: p.sourceName || ''
                })
            );
        }

        const salesResult = await KGL.getSales();
        if (salesResult.success && Array.isArray(salesResult.data)) {
            salesResult.data.forEach(s =>
                addActivityRow({
                    isProcurement: false,
                    type: s.saleType === 'Cash' ? 'Sale' : 'Credit Sale',
                    item: s.produceName,
                    weight: s.tonnage,
                    amount: s.saleType === 'Cash' ? s.amountPaid : s.amountDue,
                    entity: s.buyerName || ''
                })
            );
        }
    } catch(e){ console.error(e); }
}

// Handle procurement form submission
document.getElementById('procurementForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const produceName = document.getElementById('pName').value;
    const produceType = document.getElementById('pType').value.trim();
    const sourceType = document.getElementById('pSourceType').value;
    const tonnage = parseInt(document.getElementById('pWeight').value);
    const cost = parseInt(document.getElementById('pCost').value);
    const dealerName = dealerField.value.trim();
    const farmName = farmField.value;
    const contact = document.getElementById('pContact').value.trim();
    const sellingPrice = parseInt(document.getElementById('pSellPrice').value);
    const sourceName = sourceType === 'Farm' ? farmName : dealerName;

    // Validation
    if (!produceName) {
        alert('Please select a produce name');
        return;
    }
    if (!produceType || produceType.length < 2 || !/^[A-Za-z ]+$/.test(produceType)) {
        alert('Produce type must be at least 2 characters and contain only letters and spaces');
        return;
    }
    if (!sourceType) {
        alert('Please select a source type');
        return;
    }
    if (!tonnage || tonnage < 100) {
        alert('Tonnage must be at least 100 kg');
        return;
    }
    if (!cost || cost < 10000) {
        alert('Cost must be at least 10,000 UGX');
        return;
    }
    if (sourceType === 'Farm') {
        const managerBranch = (localStorage.getItem('branch') || '').trim();
        if (!managerBranch || farmName !== managerBranch) {
            alert('Farm name must match your assigned branch');
            return;
        }
    } else if (!dealerName || dealerName.length < 2 || !/^[a-zA-Z0-9 ]+$/.test(dealerName)) {
        alert('Dealer name must be at least 2 characters and contain only letters, numbers, and spaces');
        return;
    }
    if (!contact || !/^\+?[0-9]{10,15}$/.test(contact)) {
        alert('Contact must be a valid phone number (10-15 digits)');
        return;
    }
    if (!sellingPrice || sellingPrice < 1) {
        alert('Selling price must be at least 1 UGX');
        return;
    }

    const data = {
        produceName,
        produceType,
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().slice(0, 5),
        tonnage,
        cost,
        sourceType,
        sourceName,
        branch: localStorage.getItem('branch'),
        contact,
        sellingPrice
    };

    try {
        const result = await KGL.createProcurement(data);
        if (!result.success) {
            throw new Error(result.error || 'Failed to record procurement');
        }
        alert('Procurement recorded successfully!');
        document.getElementById('procurementForm').reset();
        await loadManagerOverview();
        refreshActivities();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

document.getElementById('managerSaleForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const produceName = document.getElementById('sName').value;
    const buyerName = document.getElementById('sBuyer').value.trim();
    const tonnage = parseInt(document.getElementById('sWeight').value);
    const amountPaid = parseInt(document.getElementById('sPaid').value);

    // Validation
    if (!produceName) {
        alert('Please select a produce');
        return;
    }
    if (!buyerName || buyerName.length < 2 || !/^[A-Za-z0-9 ]+$/.test(buyerName)) {
        alert('Buyer name must be at least 2 characters and contain only letters, numbers, and spaces');
        return;
    }
    if (!tonnage || tonnage < 1) {
        alert('Weight must be at least 1 kg');
        return;
    }
    if (!amountPaid || amountPaid < 10000) {
        alert('Amount paid must be at least 10,000 UGX');
        return;
    }

    const data = {
        produceName,
        produceType: Array.from((managerProduceCatalog.get(produceName)?.types || []))[0] || 'Standard',
        tonnage,
        amountPaid,
        buyerName,
        branch: localStorage.getItem('branch'),
        date: new Date().toISOString().split('T')[0],
        time: new Date().toTimeString().slice(0, 5),
        salesAgentName: localStorage.getItem('username')
    };

    try {
        const result = await KGL.createCashSale(data);
        if (!result.success) {
            throw new Error(result.error || 'Failed to record sale');
        }
        alert('Sale recorded successfully!');
        document.getElementById('managerSaleForm').reset();
        await loadManagerOverview();
        refreshActivities();
    } catch (error) {
        alert('Error: ' + error.message);
    }
});

// Prevent back button navigation
window.addEventListener('load', function() {
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
        return;
    }
    const role = localStorage.getItem('role');
    if (role !== 'manager') {
        window.location.replace('index.html');
    }
});

// Handle browser back/forward buttons
window.addEventListener('pageshow', function(event) {
    if (event.persisted || !localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
    }
    const role = localStorage.getItem('role');
    if (role !== 'manager') {
        window.location.replace('index.html');
    }
});

// Check periodically for logout status
setInterval(function() {
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
    }
    const role = localStorage.getItem('role');
    if (role !== 'manager') {
        window.location.replace('index.html');
    }
}, 1000); // Check every second

document.addEventListener('DOMContentLoaded', async () => {
    // Check authentication
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
        return;
    }

    // Verify manager role
    const role = localStorage.getItem('role');
    if (role !== 'manager') {
        alert('Access denied. Manager role required.');
        window.location.replace('index.html');
        return;
    }

    managerProduceCatalog = await KGL.getProduceCatalog();
    KGL.populateProduceSelects(['pName', 'sName'], managerProduceCatalog, 'Select Produce');
    configureManagerFarmOptions();
    sourceTypeField.addEventListener('change', syncProcurementSourceFields);
    syncProcurementSourceFields();

    await loadManagerOverview();
    await refreshActivities();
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

