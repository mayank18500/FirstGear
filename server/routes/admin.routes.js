const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createUserSchema, listUsersQuerySchema } = require('../validators/user.validator');

const router = express.Router();

// All /api/admin/* endpoints strictly require ADMIN role
router.use(authenticate, authorize('ADMIN'));

router.get('/users', validate(listUsersQuerySchema, 'query'), userController.getUsers);
router.post('/users', validate(createUserSchema), userController.createUser);

module.exports = router;
