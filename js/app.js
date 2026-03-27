// ========== Auth ==========
let authToken = localStorage.getItem('authToken') || null;
let currentUser = null;

function getAuthHeaders() {
    return authToken ? { 'Authorization': `Bearer ${authToken}` } : {};
}

async function api(endpoint, options = {}) {
    const res = await fetch(`/api${endpoint}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...getAuthHeaders(),
            ...options.headers
        }
    });
    if (res.status === 401) {
        authToken = null;
        currentUser = null;
        localStorage.removeItem('authToken');
        localStorage.removeItem('financeUser');
        updateUserUI();
        showToast('登录已过期，请重新登录', 'warning');
        throw new Error('Unauthorized');
    }
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '请求失败');
    return data;
}

// ========== Data Store ==========
const Store = {
    _data: null,

    defaults() {
        return {
            incomes: [],
            expenses: [],
            loans: [],
            borrowings: [],
            budgets: {},
            currentMonth: new Date().toISOString().slice(0, 7)
        };
    },

    async load() {
        if (!authToken) {
            this._data = this.defaults();
            return this._data;
        }
        try {
            const data = await api(`/finances/${currentMonth}`);
            this._data = {
                incomes: data.incomes || [],
                expenses: data.expenses || [],
                loans: data.loans || [],
                borrowings: data.borrowings || [],
                budgets: data.budgets || {},
                currentMonth
            };
        } catch {
            this._data = this.defaults();
        }
        return this._data;
    },

    async save() {
        if (!authToken) return;
    },

    reload() {
        return this.load();
    },

    get data() {
        return this._data || this.defaults();
    },

    get incomes() { return this.data.incomes; },
    get expenses() { return this.data.expenses; },
    get loans() { return this.data.loans; },
    get borrowings() { return this.data.borrowings; },
    get budgets() { return this.data.budgets; },

    async addIncome(item) {
        item.id = Date.now().toString();
        await api(`/finances/${currentMonth}`, {
            method: 'POST',
            body: JSON.stringify({ type: 'income', data: item })
        });
        this.incomes.push(item);
        return item;
    },
    async addExpense(item) {
        item.id = Date.now().toString();
        await api(`/finances/${currentMonth}`, {
            method: 'POST',
            body: JSON.stringify({ type: 'expense', data: item })
        });
        this.expenses.push(item);
        return item;
    },
    async addLoan(item) {
        item.id = Date.now().toString();
        await api(`/finances/${currentMonth}`, {
            method: 'POST',
            body: JSON.stringify({ type: 'loan', data: item })
        });
        this.loans.push(item);
        return item;
    },
    async addBorrowing(item) {
        item.id = Date.now().toString();
        await api(`/finances/${currentMonth}`, {
            method: 'POST',
            body: JSON.stringify({ type: 'borrowing', data: item })
        });
        this.borrowings.push(item);
        return item;
    },

    async updateIncome(id, data) {
        await api(`/finances/income/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ data, month: currentMonth })
        });
        const idx = this.incomes.findIndex(i => i.id === id);
        if (idx >= 0) Object.assign(this.incomes[idx], data);
    },
    async updateExpense(id, data) {
        await api(`/finances/expense/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ data, month: currentMonth })
        });
        const idx = this.expenses.findIndex(i => i.id === id);
        if (idx >= 0) Object.assign(this.expenses[idx], data);
    },
    async updateLoan(id, data) {
        await api(`/finances/loan/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ data, month: currentMonth })
        });
        const idx = this.loans.findIndex(i => i.id === id);
        if (idx >= 0) Object.assign(this.loans[idx], data);
    },
    async updateBorrowing(id, data) {
        await api(`/finances/borrowing/${id}`, {
            method: 'PUT',
            body: JSON.stringify({ data, month: currentMonth })
        });
        const idx = this.borrowings.findIndex(i => i.id === id);
        if (idx >= 0) Object.assign(this.borrowings[idx], data);
    },

    async deleteIncome(id) {
        await api(`/finances/income/${id}`, { method: 'DELETE' });
        this._data.incomes = this.incomes.filter(i => i.id !== id);
    },
    async deleteExpense(id) {
        await api(`/finances/expense/${id}`, { method: 'DELETE' });
        this._data.expenses = this.expenses.filter(i => i.id !== id);
    },
    async deleteLoan(id) {
        await api(`/finances/loan/${id}`, { method: 'DELETE' });
        this._data.loans = this.loans.filter(i => i.id !== id);
    },
    async deleteBorrowing(id) {
        await api(`/finances/borrowing/${id}`, { method: 'DELETE' });
        this._data.borrowings = this.borrowings.filter(i => i.id !== id);
    },

    async setBudget(month, data) {
        await api(`/finances/${month}`, {
            method: 'POST',
            body: JSON.stringify({ type: 'budget', data })
        });
        this.budgets = data;
    },

    getMonthData(month) {
        return {
            incomes: this.incomes.filter(i => i.date.startsWith(month)),
            expenses: this.expenses.filter(i => i.date.startsWith(month))
        };
    }
};

// ========== Category Configs ==========
const INCOME_CATEGORIES = {
    salary: { name: '工资薪金', icon: 'fa-money-bill-wave', color: '#10b981' },
    bonus: { name: '奖金补贴', icon: 'fa-gift', color: '#8b5cf6' },
    investment: { name: '投资收益', icon: 'fa-chart-line', color: '#3b82f6' },
    freelance: { name: '兼职副业', icon: 'fa-laptop-code', color: '#f59e0b' },
    rental: { name: '租金收入', icon: 'fa-home', color: '#ec4899' },
    other: { name: '其他收入', icon: 'fa-ellipsis-h', color: '#6b7280' }
};

const EXPENSE_CATEGORIES = {
    food: { name: '餐饮美食', icon: 'fa-utensils', color: '#ef4444' },
    transport: { name: '交通出行', icon: 'fa-car', color: '#f59e0b' },
    housing: { name: '住房物业', icon: 'fa-home', color: '#8b5cf6' },
    shopping: { name: '购物消费', icon: 'fa-shopping-bag', color: '#ec4899' },
    entertainment: { name: '休闲娱乐', icon: 'fa-gamepad', color: '#06b6d4' },
    education: { name: '教育学习', icon: 'fa-graduation-cap', color: '#3b82f6' },
    medical: { name: '医疗健康', icon: 'fa-hospital', color: '#ef4444' },
    utility: { name: '水电燃气', icon: 'fa-bolt', color: '#f59e0b' },
    insurance: { name: '保险费用', icon: 'fa-shield-alt', color: '#10b981' },
    transfer: { name: '转账还款', icon: 'fa-exchange-alt', color: '#6b7280' },
    other: { name: '其他支出', icon: 'fa-ellipsis-h', color: '#9ca3af' }
};

const LOAN_TYPES = {
    mortgage: { name: '房贷', icon: 'fa-home' },
    car: { name: '车贷', icon: 'fa-car' },
    personal: { name: '个人消费贷', icon: 'fa-credit-card' },
    education: { name: '教育贷款', icon: 'fa-graduation-cap' },
    business: { name: '经营贷款', icon: 'fa-briefcase' },
    other: { name: '其他贷款', icon: 'fa-file-invoice-dollar' }
};

// ========== State ==========
let currentMonth = new Date().toISOString().slice(0, 7);
let currentPage = localStorage.getItem('currentPage') || 'dashboard';
let quickType = 'expense';
let charts = {};
let currentTheme = localStorage.getItem('financeTheme') || 'light';

function applyTheme(theme) {
    currentTheme = theme === 'dark' ? 'dark' : 'light';
    document.body.classList.toggle('theme-dark', currentTheme === 'dark');
    localStorage.setItem('financeTheme', currentTheme);
    const btn = document.getElementById('themeToggleBtn');
    if (!btn) return;
    const icon = currentTheme === 'dark' ? 'fa-sun' : 'fa-moon';
    btn.innerHTML = `<i class="fas ${icon}"></i>`;
    btn.title = currentTheme === 'dark' ? '切换浅色模式' : '切换深色模式';
    btn.setAttribute('aria-label', btn.title);
}

function initTheme() {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const stored = localStorage.getItem('financeTheme');
    applyTheme(stored || (prefersDark ? 'dark' : 'light'));
}

function toggleTheme() {
    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
}

function autoScaleCardValues() {
    document.querySelectorAll('.card-value').forEach(el => {
        const defaultSize = parseFloat(getComputedStyle(el).getPropertyValue('--default-size') || '24');
        el.style.fontSize = defaultSize + 'px';
        const parent = el.parentElement;
        if (!parent) return;
        const maxW = parent.clientWidth;
        let size = defaultSize;
        while (el.scrollWidth > maxW && size > 10) {
            size -= 1;
            el.style.fontSize = size + 'px';
        }
    });
}

// ========== Init ==========
document.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    await initUserSystem();
    initNavigation();
    initQuickAdd();
    initAnalysisFilters();
    initCustomSelects();
    setCurrentDateInputs();
    switchPage(currentPage);
    await refreshAll();
});

// ========== Navigation ==========
function initNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            const page = item.dataset.page;
            switchPage(page);
            // Close mobile menu when nav item clicked
            closeMobileMenu();
        });
    });

    document.querySelectorAll('.mobile-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const page = tab.dataset.page;
            switchPage(page);
            closeMobileMenu();
        });
    });
}

function initCustomSelects() {
    const customSelects = document.querySelectorAll('.custom-select');
    customSelects.forEach(custom => {
        const targetId = custom.dataset.target;
        const nativeSelect = document.getElementById(targetId);
        if (!nativeSelect) return;
        const trigger = custom.querySelector('.custom-select-trigger');
        const triggerText = trigger.querySelector('span');
        const menu = custom.querySelector('.custom-select-menu');
        menu.innerHTML = '';

        Array.from(nativeSelect.options).forEach(option => {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = 'custom-select-option';
            item.dataset.value = option.value;
            item.textContent = option.textContent;
            item.addEventListener('click', () => {
                nativeSelect.value = option.value;
                nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
                triggerText.textContent = option.textContent;
                custom.classList.remove('open');
                syncCustomSelectState(custom, nativeSelect.value);
            });
            menu.appendChild(item);
        });

        syncCustomSelectState(custom, nativeSelect.value);
        const selected = nativeSelect.options[nativeSelect.selectedIndex];
        if (selected) triggerText.textContent = selected.textContent;

        trigger.addEventListener('click', e => {
            e.stopPropagation();
            document.querySelectorAll('.custom-select.open').forEach(el => {
                if (el !== custom) el.classList.remove('open');
            });
            custom.classList.toggle('open');
        });

        nativeSelect.addEventListener('change', () => {
            const active = nativeSelect.options[nativeSelect.selectedIndex];
            if (active) triggerText.textContent = active.textContent;
            syncCustomSelectState(custom, nativeSelect.value);
        });
    });

    document.addEventListener('click', () => {
        document.querySelectorAll('.custom-select.open').forEach(el => el.classList.remove('open'));
    });
}

