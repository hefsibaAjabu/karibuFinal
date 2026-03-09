// NAVIGATION LOGIC
function showSection(id) {
    document.getElementById('agg-section').classList.add('hidden-section');
    document.getElementById('sales-section').classList.add('hidden-section');
    document.getElementById('credit-section').classList.add('hidden-section');
    document.getElementById('stock-section').classList.add('hidden-section');
    document.getElementById('user-section').classList.add('hidden-section');
    document.getElementById(id).classList.remove('hidden-section');
    
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    if(id === 'agg-section') document.getElementById('nav-agg').classList.add('active');
    else if(id === 'sales-section') document.getElementById('nav-sales').classList.add('active');
    else if(id === 'credit-section') document.getElementById('nav-credit').classList.add('active');
    else if(id === 'stock-section') document.getElementById('nav-stock').classList.add('active');
    else document.getElementById('nav-user').classList.add('active');
    
    const labels = {
        'agg-section': 'Global Analytics',
        'sales-section': 'Sales Overview',
        'credit-section': 'Credit Overview',
        'stock-section': 'Stock Overview',
        'user-section': 'User Management'
    };
    document.getElementById('breadcrumb').innerHTML = `Director / <strong>${labels[id]}</strong>`;
}

// Show/hide staff slot field
function toggleStaffSlotField() {
    const role = document.getElementById('staffRole').value;
    const slotContainer = document.getElementById('staffSlotContainer');
    const slotField = document.getElementById('staffSlot');
    if (role === 'SalesAgent') {
        slotContainer.style.display = 'block';
        slotField.required = false;
    } else {
        slotContainer.style.display = 'none';
        slotField.required = false;
        slotField.value = '';
    }
}

function normalizeSalesPayload(result) {
    if (!result?.success) return [];
    if (Array.isArray(result.data)) return result.data;
    if (Array.isArray(result.data?.sales)) return result.data.sales;
    return [];
}

function getSaleAmount(sale) {
    return Number(sale.amountPaid || sale.amountDue || sale.totalExpected || 0);
}

function getSaleDate(sale) {
    const raw = sale.date || sale.createdAt;
    if (!raw) return null;
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatUGX(value) {
    return `UGX ${KGL.formatNumber(Number(value || 0))}`;
}

function startOfDay(date = new Date()) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfMonth(date = new Date()) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
}

function startOfYear(date = new Date()) {
    return new Date(date.getFullYear(), 0, 1);
}

async function fetchAllSalesForDirector() {
    const result = await KGL.getSales();
    return normalizeSalesPayload(result);
}

const DIRECTOR_AUTO_REFRESH_MS = 60000;
let directorRefreshTimer = null;
let isDirectorRefreshRunning = false;

// aggregate helper
function loadAggregates(sales){
    const now = new Date();
    const todayStart = startOfDay(now);
    const weekStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
    const monthStart = startOfMonth(now);
    const yearStart = startOfYear(now);

    const totals = {
        daily: 0,
        weekly: 0,
        monthly: 0,
        annual: 0
    };
    const branchTotals = {
        Maganjo: { gross: 0, credit: 0 },
        Matugga: { gross: 0, credit: 0 }
    };

    sales.forEach((sale) => {
        const amount = getSaleAmount(sale);
        const when = getSaleDate(sale);
        if (!when) return;

        if (when >= todayStart) totals.daily += amount;
        if (when >= weekStart) totals.weekly += amount;
        if (when >= monthStart) totals.monthly += amount;
        if (when >= yearStart) totals.annual += amount;

        const branchName = sale.branch;
        if (branchTotals[branchName]) {
            branchTotals[branchName].gross += amount;
            if (sale.saleType === 'Credit') {
                branchTotals[branchName].credit += amount;
            }
        }
    });

    document.getElementById('dailyVal').innerText = formatUGX(totals.daily);
    document.getElementById('weeklyVal').innerText = formatUGX(totals.weekly);
    document.getElementById('monthlyVal').innerText = formatUGX(totals.monthly);
    document.getElementById('annualVal').innerText = formatUGX(totals.annual);
    document.getElementById('maganjoRevenue').innerText = formatUGX(branchTotals.Maganjo.gross);
    document.getElementById('maganjoCredit').innerText = formatUGX(branchTotals.Maganjo.credit);
    document.getElementById('matuggaRevenue').innerText = formatUGX(branchTotals.Matugga.gross);
    document.getElementById('matuggaCredit').innerText = formatUGX(branchTotals.Matugga.credit);
}

