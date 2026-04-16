const API = 'http://localhost:3001/api';

const App = (() => {
  let token = localStorage.getItem('ps_token');
  let user = JSON.parse(localStorage.getItem('ps_user') || 'null');
  let currentPage = '';

  async function request(method, path, body) {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
    };
    if (body) opts.body = JSON.stringify(body);
    const res = await fetch(`${API}${path}`, opts);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  }

  async function login() {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    try {
      const data = await request('POST', '/auth/login', { email, password });
      token = data.token;
      user = data.user;
      localStorage.setItem('ps_token', token);
      localStorage.setItem('ps_user', JSON.stringify(user));
      showApp();
    } catch (e) {
      errEl.textContent = e.message;
      errEl.classList.remove('hidden');
    }
  }

  function logout() {
    token = null; user = null;
    localStorage.removeItem('ps_token');
    localStorage.removeItem('ps_user');
    document.getElementById('app').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('login-email').value = '';
    document.getElementById('login-password').value = '';
  }

  function showApp() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    buildSidebar();
    updateUserDisplay();
    navigate('dashboard');
  }

  function buildSidebar() {
    const isHR = user.role === 'hr';
    const nav = document.getElementById('sidebar-nav');
    const items = [
      { id: 'dashboard', label: 'Dashboard', icon: '⊞' },
      { id: 'my-leave', label: 'My Leave', icon: '📅' },
      { id: 'my-payslips', label: 'My Payslips', icon: '💰' },
    ];
    if (isHR) {
      items.push(
        { section: 'HR Management' },
        { id: 'employees', label: 'Employees', icon: '👥' },
        { id: 'leave-requests', label: 'Leave Requests', icon: '📋' },
        { id: 'payroll', label: 'Payroll', icon: '💳' },
      );
    }
    nav.innerHTML = items.map(i => i.section
      ? `<div class="nav-section">${i.section}</div>`
      : `<div class="nav-item" id="nav-${i.id}" onclick="App.navigate('${i.id}')"><span style="font-size:16px">${i.icon}</span> ${i.label}</div>`
    ).join('');
  }

  function updateUserDisplay() {
    document.getElementById('sidebar-user').innerHTML = `<strong>${user.name}</strong><span>${user.role === 'hr' ? 'HR Manager' : user.job_title || 'Employee'}</span>`;
    document.getElementById('top-user-badge').className = `badge ${user.role === 'hr' ? 'badge-blue' : 'badge-gray'}`;
    document.getElementById('top-user-badge').textContent = user.role === 'hr' ? 'HR' : 'Employee';
  }

  function navigate(page) {
    currentPage = page;
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const nav = document.getElementById(`nav-${page}`);
    if (nav) nav.classList.add('active');

    const titles = { dashboard: 'Dashboard', 'my-leave': 'My Leave', 'my-payslips': 'My Payslips', employees: 'Employees', 'leave-requests': 'Leave Requests', payroll: 'Payroll' };
    document.getElementById('page-title').textContent = titles[page] || page;

    const content = document.getElementById('page-content');
    content.innerHTML = '<div style="color:#888;padding:2rem">Loading...</div>';

    if (page === 'dashboard') renderDashboard();
    else if (page === 'my-leave') LeaveModule.renderMyLeave();
    else if (page === 'my-payslips') PayslipsModule.renderMyPayslips();
    else if (page === 'employees') EmployeesModule.render();
    else if (page === 'leave-requests') LeaveModule.renderAllRequests();
    else if (page === 'payroll') PayslipsModule.renderPayroll();
  }

  async function renderDashboard() {
    const content = document.getElementById('page-content');
    const isHR = user.role === 'hr';
    try {
      const [balances, requests, payslips] = await Promise.all([
        request('GET', '/leave/my-balance'),
        request('GET', '/leave/my-requests'),
        request('GET', '/payslips/my-payslips'),
      ]);
      const pendingReqs = requests.filter(r => r.status === 'pending').length;
      const totalLeave = balances.reduce((s, b) => s + (b.total_days - b.used_days), 0);
      const latestPayslip = payslips[0];

      let hrStats = '';
      if (isHR) {
        const [allEmps, allReqs] = await Promise.all([
          request('GET', '/employees'),
          request('GET', '/leave/all-requests?status=pending'),
        ]);
        const activeEmps = allEmps.filter(e => e.status === 'active').length;
        hrStats = `
          <div class="stat-card"><div class="stat-label">Active employees</div><div class="stat-value">${activeEmps}</div></div>
          <div class="stat-card"><div class="stat-label">Pending leave approvals</div><div class="stat-value" style="color:#854F0B">${allReqs.length}</div></div>
        `;
      }

      content.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card"><div class="stat-label">Available leave days</div><div class="stat-value">${totalLeave}</div><div class="stat-sub">across all leave types</div></div>
          <div class="stat-card"><div class="stat-label">My pending requests</div><div class="stat-value" style="color:#854F0B">${pendingReqs}</div></div>
          <div class="stat-card"><div class="stat-label">Latest net pay</div><div class="stat-value">${latestPayslip ? 'R ' + Number(latestPayslip.net_pay).toLocaleString() : '—'}</div><div class="stat-sub">${latestPayslip ? months[latestPayslip.period_month - 1] + ' ' + latestPayslip.period_year : 'No payslips yet'}</div></div>
          ${hrStats}
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">Leave balances</span><button class="btn btn-sm" onclick="App.navigate('my-leave')">View all</button></div>
          ${balances.length ? balances.map(b => {
            const used = b.used_days, total = b.total_days, pct = total ? Math.round(used / total * 100) : 0;
            const cls = pct > 80 ? 'low' : pct > 50 ? 'mid' : '';
            return `<div class="leave-bar-wrap">
              <div class="leave-bar-label"><span>${b.leave_type} Leave</span><span>${total - used} / ${total} days remaining</span></div>
              <div class="leave-bar-track"><div class="leave-bar-fill ${cls}" style="width:${pct}%"></div></div>
            </div>`;
          }).join('') : '<p style="color:#888;font-size:14px">No leave balances found.</p>'}
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title">Recent leave requests</span></div>
          ${requests.slice(0, 5).length ? `<div class="table-wrap"><table>
            <thead><tr><th>Type</th><th>Dates</th><th>Days</th><th>Status</th></tr></thead>
            <tbody>${requests.slice(0, 5).map(r => `<tr>
              <td>${r.leave_type}</td>
              <td>${r.start_date} → ${r.end_date}</td>
              <td>${r.days_requested}</td>
              <td>${statusBadge(r.status)}</td>
            </tr>`).join('')}</tbody>
          </table></div>` : '<p style="color:#888;font-size:14px">No leave requests yet.</p>'}
        </div>
      `;
    } catch (e) {
      content.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  function statusBadge(status) {
    const map = { pending: 'badge-amber', approved: 'badge-green', rejected: 'badge-red' };
    return `<span class="badge ${map[status] || 'badge-gray'}">${status}</span>`;
  }

  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  function getUser() { return user; }
  function getToken() { return token; }

  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('login-password').addEventListener('keydown', e => { if (e.key === 'Enter') login(); });
    if (token && user) showApp();
  });

  return { login, logout, navigate, request, statusBadge, months, getUser };
})();