function syncCustomSelectState(customSelect, value) {
    customSelect.querySelectorAll('.custom-select-option').forEach(option => {
        option.classList.toggle('active', option.dataset.value === value);
    });
}

function refreshCustomSelect(targetId) {
    const nativeSelect = document.getElementById(targetId);
    const custom = document.querySelector(`.custom-select[data-target="${targetId}"]`);
    if (!nativeSelect || !custom) return;
    const triggerText = custom.querySelector('.custom-select-trigger span');
    const menu = custom.querySelector('.custom-select-menu');
    menu.innerHTML = '';

    Array.from(nativeSelect.options).forEach(option => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'custom-select-option';
        item.dataset.value = option.value;
        item.textContent = option.textContent;
        item.addEventListener('click', () => {
            nativeSelect.value = option.value;
            nativeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            triggerText.textContent = option.textContent;
            custom.classList.remove('open');
            syncCustomSelectState(custom, nativeSelect.value);
        });
        menu.appendChild(item);
    });

    const selected = nativeSelect.options[nativeSelect.selectedIndex];
    if (selected) triggerText.textContent = selected.textContent;
    syncCustomSelectState(custom, nativeSelect.value);
}

function requireAuth() {
    if (!authToken || !currentUser) {
        window.location.href = '/login.html';
        return false;
    }
    return true;
}

function switchPage(page) {
    if (!requireAuth()) return;
    currentPage = page;
    localStorage.setItem('currentPage', page);
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    document.querySelector(`.nav-item[data-page="${page}"]`).classList.add('active');
    document.querySelectorAll('.mobile-tab').forEach(t => t.classList.remove('active'));
    const mobileTab = document.querySelector(`.mobile-tab[data-page="${page}"]`);
    if (mobileTab) mobileTab.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(`page-${page}`).classList.add('active');

    const titles = {
        dashboard: ['总览仪表盘', '家庭财务状况一览'],
        income: ['收入管理', '管理所有收入记录'],
        expense: ['支出管理', '管理所有支出记录'],
        loan: ['贷款管理', '管理贷款及还款计划'],
        borrowing: ['借款管理', '管理他人借款及收款计划'],
        analysis: ['统计分析', '深入分析财务数据'],
        budget: ['预算规划', '设置和管理月度预算']
    };
    document.getElementById('pageTitle').textContent = titles[page][0];
    document.getElementById('pageSubtitle').textContent = titles[page][1];

    if (page === 'analysis') refreshAnalysis();
    if (page === 'loan') renderLoanList();
    if (page === 'borrowing') renderBorrowingList();
}

// ========== Month Navigation ==========
async function changeMonth(delta) {
    if (!requireAuth()) return;
    const [y, m] = currentMonth.split('-').map(Number);
    let newM = m + delta;
    let newY = y;
    if (newM > 12) { newM = 1; newY++; }
    if (newM < 1) { newM = 12; newY--; }
    currentMonth = `${newY}-${String(newM).padStart(2, '0')}`;
    document.getElementById('currentMonth').textContent = `${newY}年${newM}月`;
    await refreshAll();
}

// ========== Refresh ==========
async function refreshAll() {
    if (!authToken) return;
    await Store.load();
    updateDashboard();
    renderIncomeList();
    renderExpenseList();
    renderLoanList();
    renderBorrowingList();
}

// ========== Dashboard ==========
function updateDashboard() {
    const { incomes, expenses } = Store.getMonthData(currentMonth);
    const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);
    const totalExpense = expenses.reduce((s, i) => s + Number(i.amount), 0);
    const balance = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? ((balance / totalIncome) * 100).toFixed(1) : 0;

    // Previous month
    const [y, m] = currentMonth.split('-').map(Number);
    const prevMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    const prev = Store.getMonthData(prevMonth);
    const prevIncome = prev.incomes.reduce((s, i) => s + Number(i.amount), 0);
    const prevExpense = prev.expenses.reduce((s, i) => s + Number(i.amount), 0);

    const incomeChange = prevIncome > 0 ? (((totalIncome - prevIncome) / prevIncome) * 100).toFixed(1) : 0;
    const expenseChange = prevExpense > 0 ? (((totalExpense - prevExpense) / prevExpense) * 100).toFixed(1) : 0;

    document.getElementById('dashIncome').textContent = `¥${formatNum(totalIncome)}`;
    document.getElementById('dashExpense').textContent = `¥${formatNum(totalExpense)}`;
    document.getElementById('dashBalance').textContent = `¥${formatNum(balance)}`;
    document.getElementById('dashIncomeChange').textContent = `${incomeChange >= 0 ? '+' : ''}${incomeChange}% 较上月`;
    document.getElementById('dashExpenseChange').textContent = `${expenseChange >= 0 ? '+' : ''}${expenseChange}% 较上月`;
    document.getElementById('dashBalanceRate').textContent = `储蓄率 ${savingsRate}%`;

    // Loan summary
    let totalLoanAmount = 0, totalMonthlyPayment = 0;
    Store.loans.forEach(loan => {
        totalLoanAmount += Number(loan.amount);
        const calc = calculateLoan(loan);
        totalMonthlyPayment += calc.monthlyPayment;
    });
    document.getElementById('dashLoanTotal').textContent = `¥${formatNum(totalLoanAmount)}`;
    document.getElementById('dashLoanMonthly').textContent = `月供 ¥${formatNum(totalMonthlyPayment)}`;
    autoScaleCardValues();

    // Charts
    renderTrendChart();
    renderExpensePieChart();
    renderRecentTransactions();
}

function renderTrendChart() {
    const ctx = document.getElementById('trendChart');
    if (!ctx) return;
    if (charts.trend) charts.trend.destroy();

    const months = [];
    const incomeData = [];
    const expenseData = [];

    for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        months.push(`${d.getMonth() + 1}月`);
        const data = Store.getMonthData(m);
        incomeData.push(data.incomes.reduce((s, x) => s + Number(x.amount), 0));
        expenseData.push(data.expenses.reduce((s, x) => s + Number(x.amount), 0));
    }

    charts.trend = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [
                {
                    label: '收入',
                    data: incomeData,
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16,185,129,0.1)',
                    fill: true,
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 4,
                    pointBackgroundColor: '#10b981'
                },
                {
                    label: '支出',
                    data: expenseData,
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239,68,68,0.1)',
                    fill: true,
                    tension: 0.4,
                    borderWidth: 2,
                    pointRadius: 4,
                    pointBackgroundColor: '#ef4444'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', labels: { usePointStyle: true, padding: 16 } }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { callback: v => `¥${formatNum(v)}` },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                x: { grid: { display: false } }
            }
        }
    });
}

function renderExpensePieChart() {
    const ctx = document.getElementById('expensePieChart');
    if (!ctx) return;
    if (charts.expensePie) charts.expensePie.destroy();

    const { expenses } = Store.getMonthData(currentMonth);
    const byCategory = {};
    expenses.forEach(e => {
        byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
    });

    const labels = Object.keys(byCategory).map(k => EXPENSE_CATEGORIES[k]?.name || k);
    const data = Object.values(byCategory);
    const colors = Object.keys(byCategory).map(k => EXPENSE_CATEGORIES[k]?.color || '#9ca3af');

    if (data.length === 0) {
        labels.push('暂无数据');
        data.push(1);
        colors.push('#e2e8f0');
    }

    charts.expensePie = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: {
                    position: 'right',
                    labels: { usePointStyle: true, padding: 12, font: { size: 12 } }
                }
            }
        }
    });
}