// load user list
async function loadUsers(){
    try{
        const result = await KGL.getUsers();
        const body = document.getElementById('staffTableBody');
        body.innerHTML = '';
        
        if (!result.success || !result.data.users || result.data.users.length === 0) {
            body.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">No staff members found.</td></tr>';
            return;
        }
        
        result.data.users.forEach(u => {
            const initials = u.username.split('').filter(c => c === c.toUpperCase()).slice(0, 2).join('') || u.username.substring(0, 2).toUpperCase();
            const roleBadgeClass = u.role === 'Manager' ? 'bg-info-subtle text-info border border-info' : 'bg-warning-subtle text-warning border border-warning';
            const roleDisplay = u.role === 'SalesAgent' ? 'Sales Agent' : u.role;
            const staffSlotDisplay = u.staffSlot ? ` - Slot ${u.staffSlot}` : '';
            const row = `
        <tr>
            <td>
                <div class="d-flex align-items-center">
                    <div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center me-2" style="width: 32px; height: 32px; font-size: 12px;">${initials}</div>
                    <span>${u.username}</span>
                </div>
            </td>
            <td><span class="badge ${roleBadgeClass} badge-role">${roleDisplay}${staffSlotDisplay}</span></td>
            <td>${u.branch || '-'}</td>
            <td><span class="text-success">● Active</span></td>
            <td class="text-end">
                <button class="btn btn-sm text-warning" onclick="editUser('${u.id}', '${u.username}', '${u.email}', '${u.role}', '${u.branch || ''}', '${u.staffSlot || ''}')" title="Edit"><i class="bi bi-pencil-square"></i></button>
                <button class="btn btn-sm text-danger" onclick="deleteUser(this, '${u.id}')" title="Delete"><i class="bi bi-trash3"></i></button>
            </td>
        </tr>
            `;
            body.insertAdjacentHTML('beforeend', row);
        });
    } catch(e) { 
        console.error('Error loading users:', e);
        document.getElementById('staffTableBody').innerHTML = '<tr><td colspan="5" class="text-center text-danger">Error loading staff members.</td></tr>';
    }
}

// FORM HANDLING LOGIC
document.getElementById('staffForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const username = document.getElementById('staffName').value.trim();
    const email = document.getElementById('staffEmail').value.trim();
    const password = document.getElementById('staffPassword').value;
    const role = document.getElementById('staffRole').value;
    const branch = document.getElementById('staffBranch').value;
    const staffSlot = document.getElementById('staffSlot').value;

    // Enhanced Validation
    if (!username || username.length < 3 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        alert('Username must be at least 3 characters and contain only letters, numbers, and underscores');
        return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        alert('Please enter a valid email address');
        return;
    }
    if (!password || password.length < 6) {
        alert('Password must be at least 6 characters');
        return;
    }
    if (!role) {
        alert('Please select a role');
        return;
    }
    if (role !== 'Director' && !branch) {
        alert('Please select a branch');
        return;
    }
    try {
        const userData = {
            username,
            email,
            password,
            role,
            branch
        };

        if (role === 'SalesAgent' && staffSlot) {
            const slotNum = parseInt(staffSlot);
            if (isNaN(slotNum) || slotNum < 1) {
                alert('Staff slot must be a positive number');
                return;
            }
            userData.staffSlot = slotNum;
        }

        const result = await KGL.createUser(userData);
        
        if (result.success) {
            await loadUsers();
            this.reset();
            toggleStaffSlotField();
            bootstrap.Modal.getInstance(document.getElementById('addUserModal')).hide();
            alert(`Staff member ${username} has been created successfully`);
        } else {
            alert('Error: ' + (result.error || 'Failed to create staff member'));
        }
    } catch(err) {
        alert('Registration failed: ' + err.message);
    }
});

