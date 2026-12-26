const userService = require('../services/user.service');
const { sendSuccess } = require('../utils/apiResponse');

const getUsers = async (req, res, next) => {
  try {
    const result = await userService.listUsers(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Users retrieved successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const createUser = async (req, res, next) => {
  try {
    const user = await userService.createUserByAdmin({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: `${req.body.role} account created successfully.`,
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getUsers,
  createUser,
};