function renderRecentTransactions() {
    const container = document.getElementById('recentTransactions');
    const all = [
        ...Store.incomes.map(i => ({ ...i, type: 'income' })),
        ...Store.expenses.map(i => ({ ...i, type: 'expense' }))
    ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

    if (all.length === 0) {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-receipt"></i><p>暂无交易记录</p></div>';
        return;
    }

    container.innerHTML = all.map(t => {
        const cat = t.type === 'income' ? INCOME_CATEGORIES[t.category] : EXPENSE_CATEGORIES[t.category];
        return `
            <div class="transaction-item">
                <div class="transaction-left">
                    <div class="transaction-icon ${t.type}">
                        <i class="fas ${cat?.icon || 'fa-circle'}"></i>
                    </div>
                    <div class="transaction-info">
                        <div class="transaction-category">${cat?.name || t.category}</div>
                        <div class="transaction-date">${t.date} ${t.note ? '· ' + t.note : ''}</div>
                    </div>
                    </div>
                </div>
            </div>`;
    }).join('');
}

// ========== Income CRUD ==========
function openIncomeModal(id) {
    if (!requireAuth()) return;
    const modal = document.getElementById('incomeModal');
    document.getElementById('incomeForm').reset();
    document.getElementById('incomeEditId').value = '';
    document.getElementById('incomeDate').value = todayStr();

    if (id) {
        const item = Store.incomes.find(i => i.id === id);
        if (item) {
            document.getElementById('incomeModalTitle').textContent = '编辑收入';
            document.getElementById('incomeEditId').value = id;
            document.getElementById('incomeAmount').value = item.amount;
            document.getElementById('incomeCategory').value = item.category;
            selectIncomeCategory(item.category);
            document.getElementById('incomeDate').value = item.date;
            document.getElementById('incomeNote').value = item.note || '';
        }
    } else {
        document.getElementById('incomeModalTitle').textContent = '添加收入';
        selectIncomeCategory('salary');
    }
    modal.classList.add('show');
}

async function submitIncome(e) {
    e.preventDefault();
    const id = document.getElementById('incomeEditId').value;
    const data = {
        amount: document.getElementById('incomeAmount').value,
        category: document.getElementById('incomeCategory').value,
        date: document.getElementById('incomeDate').value,
        note: document.getElementById('incomeNote').value
    };

    try {
        if (id) {
            await Store.updateIncome(id, data);
            showToast('收入已更新', 'success');
        } else {
            await Store.addIncome(data);
            showToast('收入已添加', 'success');
        }
        closeModal('incomeModal');
        await refreshAll();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteIncome(id) {
    showConfirm('确定删除此收入记录？', async () => {
        try {
            await Store.deleteIncome(id);
            showToast('已删除', 'success');
            await refreshAll();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

function selectIncomeCategory(category) {
    document.getElementById('incomeCategory').value = category;
    const buttons = document.querySelectorAll('#incomeCategoryGrid .category-btn');
    buttons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.category === category);
    });
}

function renderIncomeList() {
    const filter = document.getElementById('incomeCategoryFilter').value;
    let items = [...Store.incomes].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (filter !== 'all') items = items.filter(i => i.category === filter);

    const tbody = document.getElementById('incomeTableBody');
    const empty = document.getElementById('incomeEmpty');

    if (items.length === 0) {
        tbody.innerHTML = '';
        empty.style.display = 'block';
        document.getElementById('incomeTable').style.display = 'none';
        return;
    }

    empty.style.display = 'none';
    document.getElementById('incomeTable').style.display = 'table';

    tbody.innerHTML = items.map(i => {
        const cat = INCOME_CATEGORIES[i.category];
        return `
            <tr>
                <td class="col-date" data-label="日期">${i.date}</td>
                <td class="col-category" data-label="分类"><span class="category-badge"><i class="fas ${cat?.icon}" style="color:${cat?.color}"></i> ${cat?.name}</span></td>
                <td class="col-amount amount income-amount" data-label="金额">+¥${formatNum(i.amount)}</td>
                <td class="col-note" data-label="备注">${i.note || '-'}</td>
                <td class="col-action" data-label="操作">
                    <div class="action-btns">
                        <button class="btn-edit" onclick="openIncomeModal('${i.id}')"><i class="fas fa-edit"></i></button>
                        <button class="btn-delete" onclick="deleteIncome('${i.id}')"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            </tr>`;
    }).join('');
}

// ========== Expense CRUD ==========
function openExpenseModal(id) {
    if (!requireAuth()) return;
    const modal = document.getElementById('expenseModal');
    document.getElementById('expenseForm').reset();
    document.getElementById('expenseEditId').value = '';
    document.getElementById('expenseDate').value = todayStr();

    if (id) {
        const item = Store.expenses.find(i => i.id === id);
        if (item) {
            document.getElementById('expenseModalTitle').textContent = '编辑支出';
            document.getElementById('expenseEditId').value = id;
            document.getElementById('expenseAmount').value = item.amount;
            document.getElementById('expenseCategory').value = item.category;
            selectExpenseCategory(item.category);
            document.getElementById('expenseDate').value = item.date;
            document.getElementById('expenseNote').value = item.note || '';
        }
    } else {
        document.getElementById('expenseModalTitle').textContent = '添加支出';
        selectExpenseCategory('food');
    }
    modal.classList.add('show');
}

async function submitExpense(e) {
    e.preventDefault();
    const id = document.getElementById('expenseEditId').value;
    const data = {
        amount: document.getElementById('expenseAmount').value,
        category: document.getElementById('expenseCategory').value,
        date: document.getElementById('expenseDate').value,
        note: document.getElementById('expenseNote').value
    };

    try {
        if (id) {
            await Store.updateExpense(id, data);
            showToast('支出已更新', 'success');
        } else {
            await Store.addExpense(data);
            showToast('支出已添加', 'success');
        }
        closeModal('expenseModal');
        await refreshAll();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteExpense(id) {
    showConfirm('确定删除此支出记录？', async () => {
        try {
            await Store.deleteExpense(id);
            showToast('已删除', 'success');
            await refreshAll();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

function selectExpenseCategory(category) {
    document.getElementById('expenseCategory').value = category;
    const buttons = document.querySelectorAll('#expenseCategoryGrid .category-btn');
    buttons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.category === category);
    });
}

function renderExpenseList() {
    const filter = document.getElementById('expenseCategoryFilter').value;
    let items = [...Store.expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
    if (filter !== 'all') items = items.filter(i => i.category === filter);

    const tbody = document.getElementById('expenseTableBody');
    const empty = document.getElementById('expenseEmpty');

    if (items.length === 0) {
        tbody.innerHTML = '';
        empty.style.display = 'block';
        document.getElementById('expenseTable').style.display = 'none';
        return;
    }

    empty.style.display = 'none';
    document.getElementById('expenseTable').style.display = 'table';

    tbody.innerHTML = items.map(i => {
        const cat = EXPENSE_CATEGORIES[i.category];
        return `
            <tr>
                <td class="col-date" data-label="日期">${i.date}</td>
                <td class="col-category" data-label="分类"><span class="category-badge"><i class="fas ${cat?.icon}" style="color:${cat?.color}"></i> ${cat?.name}</span></td>
                <td class="col-amount amount expense-amount" data-label="金额">-¥${formatNum(i.amount)}</td>
                <td class="col-note" data-label="备注">${i.note || '-'}</td>
                <td class="col-action" data-label="操作">
                    <div class="action-btns">
                        <button class="btn-edit" onclick="openExpenseModal('${i.id}')"><i class="fas fa-edit"></i></button>
                        <button class="btn-delete" onclick="deleteExpense('${i.id}')"><i class="fas fa-trash"></i></button>
                    </div>
                </td>
            </tr>`;
    }).join('');
}

// ========== Quick Add ==========
function initQuickAdd() {
    renderQuickCategories();
}

function toggleQuickType(type) {
    quickType = type;
    document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b.dataset.type === type));
    renderQuickCategories();
}

function renderQuickCategories() {
    const cats = quickType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    const container = document.getElementById('quickCategories');
    container.innerHTML = Object.entries(cats).map(([key, cat]) =>
        `<button type="button" class="category-btn" data-cat="${key}" onclick="selectQuickCategory(this)">
            <i class="fas ${cat.icon}"></i>
            <span>${cat.name}</span>
        </button>`
    ).join('');
}

function selectQuickCategory(btn) {
    document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

function openQuickAdd() {
    if (!requireAuth()) return;
    document.getElementById('quickAddForm').reset();
    document.getElementById('quickDate').value = todayStr();
    document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
    toggleQuickType('expense');
    document.getElementById('quickAddModal').classList.add('show');
}

async function submitQuickAdd(e) {
    e.preventDefault();
    const amount = document.getElementById('quickAmount').value;
    const date = document.getElementById('quickDate').value;
    const note = document.getElementById('quickNote').value;
    const activeCat = document.querySelector('.category-btn.active');
    if (!activeCat) { showToast('请选择分类', 'warning'); return; }
    const category = activeCat.dataset.cat;

    try {
        if (quickType === 'income') {
            await Store.addIncome({ amount, category, date, note });
            showToast('收入已添加', 'success');
        } else {
            await Store.addExpense({ amount, category, date, note });
            showToast('支出已添加', 'success');
        }
        closeModal('quickAddModal');
        await refreshAll();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ========== Loan CRUD ==========
function openLoanModal(id) {
    if (!requireAuth()) return;
    const modal = document.getElementById('loanModal');
    document.getElementById('loanForm').reset();
    document.getElementById('loanEditId').value = '';
    document.getElementById('loanStartDate').value = todayStr();
    document.getElementById('loanPaidMonths').value = 0;

    if (id) {
        const item = Store.loans.find(l => l.id === id);
        if (item) {
            document.getElementById('loanModalTitle').textContent = '编辑贷款';
            document.getElementById('loanEditId').value = id;
            document.getElementById('loanName').value = item.name;
            document.getElementById('loanType').value = item.type;
            document.getElementById('loanAmount').value = item.amount;
            document.getElementById('loanRate').value = item.rate;
            document.getElementById('loanTerm').value = item.term;
            document.getElementById('loanMethod').value = item.method;
            document.getElementById('loanStartDate').value = item.startDate;
            document.getElementById('loanPaidMonths').value = item.paidMonths || 0;
        }
    } else {
        document.getElementById('loanModalTitle').textContent = '添加贷款';
    }
    refreshCustomSelect('loanType');
    refreshCustomSelect('loanMethod');
    modal.classList.add('show');
}

async function submitLoan(e) {
    e.preventDefault();
    const id = document.getElementById('loanEditId').value;
    const data = {
        name: document.getElementById('loanName').value,
        type: document.getElementById('loanType').value,
        amount: document.getElementById('loanAmount').value,
        rate: document.getElementById('loanRate').value,
        term: document.getElementById('loanTerm').value,
        method: document.getElementById('loanMethod').value,
        startDate: document.getElementById('loanStartDate').value,
        paidMonths: Number(document.getElementById('loanPaidMonths').value) || 0
    };

    try {
        if (id) {
            await Store.updateLoan(id, data);
            showToast('贷款已更新', 'success');
        } else {
            await Store.addLoan(data);
            showToast('贷款已添加', 'success');
        }
        closeModal('loanModal');
        await refreshAll();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteLoan(id) {
    showConfirm('确定删除此贷款记录？', async () => {
        try {
            await Store.deleteLoan(id);
            showToast('已删除', 'success');
            await refreshAll();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

function calculateLoan(loan) {
    const P = Number(loan.amount);
    const r = Number(loan.rate) / 100 / 12;
    const n = Number(loan.term);
    const paid = Number(loan.paidMonths) || 0;

    let monthlyPayment, totalInterest, totalPayment;
    let schedule = [];

    if (loan.method === 'equal') {
        // Equal payment (等额本息)
        if (r === 0) {
            monthlyPayment = P / n;
        } else {
            monthlyPayment = P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
        }
        totalPayment = monthlyPayment * n;
        totalInterest = totalPayment - P;

        let balance = P;
        for (let i = 1; i <= n; i++) {
            const interestPart = balance * r;
            const principalPart = monthlyPayment - interestPart;
            balance -= principalPart;
            schedule.push({
                month: i,
                payment: monthlyPayment,
                principal: principalPart,
                interest: interestPart,
                balance: Math.max(0, balance),
                paid: i <= paid
            });
        }
    } else {
        // Equal principal (等额本金)
        const principalPart = P / n;
        let balance = P;
        let totalInt = 0;

        for (let i = 1; i <= n; i++) {
            const interestPart = balance * r;
            const payment = principalPart + interestPart;
            totalInt += interestPart;
            balance -= principalPart;
            schedule.push({
                month: i,
                payment,
                principal: principalPart,
                interest: interestPart,
                balance: Math.max(0, balance),
                paid: i <= paid
            });
        }
        monthlyPayment = schedule[0].payment;
        totalInterest = totalInt;
        totalPayment = P + totalInt;
    }

    const paidPrincipal = schedule.filter(s => s.paid).reduce((sum, s) => sum + s.principal, 0);
    const paidInterest = schedule.filter(s => s.paid).reduce((sum, s) => sum + s.interest, 0);

    return {
        monthlyPayment,
        totalInterest,
        totalPayment,
        paidPrincipal,
        paidInterest,
        remainingPrincipal: P - paidPrincipal,
        schedule
    };
}

function renderLoanList() {
    const loans = Store.loans;
    const loanList = document.getElementById('loanList');
    const loanEmpty = document.getElementById('loanEmpty');

    // Update summary
    let totalAmount = 0, paidPrincipal = 0, remaining = 0, totalInterest = 0;
    loans.forEach(loan => {
        const calc = calculateLoan(loan);
        totalAmount += Number(loan.amount);
        paidPrincipal += calc.paidPrincipal;
        remaining += calc.remainingPrincipal;
        totalInterest += calc.totalInterest;
    });

    document.getElementById('loanTotalAmount').textContent = `¥${formatNum(totalAmount)}`;
    document.getElementById('loanPaidPrincipal').textContent = `¥${formatNum(paidPrincipal)}`;
    document.getElementById('loanRemaining').textContent = `¥${formatNum(remaining)}`;
    document.getElementById('loanTotalInterest').textContent = `¥${formatNum(totalInterest)}`;

    if (loans.length === 0) {
        loanList.innerHTML = '';
        loanEmpty.style.display = 'block';
        return;
    }

    loanEmpty.style.display = 'none';
    loanList.innerHTML = loans.map(loan => {
        const calc = calculateLoan(loan);
        const typeInfo = LOAN_TYPES[loan.type];
        const progress = (calc.paidPrincipal / Number(loan.amount) * 100).toFixed(1);
        const firstUnpaid = calc.schedule.find(s => !s.paid);
        const nextPayment = firstUnpaid ? firstUnpaid.payment : 0;

        // Build schedule rows (first 5 + expand/collapse)
        const scheduleRows = calc.schedule.map(s => `
            <tr class="${s.paid ? 'paid' : 'unpaid'}">
                <td>${s.month}</td>
                <td>¥${formatNum(s.payment)}</td>
                <td>¥${formatNum(s.principal)}</td>
                <td>¥${formatNum(s.interest)}</td>
                <td>¥${formatNum(s.balance)}</td>
                <td>
                    ${s.paid 
                        ? '<span class="status-paid">已还</span>'
                        : (s.month === loan.paidMonths + 1 
                            ? `<button class="btn-mark-paid" onclick="markAsPaid(event, '${loan.id}', ${s.month}, ${s.payment})">确认还款</button>`
                            : '<span class="status-pending">待还</span>')}
                </td>
            </tr>
        `).join('');

        return `
            <div class="loan-card" id="loan-${loan.id}">
                <div class="loan-card-header" onclick="toggleLoanSchedule('${loan.id}')">
                    <div class="loan-title">
                        <div class="loan-type-icon"><i class="fas ${typeInfo?.icon}"></i></div>
                        <div>
                            <div class="loan-name">${loan.name}</div>
                            <div class="loan-type-label">${typeInfo?.name} · 年利率 ${loan.rate}%</div>
                        </div>
                    </div>
                    <div class="loan-actions">
                        <button class="btn-edit" onclick="event.stopPropagation(); openLoanModal('${loan.id}')"><i class="fas fa-edit"></i></button>
                        <button class="btn-delete" onclick="event.stopPropagation(); deleteLoan('${loan.id}')"><i class="fas fa-trash"></i></button>
                        <span class="expand-icon"><i class="fas fa-chevron-down"></i></span>
                    </div>
                </div>
                <div class="loan-summary-section">
                    <div class="loan-progress">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: ${progress}%"></div>
                        </div>
                        <div class="progress-info">
                            <span>已还 ${loan.paidMonths}/${loan.term} 期</span>
                            <span>${progress}%</span>
                        </div>
                    </div>
                    <div class="loan-details-grid">
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">贷款总额</span>
                            <span class="loan-detail-value">¥${formatNum(loan.amount)}</span>
                        </div>
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">${loan.method === 'equal' ? '月供(等额本息)' : '首月月供'}</span>
                            <span class="loan-detail-value">¥${formatNum(nextPayment)}</span>
                        </div>
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">剩余本金</span>
                            <span class="loan-detail-value">¥${formatNum(calc.remainingPrincipal)}</span>
                        </div>
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">总利息</span>
                            <span class="loan-detail-value">¥${formatNum(calc.totalInterest)}</span>
                        </div>
                    </div>
                </div>
                <div class="loan-schedule-container" id="schedule-${loan.id}" style="display: none;">
                    <div class="schedule-header">
                        <h4>还款计划</h4>
                    </div>
                    <div class="schedule-table-wrap">
                        <table class="detail-table">
                            <thead>
                                <tr>
                                    <th>期数</th>
                                    <th>月供</th>
                                    <th>本金</th>
                                    <th>利息</th>
                                    <th>剩余本金</th>
                                    <th>状态</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${scheduleRows}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>`;
    }).join('');
}

function toggleLoanSchedule(id) {
    const scheduleContainer = document.getElementById(`schedule-${id}`);
    const loanCard = document.getElementById(`loan-${id}`);
    const expandIcon = loanCard.querySelector('.expand-icon i');
    
    if (scheduleContainer.style.display === 'none') {
        scheduleContainer.style.display = 'block';
        expandIcon.className = 'fas fa-chevron-up';
        loanCard.classList.add('expanded');
    } else {
        scheduleContainer.style.display = 'none';
        expandIcon.className = 'fas fa-chevron-down';
        loanCard.classList.remove('expanded');
    }
}

async function markAsPaid(event, loanId, month, paymentAmount) {
    event.stopPropagation();
    
    try {
        const loan = Store.loans.find(l => l.id === loanId);
        if (!loan) {
            showToast('未找到贷款记录', 'error');
            return;
        }
        
        if (loan.paidMonths >= month) {
            showToast('此期已还，请勿重复操作', 'warning');
            return;
        }
        
        const today = new Date().toISOString().slice(0, 10);
        const noteText = `${loan.name} 第${month}期还款`;

        await Store.updateLoan(loanId, { ...loan, paidMonths: month });
        
        const existingExpense = Store.expenses.find(e => e.note === noteText && e.category === 'transfer');
        if (!existingExpense) {
            await Store.addExpense({
                amount: paymentAmount,
                category: 'transfer',
                date: today,
                note: noteText
            });
        }
        
        showToast(`第${month}期还款已记录，已同步到支出`, 'success');
        await refreshAll();
        
        setTimeout(() => {
            const scheduleContainer = document.getElementById(`schedule-${loanId}`);
            const loanCard = document.getElementById(`loan-${loanId}`);
            if (scheduleContainer && loanCard) {
                scheduleContainer.style.display = 'block';
                const expandIcon = loanCard.querySelector('.expand-icon i');
                if (expandIcon) expandIcon.className = 'fas fa-chevron-up';
                loanCard.classList.add('expanded');
            }
        }, 100);
        
    } catch (err) {
        console.error('markAsPaid error:', err);
        showToast('操作失败: ' + err.message, 'error');
    }
}

// ========== Borrowing CRUD (借款管理) ==========
const BORROWING_TYPES = {
    personal: { name: '个人借款', icon: 'fa-user-friends' },
    business: { name: '生意借款', icon: 'fa-briefcase' },
    family: { name: '亲友借款', icon: 'fa-home' },
    other: { name: '其他借款', icon: 'fa-hand-holding-usd' }
};

function openBorrowingModal(id) {
    if (!requireAuth()) return;
    const modal = document.getElementById('borrowingModal');
    document.getElementById('borrowingForm').reset();
    document.getElementById('borrowingEditId').value = '';
    document.getElementById('borrowingStartDate').value = todayStr();
    document.getElementById('borrowingCollectedMonths').value = 0;

    if (id) {
        const item = Store.borrowings.find(b => b.id === id);
        if (item) {
            document.getElementById('borrowingModalTitle').textContent = '编辑借款';
            document.getElementById('borrowingEditId').value = id;
            document.getElementById('borrowingBorrower').value = item.borrower;
            document.getElementById('borrowingName').value = item.name;
            document.getElementById('borrowingAmount').value = item.amount;
            document.getElementById('borrowingRate').value = item.rate || '';
            document.getElementById('borrowingTerm').value = item.term;
            document.getElementById('borrowingMethod').value = item.method;
            document.getElementById('borrowingStartDate').value = item.startDate;
            document.getElementById('borrowingCollectedMonths').value = item.collectedMonths || 0;
        }
    } else {
        document.getElementById('borrowingModalTitle').textContent = '添加借款';
    }
    refreshCustomSelect('borrowingMethod');
    modal.classList.add('show');
}

async function submitBorrowing(e) {
    e.preventDefault();
    const id = document.getElementById('borrowingEditId').value;
    const data = {
        borrower: document.getElementById('borrowingBorrower').value,
        name: document.getElementById('borrowingName').value,
        amount: document.getElementById('borrowingAmount').value,
        rate: document.getElementById('borrowingRate').value || 0,
        term: document.getElementById('borrowingTerm').value,
        method: document.getElementById('borrowingMethod').value,
        startDate: document.getElementById('borrowingStartDate').value,
        collectedMonths: Number(document.getElementById('borrowingCollectedMonths').value) || 0
    };

    try {
        if (id) {
            await Store.updateBorrowing(id, data);
            showToast('借款已更新', 'success');
        } else {
            await Store.addBorrowing(data);
            showToast('借款已添加', 'success');
        }
        closeModal('borrowingModal');
        await refreshAll();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function deleteBorrowing(id) {
    showConfirm('确定删除此借款记录？', async () => {
        try {
            await Store.deleteBorrowing(id);
            showToast('已删除', 'success');
            await refreshAll();
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

function calculateBorrowing(borrowing) {
    const P = Number(borrowing.amount);
    const r = Number(borrowing.rate || 0) / 100 / 12;
    const n = Number(borrowing.term);
    const collected = Number(borrowing.collectedMonths) || 0;

    let monthlyPayment, totalInterest, totalPayment;
    let schedule = [];

    if (borrowing.method === 'lump') {
        // Lump sum at end
        totalInterest = P * r * n;
        totalPayment = P + totalInterest;
        monthlyPayment = 0;
        
        for (let i = 1; i <= n; i++) {
            schedule.push({
                month: i,
                payment: i === n ? totalPayment : 0,
                principal: i === n ? P : 0,
                interest: i === n ? totalInterest : 0,
                balance: i === n ? 0 : P,
                collected: i <= collected
            });
        }
    } else if (borrowing.method === 'equal') {
        // Equal payment (等额本息)
        if (r === 0) {
            monthlyPayment = P / n;
        } else {
            monthlyPayment = P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
        }
        totalPayment = monthlyPayment * n;
        totalInterest = totalPayment - P;

        let balance = P;
        for (let i = 1; i <= n; i++) {
            const interestPart = balance * r;
            const principalPart = monthlyPayment - interestPart;
            balance -= principalPart;
            schedule.push({
                month: i,
                payment: monthlyPayment,
                principal: principalPart,
                interest: interestPart,
                balance: Math.max(0, balance),
                collected: i <= collected
            });
        }
    } else {
        // Equal principal (等额本金)
        const principalPart = P / n;
        let balance = P;
        let totalInt = 0;

        for (let i = 1; i <= n; i++) {
            const interestPart = balance * r;
            const payment = principalPart + interestPart;
            totalInt += interestPart;
            balance -= principalPart;
            schedule.push({
                month: i,
                payment,
                principal: principalPart,
                interest: interestPart,
                balance: Math.max(0, balance),
                collected: i <= collected
            });
        }
        monthlyPayment = schedule[0].payment;
        totalInterest = totalInt;
        totalPayment = P + totalInt;
    }

    const collectedPrincipal = schedule.filter(s => s.collected).reduce((sum, s) => sum + s.principal, 0);
    const collectedInterest = schedule.filter(s => s.collected).reduce((sum, s) => sum + s.interest, 0);

    return {
        monthlyPayment,
        totalInterest,
        totalPayment,
        collectedPrincipal,
        collectedInterest,
        remainingPrincipal: P - collectedPrincipal,
        schedule
    };
}

function renderBorrowingList() {
    const borrowings = Store.borrowings;
    const borrowingList = document.getElementById('borrowingList');
    const borrowingEmpty = document.getElementById('borrowingEmpty');

    // Update summary
    let totalAmount = 0, collectedPrincipal = 0, remaining = 0, totalInterest = 0;
    borrowings.forEach(b => {
        const calc = calculateBorrowing(b);
        totalAmount += Number(b.amount);
        collectedPrincipal += calc.collectedPrincipal;
        remaining += calc.remainingPrincipal;
        totalInterest += calc.totalInterest;
    });

    document.getElementById('borrowingTotalAmount').textContent = `¥${formatNum(totalAmount)}`;
    document.getElementById('borrowingCollectedPrincipal').textContent = `¥${formatNum(collectedPrincipal)}`;
    document.getElementById('borrowingRemaining').textContent = `¥${formatNum(remaining)}`;
    document.getElementById('borrowingTotalInterest').textContent = `¥${formatNum(totalInterest)}`;

    if (borrowings.length === 0) {
        borrowingList.innerHTML = '';
        borrowingEmpty.style.display = 'block';
        return;
    }

    borrowingEmpty.style.display = 'none';
    borrowingList.innerHTML = borrowings.map(borrowing => {
        const calc = calculateBorrowing(borrowing);
        const progress = (calc.collectedPrincipal / Number(borrowing.amount) * 100).toFixed(1);
        const firstUncollected = calc.schedule.find(s => !s.collected);
        const nextCollection = firstUncollected ? firstUncollected.payment : 0;

        // Build schedule rows
        const scheduleRows = calc.schedule.map(s => `
            <tr class="${s.collected ? 'paid' : 'unpaid'}">
                <td>${s.month}</td>
                <td>¥${formatNum(s.payment)}</td>
                <td>¥${formatNum(s.principal)}</td>
                <td>¥${formatNum(s.interest)}</td>
                <td>¥${formatNum(s.balance)}</td>
                <td>
                    ${s.collected 
                        ? '<span class="status-paid">已收</span>'
                        : (s.month === borrowing.collectedMonths + 1 
                            ? `<button class="btn-mark-received" onclick="markBorrowingAsReceived(event, '${borrowing.id}', ${s.month}, ${s.payment})">确认收款</button>`
                            : '<span class="status-pending">待收</span>')}
                </td>
            </tr>
        `).join('');

        return `
            <div class="loan-card" id="borrowing-${borrowing.id}">
                <div class="loan-card-header" onclick="toggleBorrowingSchedule('${borrowing.id}')">
                    <div class="loan-title">
                        <div class="loan-type-icon borrowing"><i class="fas fa-hand-holding-usd"></i></div>
                        <div>
                            <div class="loan-name">${borrowing.name}</div>
                            <div class="loan-type-label">借款人: ${borrowing.borrower} · ${borrowing.rate ? `年利率 ${borrowing.rate}%` : '无息'}</div>
                        </div>
                    </div>
                    <div class="loan-actions">
                        <button class="btn-edit" onclick="event.stopPropagation(); openBorrowingModal('${borrowing.id}')"><i class="fas fa-edit"></i></button>
                        <button class="btn-delete" onclick="event.stopPropagation(); deleteBorrowing('${borrowing.id}')"><i class="fas fa-trash"></i></button>
                        <span class="expand-icon"><i class="fas fa-chevron-down"></i></span>
                    </div>
                </div>
                <div class="loan-summary-section">
                    <div class="loan-progress">
                        <div class="progress-bar">
                            <div class="progress-fill borrowing" style="width: ${progress}%"></div>
                        </div>
                        <div class="progress-info">
                            <span>已收 ${borrowing.collectedMonths}/${borrowing.term} 期</span>
                            <span>${progress}%</span>
                        </div>
                    </div>
                    <div class="loan-details-grid">
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">借款总额</span>
                            <span class="loan-detail-value">¥${formatNum(borrowing.amount)}</span>
                        </div>
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">${borrowing.method === 'equal' ? '月收(等额本息)' : borrowing.method === 'lump' ? '到期应收' : '首月月收'}</span>
                            <span class="loan-detail-value">¥${formatNum(nextCollection)}</span>
                        </div>
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">待收本金</span>
                            <span class="loan-detail-value">¥${formatNum(calc.remainingPrincipal)}</span>
                        </div>
                        <div class="loan-detail-item">
                            <span class="loan-detail-label">总利息</span>
                            <span class="loan-detail-value">¥${formatNum(calc.totalInterest)}</span>
                        </div>
                    </div>
                </div>
                <div class="loan-schedule-container" id="borrowing-schedule-${borrowing.id}" style="display: none;">
                    <div class="schedule-header">
                        <h4>收款计划</h4>
                    </div>
                    <div class="schedule-table-wrap">
                        <table class="detail-table">
                            <thead>
                                <tr>
                                    <th>期数</th>
                                    <th>应收</th>
                                    <th>本金</th>
                                    <th>利息</th>
                                    <th>待收余额</th>
                                    <th>状态</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${scheduleRows}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>`;
    }).join('');
}

function toggleBorrowingSchedule(id) {
    const scheduleContainer = document.getElementById(`borrowing-schedule-${id}`);
    const borrowingCard = document.getElementById(`borrowing-${id}`);
    const expandIcon = borrowingCard.querySelector('.expand-icon i');
    
    if (scheduleContainer.style.display === 'none') {
        scheduleContainer.style.display = 'block';
        expandIcon.className = 'fas fa-chevron-up';
        borrowingCard.classList.add('expanded');
    } else {
        scheduleContainer.style.display = 'none';
        expandIcon.className = 'fas fa-chevron-down';
        borrowingCard.classList.remove('expanded');
    }
}

async function markBorrowingAsReceived(event, borrowingId, month, amount) {
    event.stopPropagation();
    
    try {
        const borrowing = Store.borrowings.find(b => b.id === borrowingId);
        if (!borrowing) {
            showToast('未找到借款记录', 'error');
            return;
        }
        
        if (borrowing.collectedMonths >= month) {
            showToast('此期已收款，请勿重复操作', 'warning');
            return;
        }
        
        const today = new Date().toISOString().slice(0, 10);
        const noteText = `${borrowing.name} - ${borrowing.borrower} 第${month}期收款`;

        await Store.updateBorrowing(borrowingId, { ...borrowing, collectedMonths: month });
        
        const existingIncome = Store.incomes.find(i => i.note === noteText && i.category === 'other');
        if (!existingIncome) {
            await Store.addIncome({
                amount: amount,
                category: 'other',
                date: today,
                note: noteText
            });
        }
        
        showToast(`第${month}期收款已记录，已同步到收入`, 'success');
        await refreshAll();
        
        setTimeout(() => {
            const scheduleContainer = document.getElementById(`borrowing-schedule-${borrowingId}`);
            const borrowingCard = document.getElementById(`borrowing-${borrowingId}`);
            if (scheduleContainer && borrowingCard) {
                scheduleContainer.style.display = 'block';
                const expandIcon = borrowingCard.querySelector('.expand-icon i');
                if (expandIcon) expandIcon.className = 'fas fa-chevron-up';
                borrowingCard.classList.add('expanded');
            }
        }, 100);
        
    } catch (err) {
        console.error('markBorrowingAsReceived error:', err);
        showToast('操作失败: ' + err.message, 'error');
    }
}

// ========== Budget ==========
function openBudgetModal() {
    if (!requireAuth()) return;
    const modal = document.getElementById('budgetModal');
    document.getElementById('budgetForm').reset();

    const existing = Store.budgets[currentMonth];
    if (existing) {
        document.getElementById('budgetTotal').value = existing.total || '';
    }

    const container = document.getElementById('budgetCategoryList');
    container.innerHTML = Object.entries(EXPENSE_CATEGORIES).map(([key, cat]) => {
        const val = existing?.categories?.[key] || '';
        return `
            <div class="budget-category-input">
                <i class="fas ${cat.icon}" style="color:${cat.color}"></i>
                <span>${cat.name}</span>
                <input type="number" data-cat="${key}" placeholder="预算金额" value="${val}" step="0.01" min="0">
            </div>`;
    }).join('');
}

async function submitBudget(e) {
    e.preventDefault();
    const total = document.getElementById('budgetTotal').value;
    const categories = {};
    document.querySelectorAll('#budgetCategoryList input').forEach(input => {
        if (input.value) categories[input.dataset.cat] = Number(input.value);
    });

    try {
        await Store.setBudget(currentMonth, { total: Number(total), categories });
        showToast('预算已保存', 'success');
        closeModal('budgetModal');
        renderBudgetList();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderBudgetList() {
    const container = document.getElementById('budgetList');
    const empty = document.getElementById('budgetEmpty');
    const budget = Store.budgets[currentMonth];

    if (!budget) {
        container.innerHTML = '';
        container.appendChild(empty);
        empty.style.display = 'block';
        return;
    }

    empty.style.display = 'none';
    const { expenses } = Store.getMonthData(currentMonth);
    const spentByCategory = {};
    expenses.forEach(e => {
        spentByCategory[e.category] = (spentByCategory[e.category] || 0) + Number(e.amount);
    });

    const totalSpent = Object.values(spentByCategory).reduce((s, v) => s + v, 0);
    const totalBudget = budget.total || 0;
    const totalPct = totalBudget > 0 ? (totalSpent / totalBudget * 100).toFixed(1) : 0;

    let html = `
        <div class="budget-card">
            <div class="budget-header">
                <h3>${currentMonth.replace('-', '年')}月 预算执行情况</h3>
                <div class="budget-total">已用 <span>¥${formatNum(totalSpent)}</span> / ¥${formatNum(totalBudget)}</div>
            </div>
            <div class="budget-category-bar" style="height:10px;margin-bottom:20px">
                <div class="budget-category-fill ${totalPct > 100 ? 'danger' : totalPct > 80 ? 'warning' : 'safe'}" style="width:${Math.min(totalPct, 100)}%"></div>
            </div>`;

    if (budget.categories) {
        Object.entries(budget.categories).forEach(([key, budgetAmt]) => {
            const cat = EXPENSE_CATEGORIES[key];
            const spent = spentByCategory[key] || 0;
            const pct = budgetAmt > 0 ? (spent / budgetAmt * 100).toFixed(1) : 0;
            html += `
                <div class="budget-category-item">
                    <div class="budget-category-icon" style="background:${cat.color}20;color:${cat.color}">
                        <i class="fas ${cat.icon}"></i>
                    </div>
                    <div class="budget-category-info">
                        <div class="budget-category-name">
                            <span>${cat.name}</span>
                            <span>¥${formatNum(spent)} / ¥${formatNum(budgetAmt)}</span>
                        </div>
                        <div class="budget-category-bar">
                            <div class="budget-category-fill ${pct > 100 ? 'danger' : pct > 80 ? 'warning' : 'safe'}" style="width:${Math.min(pct, 100)}%"></div>
                        </div>
                    </div>
                </div>`;
        });
    }

    html += '</div>';
    container.innerHTML = html;
}

// ========== Analysis ==========
function initAnalysisFilters() {
    // Populate year dropdown
    const yearSelect = document.getElementById('analysisYear');
    const currentYear = new Date().getFullYear();
    let yearOptions = '';
    for (let y = currentYear; y >= currentYear - 5; y--) {
        yearOptions += `<option value="${y}">${y}年</option>`;
    }
    yearSelect.innerHTML = yearOptions;
    
    // Set current month
    const currentMonthNum = String(new Date().getMonth() + 1).padStart(2, '0');
    document.getElementById('analysisMonth').value = currentMonthNum;
    
    // Set current day
    document.getElementById('analysisDay').value = todayStr();

    refreshCustomSelect('analysisYear');
    refreshCustomSelect('analysisMonth');
    refreshCustomSelect('analysisFilterType');
}

function updateAnalysisFilters() {
    const filterType = document.getElementById('analysisFilterType').value;
    const yearGroup = document.getElementById('yearFilterGroup');
    const monthGroup = document.getElementById('monthFilterGroup');
    const dayGroup = document.getElementById('dayFilterGroup');
    
    yearGroup.style.display = 'block';
    
    if (filterType === 'year') {
        monthGroup.style.display = 'none';
        dayGroup.style.display = 'none';
    } else if (filterType === 'month') {
        monthGroup.style.display = 'block';
        dayGroup.style.display = 'none';
    } else if (filterType === 'day') {
        monthGroup.style.display = 'none';
        dayGroup.style.display = 'block';
    }
    
    refreshAnalysis();
}

function getFilteredAnalysisData() {
    const filterType = document.getElementById('analysisFilterType').value;
    const year = document.getElementById('analysisYear').value;
    const month = document.getElementById('analysisMonth').value;
    const day = document.getElementById('analysisDay').value;
    
    let filteredIncomes = [];
    let filteredExpenses = [];
    let label = '';
    
    if (filterType === 'year') {
        filteredIncomes = Store.incomes.filter(i => i.date.startsWith(year));
        filteredExpenses = Store.expenses.filter(e => e.date.startsWith(year));
        label = `${year}年`;
    } else if (filterType === 'month') {
        if (month === 'all') {
            filteredIncomes = Store.incomes.filter(i => i.date.startsWith(year));
            filteredExpenses = Store.expenses.filter(e => e.date.startsWith(year));
            label = `${year}年全年`;
        } else {
            const prefix = `${year}-${month}`;
            filteredIncomes = Store.incomes.filter(i => i.date.startsWith(prefix));
            filteredExpenses = Store.expenses.filter(e => e.date.startsWith(prefix));
            label = `${year}年${parseInt(month)}月`;
        }
    } else if (filterType === 'day') {
        filteredIncomes = Store.incomes.filter(i => i.date === day);
        filteredExpenses = Store.expenses.filter(e => e.date === day);
        label = day;
    }
    
    return { incomes: filteredIncomes, expenses: filteredExpenses, label };
}

function refreshAnalysis() {
    const { incomes, expenses, label } = getFilteredAnalysisData();
    
    // Calculate totals
    const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);
    const totalExpense = expenses.reduce((s, i) => s + Number(i.amount), 0);
    const balance = totalIncome - totalExpense;
    
    // Update summary cards
    document.getElementById('analysisIncomeLabel').textContent = `收入总计 (${label})`;
    document.getElementById('analysisExpenseLabel').textContent = `支出总计 (${label})`;
    document.getElementById('analysisIncomeTotal').textContent = `¥${formatNum(totalIncome)}`;
    document.getElementById('analysisExpenseTotal').textContent = `¥${formatNum(totalExpense)}`;
    document.getElementById('analysisBalance').textContent = `¥${formatNum(balance)}`;
    document.getElementById('analysisBalance').style.color = balance >= 0 ? 'var(--success)' : 'var(--danger)';
    autoScaleCardValues();
    
    renderYearlyBarChart();
    renderExpenseCategoryChart();
    renderIncomeSourceChart();
    renderSavingsRateChart();
    renderLoanProgressChart();
    renderHealthScore();
}

function renderYearlyBarChart() {
    const ctx = document.getElementById('yearlyBarChart');
    if (!ctx) return;
    if (charts.yearly) charts.yearly.destroy();

    const filterType = document.getElementById('analysisFilterType').value;
    const year = document.getElementById('analysisYear').value;
    const month = document.getElementById('analysisMonth').value;
    
    let labels = [];
    let incomeData = [];
    let expenseData = [];
    
    if (filterType === 'year') {
        // Show all 12 months
        for (let m = 1; m <= 12; m++) {
            const monthStr = `${year}-${String(m).padStart(2, '0')}`;
            labels.push(`${m}月`);
            const data = Store.getMonthData(monthStr);
            incomeData.push(data.incomes.reduce((s, x) => s + Number(x.amount), 0));
            expenseData.push(data.expenses.reduce((s, x) => s + Number(x.amount), 0));
        }
    } else if (filterType === 'month') {
        if (month === 'all') {
            // Show all 12 months
            for (let m = 1; m <= 12; m++) {
                const monthStr = `${year}-${String(m).padStart(2, '0')}`;
                labels.push(`${m}月`);
                const data = Store.getMonthData(monthStr);
                incomeData.push(data.incomes.reduce((s, x) => s + Number(x.amount), 0));
                expenseData.push(data.expenses.reduce((s, x) => s + Number(x.amount), 0));
            }
        } else {
            // Show days in the month
            const daysInMonth = new Date(year, parseInt(month), 0).getDate();
            for (let d = 1; d <= daysInMonth; d++) {
                const dayStr = `${year}-${month}-${String(d).padStart(2, '0')}`;
                labels.push(`${d}日`);
                const dayIncomes = Store.incomes.filter(i => i.date === dayStr);
                const dayExpenses = Store.expenses.filter(e => e.date === dayStr);
                incomeData.push(dayIncomes.reduce((s, x) => s + Number(x.amount), 0));
                expenseData.push(dayExpenses.reduce((s, x) => s + Number(x.amount), 0));
            }
        }
    } else if (filterType === 'day') {
        // Show single day
        const day = document.getElementById('analysisDay').value;
        labels = [day];
        const dayIncomes = Store.incomes.filter(i => i.date === day);
        const dayExpenses = Store.expenses.filter(e => e.date === day);
        incomeData = [dayIncomes.reduce((s, x) => s + Number(x.amount), 0)];
        expenseData = [dayExpenses.reduce((s, x) => s + Number(x.amount), 0)];
    }

    charts.yearly = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: '收入', data: incomeData, backgroundColor: '#10b981', borderRadius: 4 },
                { label: '支出', data: expenseData, backgroundColor: '#ef4444', borderRadius: 4 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'top', labels: { usePointStyle: true } } },
            scales: {
                y: { ticks: { callback: v => `¥${formatNum(v)}` }, grid: { color: 'rgba(0,0,0,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function renderExpenseCategoryChart() {
    const ctx = document.getElementById('expenseCategoryChart');
    if (!ctx) return;
    if (charts.expenseCat) charts.expenseCat.destroy();

    const { expenses } = getFilteredAnalysisData();
    const byCategory = {};
    expenses.forEach(e => {
        byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
    });

    const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const labels = sorted.map(([k]) => EXPENSE_CATEGORIES[k]?.name || k);
    const data = sorted.map(([, v]) => v);
    const colors = sorted.map(([k]) => EXPENSE_CATEGORIES[k]?.color || '#9ca3af');

    charts.expenseCat = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels.length ? labels : ['暂无数据'],
            datasets: [{ data: data.length ? data : [1], backgroundColor: data.length ? colors : ['#e2e8f0'], borderWidth: 0 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '60%',
            plugins: { legend: { position: 'right', labels: { usePointStyle: true, padding: 10, font: { size: 11 } } } }
        }
    });
}

function renderIncomeSourceChart() {
    const ctx = document.getElementById('incomeSourceChart');
    if (!ctx) return;
    if (charts.incomeSrc) charts.incomeSrc.destroy();

    const { incomes } = getFilteredAnalysisData();
    const byCategory = {};
    incomes.forEach(i => {
        byCategory[i.category] = (byCategory[i.category] || 0) + Number(i.amount);
    });

    const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
    const labels = sorted.map(([k]) => INCOME_CATEGORIES[k]?.name || k);
    const data = sorted.map(([, v]) => v);
    const colors = sorted.map(([k]) => INCOME_CATEGORIES[k]?.color || '#9ca3af');

    charts.incomeSrc = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: labels.length ? labels : ['暂无数据'],
            datasets: [{ data: data.length ? data : [1], backgroundColor: data.length ? colors : ['#e2e8f0'], borderWidth: 0 }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'right', labels: { usePointStyle: true, padding: 10, font: { size: 11 } } } }
        }
    });
}

function renderSavingsRateChart() {
    const ctx = document.getElementById('savingsRateChart');
    if (!ctx) return;
    if (charts.savings) charts.savings.destroy();

    const months = [], rates = [];
    for (let i = 11; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        months.push(`${d.getMonth() + 1}月`);
        const data = Store.getMonthData(m);
        const inc = data.incomes.reduce((s, x) => s + Number(x.amount), 0);
        const exp = data.expenses.reduce((s, x) => s + Number(x.amount), 0);
        rates.push(inc > 0 ? ((inc - exp) / inc * 100) : 0);
    }

    charts.savings = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: '储蓄率 %',
                data: rates,
                borderColor: '#8b5cf6',
                backgroundColor: 'rgba(139,92,246,0.1)',
                fill: true, tension: 0.4, borderWidth: 2, pointRadius: 4, pointBackgroundColor: '#8b5cf6'
            }]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { ticks: { callback: v => `${v}%` }, grid: { color: 'rgba(0,0,0,0.05)' } },
                x: { grid: { display: false } }
            }
        }
    });
}

function renderLoanProgressChart() {
    const ctx = document.getElementById('loanProgressChart');
    if (!ctx) return;
    if (charts.loanProg) charts.loanProg.destroy();

    if (Store.loans.length === 0) {
        charts.loanProg = new Chart(ctx, {
            type: 'bar',
            data: { labels: ['暂无贷款'], datasets: [{ data: [0] }] },
            options: { responsive: true, maintainAspectRatio: false }
        });
        return;
    }

    const labels = Store.loans.map(l => l.name);
    const paid = Store.loans.map(l => calculateLoan(l).paidPrincipal);
    const remaining = Store.loans.map(l => calculateLoan(l).remainingPrincipal);

    charts.loanProg = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                { label: '已还本金', data: paid, backgroundColor: '#10b981', borderRadius: 4 },
                { label: '剩余本金', data: remaining, backgroundColor: '#f59e0b', borderRadius: 4 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { position: 'top', labels: { usePointStyle: true } } },
            scales: {
                x: { stacked: true, grid: { display: false } },
                y: { stacked: true, ticks: { callback: v => `¥${formatNum(v)}` }, grid: { color: 'rgba(0,0,0,0.05)' } }
            }
        }
    });
}

function renderHealthScore() {
    const container = document.getElementById('healthDetails');
    const scoreEl = document.getElementById('healthScoreNumber');

    const allIncomes = Store.incomes.reduce((s, i) => s + Number(i.amount), 0);
    const allExpenses = Store.expenses.reduce((s, i) => s + Number(i.amount), 0);
    const savingsRate = allIncomes > 0 ? (allIncomes - allExpenses) / allIncomes : 0;

    // Score factors
    const factors = [
        {
            name: '储蓄率',
            score: savingsRate >= 0.3 ? 100 : savingsRate >= 0.2 ? 80 : savingsRate >= 0.1 ? 60 : savingsRate > 0 ? 40 : 10,
            color: savingsRate >= 0.3 ? '#10b981' : savingsRate >= 0.2 ? '#3b82f6' : savingsRate >= 0.1 ? '#f59e0b' : '#ef4444',
            desc: `${(savingsRate * 100).toFixed(1)}%`
        },
        {
            name: '收支平衡',
            score: allIncomes > allExpenses ? 90 : allIncomes > 0 ? 30 : 0,
            color: allIncomes > allExpenses ? '#10b981' : '#ef4444',
            desc: allIncomes > allExpenses ? '盈余' : '赤字'
        },
        {
            name: '收入多元化',
            score: (() => {
                const sources = new Set(Store.incomes.map(i => i.category)).size;
                return sources >= 3 ? 100 : sources >= 2 ? 70 : sources >= 1 ? 40 : 0;
            })(),
            color: '#8b5cf6',
            desc: `${new Set(Store.incomes.map(i => i.category)).size}个来源`
        },
        {
            name: '支出控制',
            score: (() => {
                const ratio = allIncomes > 0 ? allExpenses / allIncomes : 1;
                return ratio <= 0.5 ? 100 : ratio <= 0.7 ? 80 : ratio <= 0.9 ? 60 : ratio <= 1 ? 40 : 20;
            })(),
            color: '#3b82f6',
            desc: allIncomes > 0 ? `支出占收入${(allExpenses / allIncomes * 100).toFixed(0)}%` : '无收入数据'
        }
    ];

    const totalScore = Math.round(factors.reduce((s, f) => s + f.score, 0) / factors.length);
    scoreEl.textContent = totalScore;

    container.innerHTML = factors.map(f => `
        <div class="score-item">
            <span class="score-item-label">${f.name} (${f.desc})</span>
            <div class="score-item-bar">
                <div class="score-item-fill" style="width:${f.score}%;background:${f.color}"></div>
            </div>
            <span class="score-item-value" style="color:${f.color}">${f.score}</span>
        </div>
    `).join('');
}

// ========== Utilities ==========
function formatNum(n) {
    return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function todayStr() {
    return new Date().toISOString().slice(0, 10);
}

function setCurrentDateInputs() {
    const d = todayStr();
    document.getElementById('currentMonth').textContent = `${new Date().getFullYear()}年${new Date().getMonth() + 1}月`;
}

function closeModal(id) {
    document.getElementById(id).classList.remove('show');
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: 'fa-check-circle', error: 'fa-times-circle', warning: 'fa-exclamation-circle' };
    toast.innerHTML = `<i class="fas ${icons[type]}"></i> ${message}`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function exportData() {
    if (!authToken) {
        showToast('请先登录再导出数据', 'warning');
        return;
    }
    const blob = new Blob([JSON.stringify(Store.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finance-backup-${todayStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('数据已导出', 'success');
}

async function importData(event) {
    if (!authToken) {
        showToast('请先登录再导入数据', 'warning');
        event.target.value = '';
        return;
    }
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);
            if (data.incomes && data.expenses) {
                for (const item of data.incomes) {
                    await Store.addIncome(item);
                }
                for (const item of data.expenses) {
                    await Store.addExpense(item);
                }
                await refreshAll();
                showToast('数据已导入', 'success');
            } else {
                showToast('文件格式不正确', 'error');
            }
        } catch {
            showToast('导入失败', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function clearAllData() {
    if (!authToken) {
        showToast('请先登录', 'warning');
        return;
    }
    showConfirm('确定清除所有数据？此操作不可恢复！', async () => {
        try {
            for (const loan of [...Store.loans]) {
                await Store.deleteLoan(loan.id);
            }
            for (const borrowing of [...Store.borrowings]) {
                await Store.deleteBorrowing(borrowing.id);
            }
            for (const income of [...Store.incomes]) {
                await Store.deleteIncome(income.id);
            }
            for (const expense of [...Store.expenses]) {
                await Store.deleteExpense(expense.id);
            }
            await refreshAll();
            showToast('数据已清除', 'success');
        } catch (err) {
            showToast(err.message, 'error');
        }
    }, true);
}

// ========== Sample Data ==========
function loadSampleData() {
    showConfirm('加载示例数据将覆盖当前数据，确定继续？', () => {
        _doLoadSampleData();
    });
}

function _doLoadSampleData() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;

    function dateStr(monthOffset, day) {
        const d = new Date(y, m - 1 + monthOffset, day);
        return d.toISOString().slice(0, 10);
    }

    const sampleData = {
        incomes: [
            { id: '1', amount: 18000, category: 'salary', date: dateStr(0, 5), note: '本月工资' },
            { id: '2', amount: 5000, category: 'bonus', date: dateStr(0, 10), note: '季度奖金' },
            { id: '3', amount: 2000, category: 'freelance', date: dateStr(0, 15), note: '兼职收入' },
            { id: '4', amount: 800, category: 'investment', date: dateStr(0, 20), note: '基金收益' },
            { id: '5', amount: 18000, category: 'salary', date: dateStr(-1, 5), note: '上月工资' },
            { id: '6', amount: 1500, category: 'freelance', date: dateStr(-1, 12), note: '兼职' },
            { id: '7', amount: 18000, category: 'salary', date: dateStr(-2, 5), note: '工资' },
            { id: '8', amount: 3000, category: 'bonus', date: dateStr(-2, 15), note: '加班费' },
            { id: '9', amount: 18000, category: 'salary', date: dateStr(-3, 5), note: '工资' },
            { id: '10', amount: 18000, category: 'salary', date: dateStr(-4, 5), note: '工资' },
            { id: '11', amount: 2000, category: 'investment', date: dateStr(-4, 20), note: '分红' },
            { id: '12', amount: 18000, category: 'salary', date: dateStr(-5, 5), note: '工资' },
        ],
        expenses: [
            { id: '101', amount: 5500, category: 'housing', date: dateStr(0, 1), note: '房租' },
            { id: '102', amount: 2800, category: 'food', date: dateStr(0, 5), note: '日常餐饮' },
            { id: '103', amount: 600, category: 'transport', date: dateStr(0, 8), note: '油费+地铁' },
            { id: '104', amount: 1200, category: 'shopping', date: dateStr(0, 12), note: '日用品' },
            { id: '105', amount: 450, category: 'utility', date: dateStr(0, 15), note: '水电燃气' },
            { id: '106', amount: 800, category: 'entertainment', date: dateStr(0, 18), note: '电影+聚餐' },
            { id: '107', amount: 350, category: 'medical', date: dateStr(0, 20), note: '体检' },
            { id: '108', amount: 2000, category: 'education', date: dateStr(0, 22), note: '课程' },
            { id: '109', amount: 5400, category: 'housing', date: dateStr(-1, 1), note: '房租' },
            { id: '110', amount: 3200, category: 'food', date: dateStr(-1, 8), note: '餐饮' },
            { id: '111', amount: 500, category: 'transport', date: dateStr(-1, 10), note: '交通' },
            { id: '112', amount: 3000, category: 'shopping', date: dateStr(-1, 15), note: '双十一购物' },
            { id: '113', amount: 5400, category: 'housing', date: dateStr(-2, 1), note: '房租' },
            { id: '114', amount: 2600, category: 'food', date: dateStr(-2, 5), note: '餐饮' },
            { id: '115', amount: 400, category: 'transport', date: dateStr(-2, 12), note: '交通' },
            { id: '116', amount: 800, category: 'insurance', date: dateStr(-2, 20), note: '保险' },
            { id: '117', amount: 5400, category: 'housing', date: dateStr(-3, 1), note: '房租' },
            { id: '118', amount: 2500, category: 'food', date: dateStr(-3, 8), note: '餐饮' },
            { id: '119', amount: 550, category: 'transport', date: dateStr(-3, 15), note: '交通' },
            { id: '120', amount: 5400, category: 'housing', date: dateStr(-4, 1), note: '房租' },
            { id: '121', amount: 2900, category: 'food', date: dateStr(-4, 8), note: '餐饮' },
            { id: '122', amount: 1500, category: 'shopping', date: dateStr(-4, 18), note: '衣物' },
            { id: '123', amount: 5400, category: 'housing', date: dateStr(-5, 1), note: '房租' },
            { id: '124', amount: 2700, category: 'food', date: dateStr(-5, 5), note: '餐饮' },
            { id: '125', amount: 600, category: 'entertainment', date: dateStr(-5, 20), note: '旅行' },
        ],
        loans: [
            {
                id: '201',
                name: '住房贷款',
                type: 'mortgage',
                amount: 1200000,
                rate: 3.85,
                term: 360,
                method: 'equal',
                startDate: dateStr(-24, 1),
                paidMonths: 24
            },
            {
                id: '202',
                name: '汽车贷款',
                type: 'car',
                amount: 150000,
                rate: 4.5,
                term: 36,
                method: 'principal',
                startDate: dateStr(-12, 1),
                paidMonths: 12
            }
        ],
        borrowings: [],
        budgets: {
            [`${y}-${String(m).padStart(2, '0')}`]: {
                total: 15000,
                categories: {
                    food: 3500,
                    transport: 800,
                    housing: 5500,
                    shopping: 2000,
                    entertainment: 1000,
                    education: 1500,
                    medical: 500,
                    utility: 600,
                    insurance: 800
                }
            }
        },
        currentMonth: `${y}-${String(m).padStart(2, '0')}`
    };

    Store._data = sampleData;
    Store.save();
    refreshAll();
    showToast('示例数据已加载', 'success');
}

// ========== Custom Confirm Dialog ==========
let confirmCallback = null;

function showConfirm(message, onConfirm, isDanger = false) {
    const modal = document.getElementById('confirmModal');
    const icon = document.getElementById('confirmIcon');
    const msg = document.getElementById('confirmMessage');
    const okBtn = document.getElementById('confirmOk');
    const cancelBtn = document.getElementById('confirmCancel');

    msg.textContent = message;
    confirmCallback = onConfirm;

    if (isDanger) {
        icon.innerHTML = '<i class="fas fa-exclamation-triangle"></i>';
        icon.className = 'confirm-icon danger';
        okBtn.textContent = '确定删除';
    } else {
        icon.innerHTML = '<i class="fas fa-question-circle"></i>';
        icon.className = 'confirm-icon';
        okBtn.textContent = '确定';
    }

    modal.classList.add('show');

    okBtn.onclick = () => {
        modal.classList.remove('show');
        if (confirmCallback) confirmCallback();
        confirmCallback = null;
    };

    cancelBtn.onclick = () => {
        modal.classList.remove('show');
        confirmCallback = null;
    };
}

// ========== Login / User System ==========
let isLoginMode = true;

async function initUserSystem() {
    authToken = localStorage.getItem('authToken');
    if (authToken) {
        try {
            const { user } = await api('/auth/me');
            currentUser = user;
            updateUserUI();
            await Store.load();
            refreshAll();
        } catch {
            authToken = null;
            currentUser = null;
            localStorage.removeItem('authToken');
            localStorage.removeItem('financeUser');
            // Fall through to guest mode
        }
    }
    // Guest mode - use local storage only
    if (!currentUser) {
        currentUser = { id: 'guest', username: 'guest', isGuest: true };
        updateUserUI();
        await Store.load();
        refreshAll();
    }
}

function toggleUserMenu() {
    const dropdown = document.getElementById('userDropdown');
    dropdown.classList.toggle('show');
}

function toggleMobileMenu() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('mobileOverlay');
    sidebar.classList.toggle('mobile-open');
    overlay.classList.toggle('show');
}

function closeMobileMenu() {
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('mobileOverlay');
    sidebar.classList.remove('mobile-open');
    overlay.classList.remove('show');
}

function handleUserAction() {
    document.getElementById('userDropdown').classList.remove('show');
    if (currentUser && currentUser.isGuest) {
        // Guest mode - just redirect to login
        window.location.href = '/login.html';
    } else if (currentUser) {
        // Logged in user - logout
        showConfirm('确定退出登录？', async () => {
            await api('/auth/logout', { method: 'POST' });
            authToken = null;
            currentUser = null;
            localStorage.removeItem('authToken');
            localStorage.removeItem('financeUser');
            Store._data = Store.defaults();
            updateUserUI();
            refreshAll();
            window.location.href = '/login.html';
            showToast('已退出登录', 'success');
        });
    } else {
        window.location.href = '/login.html';
    }
}

function updateUserUI() {
    const avatar = document.getElementById('userAvatarBtn');
    const name = document.getElementById('displayUsername');
    const actionBtn = document.getElementById('userActionBtn');

    if (currentUser && currentUser.isGuest) {
        // Guest mode
        avatar.classList.remove('logged-in');
        avatar.innerHTML = '<i class="fas fa-user"></i>';
        name.textContent = '游客';
        actionBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i><span>登录 / 注册</span>';
        actionBtn.classList.remove('danger');
    } else if (currentUser) {
        // Logged in user
        avatar.classList.add('logged-in');
        avatar.innerHTML = currentUser.username.charAt(0).toUpperCase();
        name.textContent = currentUser.username;
        actionBtn.innerHTML = '<i class="fas fa-sign-out-alt"></i><span>退出登录</span>';
        actionBtn.classList.add('danger');
    } else {
        avatar.classList.remove('logged-in');
        avatar.innerHTML = '<i class="fas fa-user"></i>';
        name.textContent = '未登录';
        actionBtn.innerHTML = '<i class="fas fa-sign-in-alt"></i><span>登录 / 注册</span>';
        actionBtn.classList.remove('danger');
    }
}

function toggleLoginMode(e) {
    e.preventDefault();
    isLoginMode = !isLoginMode;
    const emailGroup = document.getElementById('registerEmailGroup');
    const btn = document.getElementById('loginBtn');
    const switchText = document.getElementById('loginSwitchText');
    const switchLink = document.getElementById('loginSwitchLink');

    if (isLoginMode) {
        emailGroup.style.display = 'none';
        btn.textContent = '登 录';
        switchText.textContent = '还没有账号？';
        switchLink.textContent = '立即注册';
    } else {
        emailGroup.style.display = 'none';
        btn.textContent = '注 册';
        switchText.textContent = '已有账号？';
        switchLink.textContent = '立即登录';
    }
}

async function submitLogin(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!username || !password) {
        showToast('请填写完整信息', 'warning');
        return;
    }

    try {
        const endpoint = isLoginMode ? '/auth/login' : '/auth/register';
        const { token, user, message } = await api(endpoint, {
            method: 'POST',
            body: JSON.stringify({ username, password })
        });
        authToken = token;
        currentUser = user;
        localStorage.setItem('authToken', token);
        localStorage.setItem('financeUser', JSON.stringify(user));
        closeModal('loginModal');
        document.getElementById('loginForm').reset();
        updateUserUI();
        await Store.load();
        refreshAll();
        showToast(message || `欢迎，${username}！`, 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

// ========== Budget Page Redesign ==========
let budgetDonutChart = null;

function renderBudgetList() {
    const ringSection = document.getElementById('budgetRingSection');
    const cardsGrid = document.getElementById('budgetCardsGrid');
    const budget = Store.budgets[currentMonth];

    // Update month title
    const [y, m] = currentMonth.split('-');
    document.getElementById('budgetMonthTitle').textContent = `${y}年${Number(m)}月`;

    if (!budget) {
        ringSection.innerHTML = `
            <div class="budget-ring-empty">
                <i class="fas fa-bullseye"></i>
                <p>暂未设置预算</p>
                <button class="btn-primary" onclick="openBudgetModal()">开始设置</button>
            </div>`;
        cardsGrid.innerHTML = '';
        return;
    }

    const { incomes, expenses } = Store.getMonthData(currentMonth);
    const totalIncome = incomes.reduce((s, i) => s + Number(i.amount), 0);
    const totalExpense = expenses.reduce((s, i) => s + Number(i.amount), 0);
    const balance = totalIncome - totalExpense;
    const budgetTotal = budget.total || 0;
    const usedPct = budgetTotal > 0 ? Math.min((totalExpense / budgetTotal) * 100, 100) : 0;

    const spentByCategory = {};
    expenses.forEach(e => {
        spentByCategory[e.category] = (spentByCategory[e.category] || 0) + Number(e.amount);
    });

    // Ring section
    ringSection.innerHTML = `
        <div class="budget-ring-content">
            <div class="budget-donut-wrap">
                <canvas id="budgetDonutCanvas"></canvas>
                <div class="budget-donut-center">
                    <span class="budget-donut-pct">${usedPct.toFixed(0)}%</span>
                    <span class="budget-donut-label">预算已用</span>
                </div>
            </div>
            <div class="budget-summary-stats">
                <div class="budget-stat-card">
                    <div class="budget-stat-label"><i class="fas fa-coins"></i> 月度预算</div>
                    <div class="budget-stat-value">¥${formatNum(budgetTotal)}</div>
                </div>
                <div class="budget-stat-card">
                    <div class="budget-stat-label"><i class="fas fa-arrow-down" style="color:var(--success)"></i> 本月收入</div>
                    <div class="budget-stat-value income-color">¥${formatNum(totalIncome)}</div>
                </div>
                <div class="budget-stat-card">
                    <div class="budget-stat-label"><i class="fas fa-arrow-up" style="color:var(--danger)"></i> 本月支出</div>
                    <div class="budget-stat-value expense-color">¥${formatNum(totalExpense)}</div>
                </div>
                <div class="budget-stat-card">
                    <div class="budget-stat-label"><i class="fas fa-piggy-bank"></i> 本月结余</div>
                    <div class="budget-stat-value ${balance >= 0 ? 'balance-pos' : 'balance-neg'}">¥${formatNum(balance)}</div>
                </div>
            </div>
        </div>`;

    // Render donut
    setTimeout(() => renderBudgetDonut(usedPct), 50);

    // Category cards
    if (budget.categories) {
        cardsGrid.innerHTML = Object.entries(budget.categories).map(([key, budgetAmt]) => {
            const cat = EXPENSE_CATEGORIES[key];
            const spent = spentByCategory[key] || 0;
            const pct = budgetAmt > 0 ? (spent / budgetAmt * 100) : 0;
            const status = pct > 100 ? 'danger' : pct > 80 ? 'warning' : 'safe';

            return `
                <div class="budget-cat-card">
                    <div class="budget-cat-top">
                        <div class="budget-cat-icon" style="background:${cat.color}15;color:${cat.color}">
                            <i class="fas ${cat.icon}"></i>
                        </div>
                        <span class="budget-cat-name">${cat.name}</span>
                        <span class="budget-cat-pct ${status}">${pct.toFixed(0)}%</span>
                    </div>
                    <div class="budget-cat-amounts">
                        <span>已用 <span class="spent">¥${formatNum(spent)}</span></span>
                        <span>预算 ¥${formatNum(budgetAmt)}</span>
                    </div>
                    <div class="budget-cat-bar">
                        <div class="budget-cat-fill ${status}" style="width:${Math.min(pct, 100)}%"></div>
                    </div>
                </div>`;
        }).join('');
    } else {
        cardsGrid.innerHTML = '';
    }
}

function renderBudgetDonut(pct) {
    const canvas = document.getElementById('budgetDonutCanvas');
    if (!canvas) return;
    if (budgetDonutChart) budgetDonutChart.destroy();

    const used = Math.min(pct, 100);
    const remaining = 100 - used;
    const color = used > 100 ? '#ef4444' : used > 80 ? '#f59e0b' : '#10b981';

    budgetDonutChart = new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels: ['已用', '剩余'],
            datasets: [{
                data: [used, remaining],
                backgroundColor: [color, '#f1f5f9'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            cutout: '72%',
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            animation: { animateRotate: true, duration: 800 }
        }
    });
}

// ========== User menu click outside ==========
document.addEventListener('click', (e) => {
    const menu = document.getElementById('userMenu');
    const dropdown = document.getElementById('userDropdown');
    if (menu && !menu.contains(e.target)) {
        dropdown.classList.remove('show');
    }
});

// ========== Init user system ==========
initUserSystem();

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('show');
    });
});

let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(autoScaleCardValues, 150);
});