// DELETE LOGIC
async function deleteUser(btn, userId) {
    if(confirm('Are you sure you want to remove this staff member?')) {
        try {
            const result = await KGL.deleteUser(userId);
            if (result.success) {
                btn.closest('tr').remove();
                alert('Staff member deleted successfully');
            } else {
                alert('Error: ' + (result.error || 'Failed to delete staff member'));
            }
        } catch(err) {
            alert('Delete failed: ' + err.message);
        }
    }
}

// EDIT LOGIC
function editUser(id, username, email, role, branch, staffSlot) {
    document.getElementById('editUserId').value = id;
    document.getElementById('editStaffName').value = username;
    document.getElementById('editStaffEmail').value = email;
    document.getElementById('editStaffRole').value = role;
    document.getElementById('editStaffBranch').value = branch || '';
    document.getElementById('editStaffSlot').value = staffSlot || '';
    
    // Show/hide staff slot field based on role
    toggleEditStaffSlotField();
    
    // Show modal
    const modal = new bootstrap.Modal(document.getElementById('editUserModal'));
    modal.show();
}

// Show/hide edit staff slot field
function toggleEditStaffSlotField() {
    const role = document.getElementById('editStaffRole').value;
    const slotContainer = document.getElementById('editStaffSlotContainer');
    const slotField = document.getElementById('editStaffSlot');
    if (role === 'SalesAgent') {
        slotContainer.style.display = 'block';
        slotField.required = false;
    } else {
        slotContainer.style.display = 'none';
        slotField.required = false;
        slotField.value = '';
    }
}

// EDIT FORM HANDLING
document.getElementById('editStaffForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const userId = document.getElementById('editUserId').value;
    const username = document.getElementById('editStaffName').value.trim();
    const email = document.getElementById('editStaffEmail').value.trim();
    const role = document.getElementById('editStaffRole').value;
    const branch = document.getElementById('editStaffBranch').value;
    const staffSlot = document.getElementById('editStaffSlot').value;

    // Enhanced Validation
    if (!username || username.length < 3 || !/^[a-zA-Z0-9_]+$/.test(username)) {
        alert('Username must be at least 3 characters and contain only letters, numbers, and underscores');
        return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        alert('Please enter a valid email address');
        return;
    }
    if (!role) {
        alert('Please select a role');
        return;
    }
    if (role !== 'Director' && !branch) {
        alert('Please select a branch');
        return;
    }
    try {
        const userData = {
            username,
            email,
            role,
            branch
        };

        if (role === 'SalesAgent' && staffSlot) {
            const slotNum = parseInt(staffSlot);
            if (isNaN(slotNum) || slotNum < 1) {
                alert('Staff slot must be a positive number');
                return;
            }
            userData.staffSlot = slotNum;
        }

        const result = await KGL.updateUser(userId, userData);
        
        if (result.success) {
            await loadUsers(); // Reload the user list
            this.reset();
            bootstrap.Modal.getInstance(document.getElementById('editUserModal')).hide();
            alert(`Staff member ${username} has been updated successfully`);
        } else {
            alert('Error: ' + (result.error || 'Failed to update staff member'));
        }
    } catch(err) {
        alert('Update failed: ' + err.message);
    }
});

