const PayslipsModule = (() => {
  const fmt = n => 'R ' + Number(n || 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  async function renderMyPayslips() {
    const content = document.getElementById('page-content');
    try {
      const payslips = await App.request('GET', '/payslips/my-payslips');
      content.innerHTML = `
        <div class="card" style="padding:0">
          <div class="card-header" style="padding:1rem 1.25rem"><span class="card-title">My payslips</span></div>
          ${payslips.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Period</th><th>Basic salary</th><th>Gross pay</th><th>Deductions</th><th>Net pay</th><th></th></tr></thead>
            <tbody>${payslips.map(p => `<tr>
              <td>${App.months[p.period_month - 1]} ${p.period_year}</td>
              <td>${fmt(p.basic_salary)}</td>
              <td>${fmt(p.gross_pay)}</td>
              <td style="color:#A32D2D">${fmt(p.total_deductions)}</td>
              <td style="color:#085041;font-weight:500">${fmt(p.net_pay)}</td>
              <td><button class="btn btn-sm" onclick="PayslipsModule.viewPayslip(${p.id})">View</button></td>
            </tr>`).join('')}</tbody>
          </table></div>` : `<div class="empty-state"><p>No payslips issued yet.</p></div>`}
        </div>
      `;
    } catch (e) {
      content.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function renderPayroll() {
    const content = document.getElementById('page-content');
    try {
      const [payslips, employees] = await Promise.all([
        App.request('GET', '/payslips/all'),
        App.request('GET', '/employees'),
      ]);
      const activeEmployees = employees.filter(e => e.status === 'active');

      content.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem">
          <span style="font-size:15px;font-weight:500">Payroll management</span>
          <button class="btn btn-primary" onclick="PayslipsModule.showGenerateModal(${JSON.stringify(activeEmployees).replace(/"/g, '&quot;')})">+ Generate payslip</button>
        </div>

        <div class="stats-grid" style="margin-bottom:1.5rem">
          <div class="stat-card"><div class="stat-label">Total payslips</div><div class="stat-value">${payslips.length}</div></div>
          <div class="stat-card"><div class="stat-label">This month gross</div><div class="stat-value" style="font-size:18px">${fmt(payslips.filter(p => p.period_month === new Date().getMonth() + 1 && p.period_year === new Date().getFullYear()).reduce((s, p) => s + p.gross_pay, 0))}</div></div>
          <div class="stat-card"><div class="stat-label">This month net</div><div class="stat-value" style="font-size:18px;color:#085041">${fmt(payslips.filter(p => p.period_month === new Date().getMonth() + 1 && p.period_year === new Date().getFullYear()).reduce((s, p) => s + p.net_pay, 0))}</div></div>
        </div>

        <div class="card" style="padding:0">
          <div class="card-header" style="padding:1rem 1.25rem"><span class="card-title">All payslips</span></div>
          ${payslips.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Employee</th><th>Period</th><th>Basic</th><th>Gross</th><th>Deductions</th><th>Net pay</th><th>Actions</th></tr></thead>
            <tbody>${payslips.map(p => `<tr>
              <td><strong>${p.employee_name}</strong><br><span style="font-size:12px;color:#888">${p.employee_id}</span></td>
              <td>${App.months[p.period_month - 1]} ${p.period_year}</td>
              <td>${fmt(p.basic_salary)}</td>
              <td>${fmt(p.gross_pay)}</td>
              <td style="color:#A32D2D">${fmt(p.total_deductions)}</td>
              <td style="color:#085041;font-weight:500">${fmt(p.net_pay)}</td>
              <td>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sm" onclick="PayslipsModule.viewPayslipHR(${p.id})">View</button>
                  <button class="btn btn-sm btn-danger" onclick="PayslipsModule.deletePayslip(${p.id})">Delete</button>
                </div>
              </td>
            </tr>`).join('')}</tbody>
          </table></div>` : `<div class="empty-state"><p>No payslips generated yet.</p></div>`}
        </div>
      `;
    } catch (e) {
      content.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  function showGenerateModal(employees) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.id = 'pay-modal';
    const now = new Date();
    backdrop.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>Generate payslip</h3>
          <button class="modal-close" onclick="PayslipsModule.closeModal()">×</button>
        </div>
        <div class="modal-body">
          <div class="form-group"><label>Employee *</label>
            <select id="pm-emp">
              <option value="">Select employee...</option>
              ${employees.map(e => `<option value="${e.id}">${e.name} (${e.employee_id})</option>`).join('')}
            </select>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Month *</label>
              <select id="pm-month">
                ${App.months.map((m, i) => `<option value="${i + 1}" ${i + 1 === now.getMonth() + 1 ? 'selected' : ''}>${m}</option>`).join('')}
              </select>
            </div>
            <div class="form-group"><label>Year *</label><input id="pm-year" type="number" value="${now.getFullYear()}" /></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Overtime (R)</label><input id="pm-overtime" type="number" value="0" /></div>
            <div class="form-group"><label>Bonus (R)</label><input id="pm-bonus" type="number" value="0" /></div>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Allowances (R)</label><input id="pm-allow" type="number" value="0" /></div>
            <div class="form-group"><label>Other deductions (R)</label><input id="pm-ded" type="number" value="0" /></div>
          </div>
          <div class="form-group"><label>Notes</label><textarea id="pm-notes" placeholder="Optional notes..."></textarea></div>
          <p style="font-size:12px;color:#888;margin-top:-0.5rem">Tax (25%) and UIF (1%) are calculated automatically.</p>
          <div id="pm-alert"></div>
        </div>
        <div class="modal-footer">
          <button class="btn" onclick="PayslipsModule.closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="PayslipsModule.submitGenerate()">Generate</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
  }

  async function submitGenerate() {
    const alertEl = document.getElementById('pm-alert');
    try {
      const data = await App.request('POST', '/payslips/generate', {
        user_id: document.getElementById('pm-emp').value,
        period_month: document.getElementById('pm-month').value,
        period_year: document.getElementById('pm-year').value,
        overtime: document.getElementById('pm-overtime').value,
        bonus: document.getElementById('pm-bonus').value,
        allowances: document.getElementById('pm-allow').value,
        other_deductions: document.getElementById('pm-ded').value,
        notes: document.getElementById('pm-notes').value,
      });
      closeModal();
      renderPayroll();
    } catch (e) {
      alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function viewPayslip(id) {
    const p = await App.request('GET', `/payslips/my-payslips/${id}`);
    showPayslipDetail(p);
  }

  async function viewPayslipHR(id) {
    const allPayslips = await App.request('GET', '/payslips/all');
    const p = allPayslips.find(x => x.id === id);
    if (p) showPayslipDetail(p);
  }

  function showPayslipDetail(p) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.id = 'slip-modal';
    const period = `${App.months[p.period_month - 1]} ${p.period_year}`;
    backdrop.innerHTML = `
      <div class="modal" style="max-width:480px">
        <div class="modal-header">
          <h3>Payslip — ${period}</h3>
          <button class="modal-close" onclick="PayslipsModule.closeSlipModal()">×</button>
        </div>
        <div class="modal-body">
          <div style="background:#F8F9FA;border-radius:8px;padding:1rem;margin-bottom:1rem;font-size:13px">
            <strong>${p.name || p.employee_name}</strong><br>
            <span style="color:#888">${p.job_title || ''} ${p.department ? '· ' + p.department : ''}</span><br>
            <span style="color:#888">ID: ${p.employee_id}</span>
          </div>

          <div class="payslip-section">
            <div style="font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:0.3px;color:#888;margin-bottom:8px">Earnings</div>
            <div class="payslip-row"><span class="label">Basic salary</span><span class="amount">${fmt(p.basic_salary)}</span></div>
            ${Number(p.overtime) > 0 ? `<div class="payslip-row"><span class="label">Overtime</span><span class="amount">${fmt(p.overtime)}</span></div>` : ''}
            ${Number(p.bonus) > 0 ? `<div class="payslip-row"><span class="label">Bonus</span><span class="amount">${fmt(p.bonus)}</span></div>` : ''}
            ${Number(p.allowances) > 0 ? `<div class="payslip-row"><span class="label">Allowances</span><span class="amount">${fmt(p.allowances)}</span></div>` : ''}
            <div class="payslip-row"><span class="label" style="font-weight:500">Gross pay</span><span class="amount" style="font-weight:500">${fmt(p.gross_pay)}</span></div>
          </div>

          <div class="payslip-section">
            <div style="font-size:12px;font-weight:500;text-transform:uppercase;letter-spacing:0.3px;color:#888;margin-bottom:8px">Deductions</div>
            <div class="payslip-row"><span class="label">Income tax (25%)</span><span class="deduction">- ${fmt(p.tax)}</span></div>
            <div class="payslip-row"><span class="label">UIF (1%)</span><span class="deduction">- ${fmt(p.uif)}</span></div>
            ${Number(p.other_deductions) > 0 ? `<div class="payslip-row"><span class="label">Other deductions</span><span class="deduction">- ${fmt(p.other_deductions)}</span></div>` : ''}
            <div class="payslip-row"><span class="label" style="font-weight:500">Total deductions</span><span class="deduction" style="font-weight:500">- ${fmt(p.total_deductions)}</span></div>
          </div>

          <div class="payslip-row total">
            <span>Net pay</span>
            <span class="net">${fmt(p.net_pay)}</span>
          </div>
          ${p.notes ? `<p style="font-size:13px;color:#888;margin-top:1rem">Notes: ${p.notes}</p>` : ''}
        </div>
        <div class="modal-footer">
          <button class="btn" onclick="PayslipsModule.closeSlipModal()">Close</button>
          <button class="btn btn-primary" onclick="window.print()">Print</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
  }

  async function deletePayslip(id) {
    if (!confirm('Delete this payslip? This cannot be undone.')) return;
    await App.request('DELETE', `/payslips/${id}`);
    renderPayroll();
  }

  function closeModal() { document.getElementById('pay-modal')?.remove(); }
  function closeSlipModal() { document.getElementById('slip-modal')?.remove(); }

  return { renderMyPayslips, renderPayroll, showGenerateModal, submitGenerate, viewPayslip, viewPayslipHR, deletePayslip, closeModal, closeSlipModal };
})();
