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

// Check authentication
if (!localStorage.getItem('token')) {
    window.location.replace('index.html');
}

// Update header with agent name
const agentName = localStorage.getItem('username') || 'Agent';
document.getElementById('agentName').textContent = agentName;
let salesProduceCatalog = new Map();

async function initializeSalesProduceOptions() {
    salesProduceCatalog = await KGL.getProduceCatalog();
    KGL.populateProduceSelects(['cashProduce', 'creditProduce'], salesProduceCatalog, '-- Select Produce --');
    KGL.bindProduceTypeField('cashProduce', 'cashProduceType', salesProduceCatalog);
    KGL.bindProduceTypeField('creditProduce', 'creditProduceType', salesProduceCatalog);
}

// Set current time
const now = new Date();
const timeString = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');
document.getElementById('cashTime').value = timeString;

// Calculate cash sale total
document.getElementById('cashTonnage').addEventListener('input', calculateCashTotal);
document.getElementById('cashUnitPrice').addEventListener('input', calculateCashTotal);

function calculateCashTotal() {
    const tonnage = parseFloat(document.getElementById('cashTonnage').value) || 0;
    const unitPrice = parseFloat(document.getElementById('cashUnitPrice').value) || 0;
    const total = tonnage * unitPrice;
    document.getElementById('cashTotal').value = total.toFixed(0);
}

// Calculate credit sale total
document.getElementById('creditTonnage').addEventListener('input', calculateCreditTotal);
document.getElementById('creditUnitPrice').addEventListener('input', calculateCreditTotal);

function calculateCreditTotal() {
    const tonnage = parseFloat(document.getElementById('creditTonnage').value) || 0;
    const unitPrice = parseFloat(document.getElementById('creditUnitPrice').value) || 0;
    const total = tonnage * unitPrice;
    document.getElementById('creditTotal').value = total.toFixed(0);
}

// Show/hide sections
function showSection(sectionId) {
    ['home-section', 'cash-section', 'credit-section'].forEach(id => {
        document.getElementById(id).classList.add('hidden-section');
    });
    document.getElementById(sectionId).classList.remove('hidden-section');

    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    const navMap = {
        'home-section': { nav: 'nav-home', text: 'Sales / <strong>Home</strong>' },
        'cash-section': { nav: 'nav-cash', text: 'Sales / <strong>Cash Sale</strong>' },
        'credit-section': { nav: 'nav-credit', text: 'Sales / <strong>Credit Sale</strong>' }
    };
    document.getElementById(navMap[sectionId].nav).classList.add('active');
    document.getElementById('breadcrumb').innerHTML = navMap[sectionId].text;
}

// Handle cash sale submission
document.getElementById('cashSaleForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const formData = new FormData(this);
    const produceName = formData.get('produceName');
    const produceType = formData.get('produceType');
    const tonnage = parseInt(formData.get('tonnage'));
    const unitPrice = parseInt(formData.get('unitPrice'));
    const buyerName = formData.get('buyerName');
    const time = formData.get('time');

    // Validation
    if (!produceName) {
        showAlert('Please select a produce name', 'danger');
        return;
    }
    if (!produceType || produceType.trim().length < 2) {
        showAlert('Produce type is required and must be at least 2 characters', 'danger');
        return;
    }
    if (!/^[A-Za-z ]+$/.test(produceType)) {
        showAlert('Produce type can only contain letters and spaces', 'danger');
        return;
    }
    if (!tonnage || tonnage < 1) {
        showAlert('Tonnage must be at least 1 kg', 'danger');
        return;
    }
    if (!unitPrice || unitPrice < 1) {
        showAlert('Unit price must be at least 1 UGX', 'danger');
        return;
    }
    if (!buyerName || buyerName.trim().length < 2) {
        showAlert('Buyer name is required and must be at least 2 characters', 'danger');
        return;
    }
    if (!/^[A-Za-z0-9 ]+$/.test(buyerName)) {
        showAlert('Buyer name can only contain letters, numbers, and spaces', 'danger');
        return;
    }
    if (!time) {
        showAlert('Time is required', 'danger');
        return;
    }

    const data = {
        saleType: 'Cash',
        produceName: produceName,
        produceType: produceType.trim(),
        tonnage: tonnage,
        unitPrice: unitPrice,
        amountPaid: parseInt(formData.get('amount')),
        amount: parseInt(formData.get('amount')),
        buyerName: buyerName.trim(),
        branch: localStorage.getItem('branch') || 'Maganjo',
        date: new Date().toISOString().split('T')[0],
        time: time,
        salesAgentName: localStorage.getItem('username'),
        saleAgent: localStorage.getItem('username')
    };

    try {
        const result = await KGL.createCashSale(data);
        if (result.success) {
            alert('Cash sale recorded successfully!');
            document.getElementById('cashSaleForm').reset();
            document.getElementById('cashTime').value = timeString;
            loadSalesData();
        } else {
            showAlert(result.error, 'danger');
        }
    } catch (error) {
        showAlert('Error: ' + error.message, 'danger');
    }
});