// SALES OVERVIEW FUNCTIONS
function loadSalesOverview(sales){
    const cashSales = sales.filter((s) => s.saleType === 'Cash');
    const totalCash = cashSales.reduce((sum, s) => sum + getSaleAmount(s), 0);
    const avgCash = cashSales.length > 0 ? Math.round(totalCash / cashSales.length) : 0;

    const now = new Date();
    const todayStart = startOfDay(now);
    const weekStart = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
    const monthStart = startOfMonth(now);

    const todaySales = sales
        .filter((s) => {
            const d = getSaleDate(s);
            return d && d >= todayStart;
        })
        .reduce((sum, s) => sum + getSaleAmount(s), 0);
    const weekSales = sales
        .filter((s) => {
            const d = getSaleDate(s);
            return d && d >= weekStart;
        })
        .reduce((sum, s) => sum + getSaleAmount(s), 0);
    const monthSales = sales
        .filter((s) => {
            const d = getSaleDate(s);
            return d && d >= monthStart;
        })
        .reduce((sum, s) => sum + getSaleAmount(s), 0);

    document.getElementById('totalCashSales').innerText = formatUGX(totalCash);
    document.getElementById('cashTransactions').innerText = KGL.formatNumber(cashSales.length);
    document.getElementById('avgCashSale').innerText = formatUGX(avgCash);
    document.getElementById('todaySales').innerText = formatUGX(todaySales);
    document.getElementById('weekSales').innerText = formatUGX(weekSales);
    document.getElementById('monthSales').innerText = formatUGX(monthSales);

    const tbody = document.getElementById('recentSalesTable');
    const sorted = [...sales].sort((a, b) => {
        const da = getSaleDate(a)?.getTime() || 0;
        const db = getSaleDate(b)?.getTime() || 0;
        return db - da;
    });
    const recentSales = sorted.slice(0, 10);
    tbody.innerHTML = '';

    if (recentSales.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No sales data available</td></tr>';
        return;
    }

    recentSales.forEach((sale) => {
        const dateLabel = getSaleDate(sale)?.toLocaleDateString() || '--';
        const row = `
            <tr>
                <td>${dateLabel}</td>
                <td><span class="badge bg-${sale.saleType === 'Cash' ? 'success' : 'warning'}">${sale.saleType || '--'}</span></td>
                <td>${sale.produceName || 'N/A'} (${sale.produceType || 'N/A'})</td>
                <td>${sale.branch || 'N/A'}</td>
                <td>${formatUGX(getSaleAmount(sale))}</td>
                <td>${sale.salesAgentName || 'N/A'}</td>
            </tr>
        `;
        tbody.insertAdjacentHTML('beforeend', row);
    });
}

// CREDIT OVERVIEW FUNCTIONS
function loadCreditOverview(sales){
    const credits = sales.filter((s) => s.saleType === 'Credit');
    const totalExtended = credits.reduce((sum, c) => sum + getSaleAmount(c), 0);
    const outstanding = totalExtended;

    const now = new Date();
    const nowDay = startOfDay(now);
    const weekFromNow = new Date(nowDay.getTime() + 7 * 24 * 60 * 60 * 1000);
    const dueThisWeek = credits
        .filter((c) => {
            const due = c.dueDate ? new Date(c.dueDate) : null;
            return due && !Number.isNaN(due.getTime()) && due >= nowDay && due <= weekFromNow;
        })
        .reduce((sum, c) => sum + getSaleAmount(c), 0);
    const overdue = credits
        .filter((c) => {
            const due = c.dueDate ? new Date(c.dueDate) : null;
            return due && !Number.isNaN(due.getTime()) && due < nowDay;
        })
        .reduce((sum, c) => sum + getSaleAmount(c), 0);

    document.getElementById('totalCreditExtended').innerText = formatUGX(totalExtended);
    document.getElementById('outstandingCredit').innerText = formatUGX(outstanding);
    document.getElementById('creditTransactions').innerText = KGL.formatNumber(credits.length);
    document.getElementById('dueThisWeek').innerText = formatUGX(dueThisWeek);
    document.getElementById('overdueCredit').innerText = formatUGX(overdue);
    document.getElementById('paidThisMonth').innerText = formatUGX(0);

    const tbody = document.getElementById('creditAccountsTable');
    tbody.innerHTML = '';

    if (credits.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No credit accounts found</td></tr>';
        return;
    }

    const sortedCredits = [...credits].sort((a, b) => {
        const da = getSaleDate(a)?.getTime() || 0;
        const db = getSaleDate(b)?.getTime() || 0;
        return db - da;
    });

    sortedCredits.slice(0, 10).forEach((credit) => {
        const due = credit.dueDate ? new Date(credit.dueDate) : null;
        const validDue = due && !Number.isNaN(due.getTime());
        const dueDate = validDue ? due.toLocaleDateString() : 'N/A';
        const isOverdue = validDue && due < nowDay;
        const status = isOverdue ? 'Overdue' : 'Active';
        const statusClass = isOverdue ? 'danger' : 'warning';

        const row = `
            <tr>
                <td>${credit.buyerName || 'N/A'}</td>
                <td>${formatUGX(getSaleAmount(credit))}</td>
                <td>${dueDate}</td>
                <td>${credit.branch || 'N/A'}</td>
                <td><span class="badge bg-${statusClass}">${status}</span></td>
                <td>${credit.contact || 'N/A'}</td>
            </tr>
        `;
        tbody.insertAdjacentHTML('beforeend', row);
    });
}

