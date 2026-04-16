const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/my-balance', (req, res) => {
  const year = req.query.year || new Date().getFullYear();
  const balances = db.prepare('SELECT * FROM leave_balances WHERE user_id = ? AND year = ?').all(req.user.id, year);
  res.json(balances);
});

router.get('/my-requests', (req, res) => {
  const requests = db.prepare(`
    SELECT lr.*, u.name as approver_name
    FROM leave_requests lr
    LEFT JOIN users u ON lr.approved_by = u.id
    WHERE lr.user_id = ?
    ORDER BY lr.created_at DESC
  `).all(req.user.id);
  res.json(requests);
});

router.post('/request', (req, res) => {
  const { leave_type, start_date, end_date, reason } = req.body;
  if (!leave_type || !start_date || !end_date) return res.status(400).json({ error: 'Leave type, start and end dates are required' });

  const start = new Date(start_date);
  const end = new Date(end_date);
  if (end < start) return res.status(400).json({ error: 'End date must be after start date' });

  let days = 0;
  const cur = new Date(start);
  while (cur <= end) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) days++;
    cur.setDate(cur.getDate() + 1);
  }

  const year = start.getFullYear();
  const balance = db.prepare('SELECT * FROM leave_balances WHERE user_id = ? AND leave_type = ? AND year = ?').get(req.user.id, leave_type, year);
  if (!balance) return res.status(400).json({ error: 'No leave balance found for this type' });

  const available = balance.total_days - balance.used_days;
  if (days > available) return res.status(400).json({ error: `Insufficient balance. Requested: ${days} days, Available: ${available} days` });

  const result = db.prepare(`
    INSERT INTO leave_requests (user_id, leave_type, start_date, end_date, days_requested, reason)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(req.user.id, leave_type, start_date, end_date, days, reason);

  res.status(201).json({ message: 'Leave request submitted', id: result.lastInsertRowid, days_requested: days });
});

router.get('/all-requests', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const status = req.query.status;
  let query = `
    SELECT lr.*, u.name as employee_name, u.employee_id, u.department,
           a.name as approver_name
    FROM leave_requests lr
    JOIN users u ON lr.user_id = u.id
    LEFT JOIN users a ON lr.approved_by = a.id
  `;
  const params = [];
  if (status) { query += ' WHERE lr.status = ?'; params.push(status); }
  query += ' ORDER BY lr.created_at DESC';
  res.json(db.prepare(query).all(...params));
});

router.put('/requests/:id/approve', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const request = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.status !== 'pending') return res.status(400).json({ error: 'Request already processed' });

  const year = new Date(request.start_date).getFullYear();
  db.prepare('UPDATE leave_requests SET status = ?, approved_by = ?, approved_at = datetime(?) WHERE id = ?')
    .run('approved', req.user.id, new Date().toISOString(), req.params.id);
  db.prepare('UPDATE leave_balances SET used_days = used_days + ? WHERE user_id = ? AND leave_type = ? AND year = ?')
    .run(request.days_requested, request.user_id, request.leave_type, year);

  res.json({ message: 'Leave approved' });
});

router.put('/requests/:id/reject', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const request = db.prepare('SELECT * FROM leave_requests WHERE id = ?').get(req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.status !== 'pending') return res.status(400).json({ error: 'Request already processed' });

  db.prepare('UPDATE leave_requests SET status = ?, approved_by = ?, approved_at = datetime(?) WHERE id = ?')
    .run('rejected', req.user.id, new Date().toISOString(), req.params.id);

  res.json({ message: 'Leave rejected' });
});

module.exports = router;
