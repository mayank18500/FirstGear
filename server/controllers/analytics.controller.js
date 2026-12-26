const analyticsService = require('../services/analytics.service');
const { sendSuccess } = require('../utils/apiResponse');

const getDashboard = async (req, res, next) => {
  try {
    const analytics = await analyticsService.getDashboardAnalytics();
    return sendSuccess(res, {
      message: 'Analytics dashboard retrieved.',
      data: analytics,
    });
  } catch (err) {
    return next(err);
  }
};

const exportReport = async (req, res, next) => {
  try {
    const type = String(req.query.type || 'revenue').toLowerCase();
    const { filename, csv } = await analyticsService.exportCsvReport(type);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getDashboard,
  exportReport,
};