async function loadSalesDrivenOverviews(){
    if (isDirectorRefreshRunning) {
        return;
    }
    isDirectorRefreshRunning = true;
    try {
        const sales = await fetchAllSalesForDirector();
        loadAggregates(sales);
        loadSalesOverview(sales);
        loadCreditOverview(sales);
    } catch (e) {
        console.error('Could not load director sales overviews', e);
        document.getElementById('recentSalesTable').innerHTML = '<tr><td colspan="6" class="text-center text-danger">Error loading sales data</td></tr>';
        document.getElementById('creditAccountsTable').innerHTML = '<tr><td colspan="6" class="text-center text-danger">Error loading credit data</td></tr>';
    } finally {
        isDirectorRefreshRunning = false;
    }
}

function startDirectorAutoRefresh() {
    if (directorRefreshTimer) {
        clearInterval(directorRefreshTimer);
    }

    directorRefreshTimer = setInterval(async () => {
        if (document.visibilityState !== 'visible') {
            return;
        }

        await loadSalesDrivenOverviews();
        await loadStockOverview();
    }, DIRECTOR_AUTO_REFRESH_MS);
}

// STOCK OVERVIEW FUNCTIONS
async function loadStockOverview(){
    try{
        const result = await KGL.getInventory();
        if (result.success) {
            const inventory = Array.isArray(result.data?.data?.inventory)
                ? result.data.data.inventory
                : (Array.isArray(result.data?.inventory) ? result.data.inventory : []);
            
            // Calculate branch totals
            const maganjoStock = inventory.filter(i => i.branch === 'Maganjo');
            const matuggaStock = inventory.filter(i => i.branch === 'Matugga');
            
            const maganjoTotalKg = maganjoStock.reduce((sum, i) => sum + i.stockKg, 0);
            const maganjoValue = maganjoStock.reduce((sum, i) => sum + (i.stockKg * i.sellingPrice), 0);
            
            const matuggaTotalKg = matuggaStock.reduce((sum, i) => sum + i.stockKg, 0);
            const matuggaValue = matuggaStock.reduce((sum, i) => sum + (i.stockKg * i.sellingPrice), 0);
            
            // Update UI
            document.getElementById('maganjoTotalStock').innerText = maganjoTotalKg.toLocaleString() + ' kg';
            document.getElementById('maganjoStockValue').innerText = 'UGX ' + maganjoValue.toLocaleString();
            document.getElementById('maganjoProductTypes').innerText = maganjoStock.length;
            
            document.getElementById('matuggaTotalStock').innerText = matuggaTotalKg.toLocaleString() + ' kg';
            document.getElementById('matuggaStockValue').innerText = 'UGX ' + matuggaValue.toLocaleString();
            document.getElementById('matuggaProductTypes').innerText = matuggaStock.length;
            
            // Inventory table
            const tbody = document.getElementById('inventoryTable');
            tbody.innerHTML = '';
            
            if (inventory.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-4">No inventory data available</td></tr>';
                return;
            }
            
            inventory.forEach(item => {
                const totalValue = item.stockKg * item.sellingPrice;
                const row = `
                    <tr>
                        <td>${item.produceName}</td>
                        <td>${item.produceType}</td>
                        <td>${item.branch}</td>
                        <td>${item.stockKg.toLocaleString()} kg</td>
                        <td>UGX ${item.sellingPrice.toLocaleString()}</td>
                        <td>UGX ${totalValue.toLocaleString()}</td>
                    </tr>
                `;
                tbody.insertAdjacentHTML('beforeend', row);
            });
        }
    }catch(e){ 
        console.error('Could not load stock overview', e);
        document.getElementById('inventoryTable').innerHTML = '<tr><td colspan="6" class="text-center text-danger">Error loading inventory data</td></tr>';
    }
}

