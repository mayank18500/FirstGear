const express = require('express');
const financeController = require('../controllers/finance.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  recordPaymentSchema,
  createInvoiceSchema,
  createPayrollSchema,
  createExpenseSchema,
} = require('../validators/finance.validator');

const router = express.Router();

router.use(authenticate);

// Payments, balances & invoices (LEARNER sees only their own records)
router.get('/payments', authorize('ADMIN', 'STAFF', 'LEARNER'), financeController.getPayments);
router.post(
  '/payments',
  authorize('ADMIN', 'STAFF'),
  validate(recordPaymentSchema),
  financeController.createPayment
);
router.get('/balances', authorize('ADMIN', 'STAFF', 'LEARNER'), financeController.getBalances);
router.get('/invoices', authorize('ADMIN', 'STAFF', 'LEARNER'), financeController.getInvoices);
router.post(
  '/invoices',
  authorize('ADMIN', 'STAFF'),
  validate(createInvoiceSchema),
  financeController.createInvoice
);

// Payroll & Expenses strictly ADMIN only
router.get('/payroll', authorize('ADMIN'), financeController.getPayroll);
router.post('/payroll', authorize('ADMIN'), validate(createPayrollSchema), financeController.savePayroll);
router.get('/expenses', authorize('ADMIN'), financeController.getExpenses);
router.post('/expenses', authorize('ADMIN'), validate(createExpenseSchema), financeController.createExpense);

module.exports = router;
