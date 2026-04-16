const EmployeesModule = (() => {

  async function render() {
    const content = document.getElementById('page-content');
    try {
      const employees = await App.request('GET', '/employees');
      content.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem">
          <div>
            <input type="text" id="emp-search" placeholder="Search employees..." style="width:260px" oninput="EmployeesModule.filterTable()" />
          </div>
          <button class="btn btn-primary" onclick="EmployeesModule.showAddModal()">+ Add employee</button>
        </div>
        <div class="card" style="padding:0">
          <div class="table-wrap">
            <table id="emp-table">
              <thead><tr><th>Name</th><th>Employee ID</th><th>Department</th><th>Job Title</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody id="emp-tbody">
                ${employees.map(e => rowHtml(e)).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } catch (err) {
      content.innerHTML = `<div class="alert alert-error">${err.message}</div>`;
    }
  }

  function rowHtml(e) {
    return `<tr id="emp-row-${e.id}">
      <td><strong>${e.name}</strong><br><span style="font-size:12px;color:#888">${e.email}</span></td>
      <td>${e.employee_id}</td>
      <td>${e.department || '—'}</td>
      <td>${e.job_title || '—'}</td>
      <td>R ${Number(e.salary || 0).toLocaleString()}</td>
      <td><span class="badge ${e.status === 'active' ? 'badge-green' : 'badge-red'}">${e.status}</span></td>
      <td>
        <div style="display:flex;gap:6px">
          <button class="btn btn-sm" onclick="EmployeesModule.showEditModal(${e.id})">Edit</button>
          <button class="btn btn-sm" onclick="EmployeesModule.showLeaveModal(${e.id}, '${e.name}')">Leave</button>
          ${e.status === 'active'
            ? `<button class="btn btn-sm btn-danger" onclick="EmployeesModule.deactivate(${e.id}, '${e.name}')">Deactivate</button>`
            : `<button class="btn btn-sm btn-success" onclick="EmployeesModule.reactivate(${e.id})">Reactivate</button>
               <button class="btn btn-sm btn-danger" onclick="EmployeesModule.deletePermanent(${e.id}, '${e.name}')">Delete</button>`
          }
        </div>
      </td>
    </tr>`;
  }

  function filterTable() {
    const q = document.getElementById('emp-search').value.toLowerCase();
    document.querySelectorAll('#emp-tbody tr').forEach(row => {
      row.style.display = row.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
  }

  function showAddModal() {
    const modal = buildModal('Add new employee', `
      <div class="form-row">
        <div class="form-group"><label>Full name *</label><input id="m-name" placeholder="Jane Smith" /></div>
        <div class="form-group"><label>Employee ID *</label><input id="m-empid" placeholder="DEV002" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Email *</label><input id="m-email" type="email" placeholder="jane@company.com" /></div>
        <div class="form-group"><label>Role</label>
          <select id="m-role"><option value="employee">Employee</option><option value="hr">HR</option></select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Department</label><input id="m-dept" placeholder="Development" /></div>
        <div class="form-group"><label>Job title</label><input id="m-title" placeholder="Developer" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Monthly salary (R)</label><input id="m-salary" type="number" placeholder="30000" /></div>
        <div class="form-group"><label>Start date</label><input id="m-startdate" type="date" /></div>
      </div>
      <div id="m-alert"></div>
    `, [
      { label: 'Cancel', cls: '', action: closeModal },
      { label: 'Add employee', cls: 'btn-primary', action: submitAdd }
    ]);
    document.body.appendChild(modal);
  }

  async function submitAdd() {
    const alertEl = document.getElementById('m-alert');
    try {
      const data = await App.request('POST', '/employees', {
        name: document.getElementById('m-name').value,
        employee_id: document.getElementById('m-empid').value,
        email: document.getElementById('m-email').value,
        role: document.getElementById('m-role').value,
        department: document.getElementById('m-dept').value,
        job_title: document.getElementById('m-title').value,
        salary: document.getElementById('m-salary').value,
        start_date: document.getElementById('m-startdate').value,
      });
      closeModal();
      render();
      showToast(`Employee added. Temp password: ${data.temp_password}`);
    } catch (e) {
      alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function showEditModal(id) {
    const emp = await App.request('GET', `/employees/${id}`);
    const modal = buildModal('Edit employee', `
      <div class="form-row">
        <div class="form-group"><label>Full name</label><input id="m-name" value="${emp.name}" /></div>
        <div class="form-group"><label>Email</label><input id="m-email" value="${emp.email}" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Department</label><input id="m-dept" value="${emp.department || ''}" /></div>
        <div class="form-group"><label>Job title</label><input id="m-title" value="${emp.job_title || ''}" /></div>
      </div>
      <div class="form-row">
        <div class="form-group"><label>Monthly salary (R)</label><input id="m-salary" type="number" value="${emp.salary || 0}" /></div>
        <div class="form-group"><label>Start date</label><input id="m-startdate" type="date" value="${emp.start_date || ''}" /></div>
      </div>
      <div id="m-alert"></div>
    `, [
      { label: 'Cancel', cls: '', action: closeModal },
      { label: 'Save changes', cls: 'btn-primary', action: () => submitEdit(id) }
    ]);
    document.body.appendChild(modal);
  }

  async function submitEdit(id) {
    try {
      await App.request('PUT', `/employees/${id}`, {
        name: document.getElementById('m-name').value,
        email: document.getElementById('m-email').value,
        department: document.getElementById('m-dept').value,
        job_title: document.getElementById('m-title').value,
        salary: document.getElementById('m-salary').value,
        start_date: document.getElementById('m-startdate').value,
      });
      closeModal();
      render();
    } catch (e) {
      document.getElementById('m-alert').innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function showLeaveModal(id, name) {
    const emp = await App.request('GET', `/employees/${id}`);
    const year = new Date().getFullYear();
    const balances = emp.leave_balances || [];
    const modal = buildModal(`Leave balance — ${name}`, `
      <p style="font-size:13px;color:#888;margin-bottom:1rem">Year: ${year}</p>
      ${balances.map(b => `
        <div class="leave-bar-wrap">
          <div class="leave-bar-label"><span>${b.leave_type}</span><span>${b.used_days} used / ${b.total_days} total</span></div>
          <div class="leave-bar-track"><div class="leave-bar-fill" style="width:${b.total_days ? Math.round(b.used_days/b.total_days*100) : 0}%"></div></div>
        </div>
      `).join('')}
      <hr class="divider" />
      <p style="font-size:13px;font-weight:500;margin-bottom:0.75rem">Adjust leave balance</p>
      <div class="form-row">
        <div class="form-group"><label>Leave type</label>
          <select id="m-ltype"><option>Annual</option><option>Sick</option><option>Family Responsibility</option></select>
        </div>
        <div class="form-group"><label>Total days</label><input id="m-ldays" type="number" value="15" /></div>
      </div>
      <div id="m-alert"></div>
    `, [
      { label: 'Close', cls: '', action: closeModal },
      { label: 'Update balance', cls: 'btn-primary', action: () => updateLeaveBalance(id) }
    ]);
    document.body.appendChild(modal);
  }

  async function updateLeaveBalance(id) {
    try {
      await App.request('PUT', `/employees/${id}/leave-balance`, {
        leave_type: document.getElementById('m-ltype').value,
        total_days: document.getElementById('m-ldays').value,
      });
      closeModal();
      showToast('Leave balance updated');
    } catch (e) {
      document.getElementById('m-alert').innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function deactivate(id, name) {
    if (!confirm(`Deactivate ${name}? They will lose system access.`)) return;
    await App.request('DELETE', `/employees/${id}`);
    render();
  }

  async function reactivate(id) {
    await App.request('PUT', `/employees/${id}`, { status: 'active' });
    render();
  }

  async function deletePermanent(id, name) {
    if (!confirm(`PERMANENTLY delete ${name}? This cannot be undone.`)) return;
    await App.request('DELETE', `/employees/${id}/permanent`);
    render();
  }

  function buildModal(title, bodyHtml, buttons) {
    const div = document.createElement('div');
    div.className = 'modal-backdrop';
    div.id = 'modal-backdrop';
    div.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>${title}</h3>
          <button class="modal-close" onclick="EmployeesModule.closeModal()">×</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        <div class="modal-footer">
          ${buttons.map(b => `<button class="btn ${b.cls}" onclick="(${b.action})()">${b.label}</button>`).join('')}
        </div>
      </div>
    `;
    return div;
  }

  function closeModal() {
    document.getElementById('modal-backdrop')?.remove();
  }

  function showToast(msg) {
    const t = document.createElement('div');
    t.className = 'alert alert-success';
    t.style.cssText = 'position:fixed;bottom:1.5rem;right:1.5rem;z-index:9999;min-width:280px';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  return { render, filterTable, showAddModal, showEditModal, showLeaveModal, deactivate, reactivate, deletePermanent, closeModal };
})();
