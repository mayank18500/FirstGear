const financeService = require('../services/finance.service');
const { sendSuccess } = require('../utils/apiResponse');

const getPayments = async (req, res, next) => {
  try {
    const result = await financeService.listPayments({
      requester: req.user,
      learnerId: req.query.learnerId,
      category: req.query.category,
    });
    return sendSuccess(res, { message: 'Payments retrieved.', data: result });
  } catch (err) {
    return next(err);
  }
};

const createPayment = async (req, res, next) => {
  try {
    const payment = await financeService.recordPayment({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Payment recorded.', data: { payment } });
  } catch (err) {
    return next(err);
  }
};

const getBalances = async (req, res, next) => {
  try {
    const result = await financeService.getBalances({ requester: req.user });
    return sendSuccess(res, { message: 'Outstanding balances retrieved.', data: result });
  } catch (err) {
    return next(err);
  }
};

const getInvoices = async (req, res, next) => {
  try {
    const invoices = await financeService.listInvoices({ requester: req.user });
    return sendSuccess(res, { message: 'Invoices retrieved.', data: { invoices } });
  } catch (err) {
    return next(err);
  }
};

const createInvoice = async (req, res, next) => {
  try {
    const invoice = await financeService.createGstInvoice({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'GST invoice generated.', data: { invoice } });
  } catch (err) {
    return next(err);
  }
};

const getPayroll = async (req, res, next) => {
  try {
    const records = await financeService.listPayroll();
    return sendSuccess(res, { message: 'Payroll records retrieved.', data: { records } });
  } catch (err) {
    return next(err);
  }
};

const savePayroll = async (req, res, next) => {
  try {
    const record = await financeService.savePayroll({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Payroll record saved.', data: { record } });
  } catch (err) {
    return next(err);
  }
};

const getExpenses = async (req, res, next) => {
  try {
    const expenses = await financeService.listExpenses();
    return sendSuccess(res, { message: 'Expenses retrieved.', data: { expenses } });
  } catch (err) {
    return next(err);
  }
};

const createExpense = async (req, res, next) => {
  try {
    const expense = await financeService.recordExpense({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Expense recorded.', data: { expense } });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getPayments,
  createPayment,
  getBalances,
  getInvoices,
  createInvoice,
  getPayroll,
  savePayroll,
  getExpenses,
  createExpense,
};
