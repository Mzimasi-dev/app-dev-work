const LeaveModule = (() => {

  async function renderMyLeave() {
    const content = document.getElementById('page-content');
    try {
      const [balances, requests] = await Promise.all([
        App.request('GET', '/leave/my-balance'),
        App.request('GET', '/leave/my-requests'),
      ]);

      content.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem">
          <span style="font-size:15px;font-weight:500">Leave overview</span>
          <button class="btn btn-primary" onclick="LeaveModule.showRequestModal()">+ Request leave</button>
        </div>

        <div class="card">
          <div class="card-title" style="margin-bottom:1rem">Available leave</div>
          ${balances.length ? balances.map(b => {
            const avail = b.total_days - b.used_days;
            const pct = b.total_days ? Math.round(b.used_days / b.total_days * 100) : 0;
            const cls = pct > 80 ? 'low' : pct > 50 ? 'mid' : '';
            return `<div class="leave-bar-wrap">
              <div class="leave-bar-label">
                <span>${b.leave_type} Leave</span>
                <span style="color:${pct > 80 ? '#A32D2D' : '#888'}">${avail} days remaining of ${b.total_days}</span>
              </div>
              <div class="leave-bar-track"><div class="leave-bar-fill ${cls}" style="width:${pct}%"></div></div>
            </div>`;
          }).join('') : '<p style="color:#888">No leave balances set up. Contact HR.</p>'}
        </div>

        <div class="card" style="padding:0">
          <div class="card-header" style="padding:1rem 1.25rem">
            <span class="card-title">My leave requests</span>
          </div>
          ${requests.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th></tr></thead>
            <tbody>${requests.map(r => `<tr>
              <td>${r.leave_type}</td>
              <td>${r.start_date}</td>
              <td>${r.end_date}</td>
              <td>${r.days_requested}</td>
              <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${r.reason || '—'}</td>
              <td>${App.statusBadge(r.status)}</td>
            </tr>`).join('')}</tbody>
          </table></div>` : `<div class="empty-state"><p>No leave requests yet.</p></div>`}
        </div>
      `;
    } catch (e) {
      content.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function renderAllRequests() {
    const content = document.getElementById('page-content');
    try {
      const requests = await App.request('GET', '/leave/all-requests');
      const pending = requests.filter(r => r.status === 'pending');
      const processed = requests.filter(r => r.status !== 'pending');

      content.innerHTML = `
        ${pending.length ? `<div class="card" style="padding:0">
          <div class="card-header" style="padding:1rem 1.25rem">
            <span class="card-title">Pending approval <span class="badge badge-amber" style="margin-left:8px">${pending.length}</span></span>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Actions</th></tr></thead>
            <tbody>${pending.map(r => `<tr>
              <td><strong>${r.employee_name}</strong><br><span style="font-size:12px;color:#888">${r.department || ''}</span></td>
              <td>${r.leave_type}</td>
              <td>${r.start_date}</td>
              <td>${r.end_date}</td>
              <td>${r.days_requested}</td>
              <td style="max-width:160px;overflow:hidden;text-overflow:ellipsis">${r.reason || '—'}</td>
              <td>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sm btn-success" onclick="LeaveModule.approveRequest(${r.id})">Approve</button>
                  <button class="btn btn-sm btn-danger" onclick="LeaveModule.rejectRequest(${r.id})">Reject</button>
                </div>
              </td>
            </tr>`).join('')}</tbody>
          </table></div>
        </div>` : `<div class="card"><p style="color:#888">No pending requests.</p></div>`}

        <div class="card" style="padding:0">
          <div class="card-header" style="padding:1rem 1.25rem"><span class="card-title">All requests</span></div>
          ${requests.length ? `<div class="table-wrap"><table>
            <thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Status</th><th>Approved by</th></tr></thead>
            <tbody>${requests.map(r => `<tr>
              <td>${r.employee_name}</td>
              <td>${r.leave_type}</td>
              <td>${r.start_date}</td>
              <td>${r.end_date}</td>
              <td>${r.days_requested}</td>
              <td>${App.statusBadge(r.status)}</td>
              <td>${r.approver_name || '—'}</td>
            </tr>`).join('')}</tbody>
          </table></div>` : `<div class="empty-state"><p>No requests yet.</p></div>`}
        </div>
      `;
    } catch (e) {
      content.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  function showRequestModal() {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.id = 'leave-modal';
    backdrop.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>Request leave</h3>
          <button class="modal-close" onclick="LeaveModule.closeModal()">×</button>
        </div>
        <div class="modal-body">
          <div class="form-group"><label>Leave type</label>
            <select id="lm-type"><option>Annual</option><option>Sick</option><option>Family Responsibility</option></select>
          </div>
          <div class="form-row">
            <div class="form-group"><label>Start date</label><input id="lm-start" type="date" /></div>
            <div class="form-group"><label>End date</label><input id="lm-end" type="date" /></div>
          </div>
          <div class="form-group"><label>Reason (optional)</label><textarea id="lm-reason" placeholder="Brief description..."></textarea></div>
          <div id="lm-alert"></div>
        </div>
        <div class="modal-footer">
          <button class="btn" onclick="LeaveModule.closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="LeaveModule.submitRequest()">Submit request</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdrop);
    document.getElementById('lm-start').valueAsDate = new Date();
    document.getElementById('lm-end').valueAsDate = new Date();
  }

  async function submitRequest() {
    const alertEl = document.getElementById('lm-alert');
    try {
      const data = await App.request('POST', '/leave/request', {
        leave_type: document.getElementById('lm-type').value,
        start_date: document.getElementById('lm-start').value,
        end_date: document.getElementById('lm-end').value,
        reason: document.getElementById('lm-reason').value,
      });
      closeModal();
      renderMyLeave();
    } catch (e) {
      alertEl.innerHTML = `<div class="alert alert-error">${e.message}</div>`;
    }
  }

  async function approveRequest(id) {
    await App.request('PUT', `/leave/requests/${id}/approve`);
    renderAllRequests();
  }

  async function rejectRequest(id) {
    if (!confirm('Reject this leave request?')) return;
    await App.request('PUT', `/leave/requests/${id}/reject`);
    renderAllRequests();
  }

  function closeModal() {
    document.getElementById('leave-modal')?.remove();
  }

  return { renderMyLeave, renderAllRequests, showRequestModal, submitRequest, approveRequest, rejectRequest, closeModal };
})();
