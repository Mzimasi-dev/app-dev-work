const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/my-payslips', (req, res) => {
  const payslips = db.prepare('SELECT * FROM payslips WHERE user_id = ? ORDER BY period_year DESC, period_month DESC').all(req.user.id);
  res.json(payslips);
});

router.get('/my-payslips/:id', (req, res) => {
  const payslip = db.prepare('SELECT p.*, u.name, u.employee_id, u.job_title, u.department FROM payslips p JOIN users u ON p.user_id = u.id WHERE p.id = ? AND p.user_id = ?').get(req.params.id, req.user.id);
  if (!payslip) return res.status(404).json({ error: 'Payslip not found' });
  res.json(payslip);
});

router.get('/all', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const { year, month, user_id } = req.query;
  let query = `SELECT p.*, u.name as employee_name, u.employee_id, u.department FROM payslips p JOIN users u ON p.user_id = u.id WHERE 1=1`;
  const params = [];
  if (year) { query += ' AND p.period_year = ?'; params.push(year); }
  if (month) { query += ' AND p.period_month = ?'; params.push(month); }
  if (user_id) { query += ' AND p.user_id = ?'; params.push(user_id); }
  query += ' ORDER BY p.period_year DESC, p.period_month DESC, u.name ASC';
  res.json(db.prepare(query).all(...params));
});

router.post('/generate', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const { user_id, period_month, period_year, overtime = 0, bonus = 0, allowances = 0, other_deductions = 0, notes } = req.body;
  if (!user_id || !period_month || !period_year) return res.status(400).json({ error: 'Employee, month and year are required' });

  const emp = db.prepare('SELECT * FROM users WHERE id = ? AND status = ?').get(user_id, 'active');
  if (!emp) return res.status(404).json({ error: 'Active employee not found' });

  const existing = db.prepare('SELECT id FROM payslips WHERE user_id = ? AND period_month = ? AND period_year = ?').get(user_id, period_month, period_year);
  if (existing) return res.status(409).json({ error: 'Payslip already exists for this period' });

  const basic_salary = emp.salary;
  const gross_pay = basic_salary + Number(overtime) + Number(bonus) + Number(allowances);

  const tax = gross_pay > 0 ? +(gross_pay * 0.25).toFixed(2) : 0;
  const uif = +(gross_pay * 0.01).toFixed(2);
  const total_deductions = +(tax + uif + Number(other_deductions)).toFixed(2);
  const net_pay = +(gross_pay - total_deductions).toFixed(2);

  const result = db.prepare(`
    INSERT INTO payslips (user_id, period_month, period_year, basic_salary, overtime, bonus, allowances, gross_pay, tax, uif, other_deductions, total_deductions, net_pay, notes, generated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(user_id, period_month, period_year, basic_salary, overtime, bonus, allowances, gross_pay, tax, uif, other_deductions, total_deductions, net_pay, notes, req.user.id);

  res.status(201).json({ message: 'Payslip generated', id: result.lastInsertRowid, net_pay });
});

router.put('/:id', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const { overtime, bonus, allowances, other_deductions, notes } = req.body;
  const payslip = db.prepare('SELECT p.*, u.salary FROM payslips p JOIN users u ON p.user_id = u.id WHERE p.id = ?').get(req.params.id);
  if (!payslip) return res.status(404).json({ error: 'Payslip not found' });

  const basic = payslip.salary;
  const gross = basic + Number(overtime ?? payslip.overtime) + Number(bonus ?? payslip.bonus) + Number(allowances ?? payslip.allowances);
  const tax = +(gross * 0.25).toFixed(2);
  const uif = +(gross * 0.01).toFixed(2);
  const deductions = +(tax + uif + Number(other_deductions ?? payslip.other_deductions)).toFixed(2);
  const net = +(gross - deductions).toFixed(2);

  db.prepare(`
    UPDATE payslips SET overtime=?, bonus=?, allowances=?, other_deductions=?,
    gross_pay=?, tax=?, uif=?, total_deductions=?, net_pay=?, notes=? WHERE id=?
  `).run(overtime ?? payslip.overtime, bonus ?? payslip.bonus, allowances ?? payslip.allowances, other_deductions ?? payslip.other_deductions, gross, tax, uif, deductions, net, notes ?? payslip.notes, req.params.id);

  res.json({ message: 'Payslip updated', net_pay: net });
});

router.delete('/:id', (req, res) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'HR access required' });
  const p = db.prepare('SELECT id FROM payslips WHERE id = ?').get(req.params.id);
  if (!p) return res.status(404).json({ error: 'Payslip not found' });
  db.prepare('DELETE FROM payslips WHERE id = ?').run(req.params.id);
  res.json({ message: 'Payslip deleted' });
});

module.exports = router;