// PRINT FUNCTION
function printSection(sectionId) {
    const sectionTitles = {
        'agg-section': 'Consolidated Revenue Aggregations Report',
        'sales-section': 'Sales Overview Report',
        'credit-section': 'Credit Overview Report',
        'stock-section': 'Stock Overview Report',
        'user-section': 'Staff Registry Report'
    };

    const sectionElement = document.getElementById(sectionId);
    const title = sectionTitles[sectionId] || 'Director Report';
    
    // Create print content
    const printContent = `
        <div class="print-header">
            <h2>KARIBU GROCERIES LTD</h2>
            <h3>${title}</h3>
        </div>
        <div class="print-date">
            Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}
        </div>
        ${sectionElement.innerHTML}
    `;

    // Create print window
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>${title}</title>
            <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
            <style>
                @page {
                    margin: 0.5in;
                    size: A4;
                }
                
                body {
                    font-size: 12px;
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                }
                
                .print-header {
                    text-align: center;
                    margin-bottom: 20px;
                    border-bottom: 2px solid #000;
                    padding-bottom: 10px;
                }
                
                .print-header h2 {
                    color: #3d7e60;
                    margin-bottom: 5px;
                    font-size: 18px;
                }
                
                .print-header h3 {
                    color: #000;
                    margin: 0;
                    font-size: 14px;
                }
                
                .print-date {
                    text-align: right;
                    font-size: 10px;
                    margin-bottom: 15px;
                    color: #666;
                }
                
                .card {
                    border: 1px solid #dee2e6 !important;
                    box-shadow: none !important;
                    margin-bottom: 15px;
                }
                
                .card-body {
                    padding: 15px;
                }
                
                .table {
                    font-size: 11px;
                    margin-bottom: 0;
                }
                
                .table th, .table td {
                    padding: 6px 4px;
                    border: 1px solid #dee2e6;
                }
                
                .table th {
                    background-color: #f8f9fa !important;
                    font-weight: bold;
                }
                
                h4, h5, h6 {
                    color: #000 !important;
                    font-size: 14px;
                    margin-bottom: 10px;
                }
                
                .d-flex {
                    display: block !important;
                }
                
                .justify-content-between {
                    text-align: left !important;
                }
                
                .align-items-center {
                    align-items: flex-start !important;
                }
                
                .period-card, .branch-card {
                    break-inside: avoid;
                    margin-bottom: 15px;
                }
                
                .revenue-grid {
                    display: block !important;
                }
                
                .period-card {
                    display: inline-block;
                    width: 48%;
                    margin-right: 2%;
                    vertical-align: top;
                }
                
                .badge {
                    border: 1px solid;
                    padding: 2px 6px;
                    font-size: 10px;
                }
                
                .text-success { color: #198754 !important; }
                .text-danger { color: #dc3545 !important; }
                .text-warning { color: #ffc107 !important; }
                .text-info { color: #0dcaf0 !important; }
                .text-primary { color: #0d6efd !important; }
                
                .fw-bold { font-weight: bold !important; }
                .border-bottom { border-bottom: 1px solid #dee2e6 !important; }
                .pb-2 { padding-bottom: 8px !important; }
                .mb-3 { margin-bottom: 12px !important; }
            </style>
        </head>
        <body>
            ${printContent}
        </body>
        </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    
    // Wait for content to load then print
    setTimeout(() => {
        printWindow.print();
        printWindow.close();
    }, 500);
}

// Prevent back button navigation
window.addEventListener('load', function() {
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
        return;
    }
    const role = KGL.getRole();
    if (role !== 'director') {
        window.location.replace('index.html');
    }
});

// Handle browser back/forward buttons
window.addEventListener('pageshow', function(event) {
    if (event.persisted || !localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
    }
    const role = KGL.getRole();
    if (role !== 'director') {
        window.location.replace('index.html');
    }
});

// Check periodically for logout status
setInterval(function() {
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
    }
    const role = KGL.getRole();
    if (role !== 'director') {
        window.location.replace('index.html');
    }
}, 1000); // Check every second

document.addEventListener('DOMContentLoaded', function(){
    // Check authentication
    if (!localStorage.getItem('token') || !KGL.checkLogoutStatus()) {
        window.location.replace('index.html');
        return;
    }

    // Verify director role
    const role = KGL.getRole();
    if (role !== 'director') {
        alert('Access denied. Director role required.');
        window.location.replace('index.html');
        return;
    }

    // Initialize page
    loadSalesDrivenOverviews();
    loadStockOverview();
    loadUsers();
    startDirectorAutoRefresh();
});