// Handle credit sale submission
document.getElementById('creditSaleForm').addEventListener('submit', async function(e) {
    e.preventDefault();

    const formData = new FormData(this);
    const produceName = formData.get('produceName');
    const produceType = formData.get('produceType');
    const tonnage = parseInt(formData.get('tonnage'));
    const unitPrice = parseInt(formData.get('unitPrice'));
    const buyerName = formData.get('buyerName');
    const nin = formData.get('nin');
    const contactPhoneNumber = formData.get('contactPhoneNumber');
    const dueDate = formData.get('dueDate');

    // Validation
    if (!produceName) {
        showAlert('Please select a produce name', 'danger');
        return;
    }
    if (!produceType || produceType.trim().length < 2) {
        showAlert('Produce type is required and must be at least 2 characters', 'danger');
        return;
    }
    if (!/^[A-Za-z ]+$/.test(produceType)) {
        showAlert('Produce type can only contain letters and spaces', 'danger');
        return;
    }
    if (!tonnage || tonnage < 1) {
        showAlert('Tonnage must be at least 1 kg', 'danger');
        return;
    }
    if (!unitPrice || unitPrice < 1) {
        showAlert('Unit price must be at least 1 UGX', 'danger');
        return;
    }
    if (!buyerName || buyerName.trim().length < 2) {
        showAlert('Buyer name is required and must be at least 2 characters', 'danger');
        return;
    }
    if (!/^[A-Za-z0-9 ]+$/.test(buyerName)) {
        showAlert('Buyer name can only contain letters, numbers, and spaces', 'danger');
        return;
    }
    if (!nin || !/^(CM|CF)[A-Z0-9]{12}$/i.test(nin)) {
        showAlert('NIN is required and must be in format CM/CA followed by 12 alphanumeric characters', 'danger');
        return;
    }
    if (!contactPhoneNumber || !/^\+?[0-9]{10,15}$/.test(contactPhoneNumber)) {
        showAlert('Contact phone number is required and must be 10-15 digits', 'danger');
        return;
    }
    if (!dueDate) {
        showAlert('Due date is required', 'danger');
        return;
    }
    const today = new Date().toISOString().split('T')[0];
    if (dueDate <= today) {
        showAlert('Due date must be in the future', 'danger');
        return;
    }

    const data = {
        saleType: 'Credit',
        produceName: produceName,
        produceType: produceType.trim(),
        tonnage: tonnage,
        unitPrice: unitPrice,
        amountDue: parseInt(formData.get('amount')),
        amount: parseInt(formData.get('amount')),
        buyerName: buyerName.trim(),
        nationalId: nin.toUpperCase(),
        nin: nin.toUpperCase(),
        contacts: contactPhoneNumber,
        contactPhoneNumber: contactPhoneNumber,
        dueDate: dueDate,
        branch: localStorage.getItem('branch') || 'Maganjo',
        date: new Date().toISOString().split('T')[0],
        dispatchDate: new Date().toISOString().split('T')[0],
        salesAgentName: localStorage.getItem('username'),
        notes: formData.get('notes'),
        saleAgent: localStorage.getItem('username')
    };

    try {
        const result = await KGL.createCreditSale(data);
        if (result.success) {
            alert('Credit sale recorded successfully!');
            document.getElementById('creditSaleForm').reset();
            loadSalesData();
        } else {
            showAlert(result.error, 'danger');
        }
    } catch (error) {
        showAlert('Error: ' + error.message, 'danger');
    }
});

// Load sales data
async function loadSalesData() {
    try {
        const result = await KGL.getSales();
        if (result.success && result.data.sales) {
            const sales = result.data.sales;
            const tableBody = document.getElementById('salesTableBody');
            
            if (sales.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No transactions recorded yet.</td></tr>';
                return;
            }

            tableBody.innerHTML = sales.map(sale => `
                <tr>
                    <td>${sale.time || '--'}</td>
                    <td><span class="badge ${sale.saleType === 'Cash' ? 'bg-success' : 'bg-warning'}">${sale.saleType}</span></td>
                    <td>${sale.buyerName}</td>
                    <td>${sale.produceName}</td>
                    <td>${sale.tonnage} kg</td>
                    <td>${KGL.formatCurrency(sale.amount)}</td>
                    <td><span class="badge bg-secondary">Complete</span></td>
                </tr>
            `).join('');
        }
    } catch (error) {
        console.error('Error loading sales:', error);
    }
}

function showAlert(message, type = 'info') {
    const alertElement = document.getElementById('validationAlert');
    if (alertElement) {
        const messageElement = document.getElementById('validationMessage');
        messageElement.textContent = message;
        alertElement.className = `alert alert-${type} alert-dismissible fade show`;
        alertElement.style.display = 'block';
    }
}

// Load page data
document.addEventListener('DOMContentLoaded', async () => {
    await initializeSalesProduceOptions();
    await loadSalesData();
});
