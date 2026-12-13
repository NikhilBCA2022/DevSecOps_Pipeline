const express = require('express');
const { prisma } = require('../db');
const { idParamSchema, roleSchema } = require('../schemas');
const { validate } = require('../middleware/validate');
const { authenticate, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../middleware/errors');
const { toPublicUser } = require('../lib/serialize');

const router = express.Router();

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) throw new HttpError(404, 'User not found');
    res.json({ user: toPublicUser(user) });
  })
);

router.get(
  '/',
  authenticate,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const users = await prisma.user.findMany({ orderBy: { createdAt: 'desc' } });
    res.json({ data: users.map(toPublicUser) });
  })
);

router.patch(
  '/:id/role',
  authenticate,
  requireRole('ADMIN'),
  validate(idParamSchema, 'params'),
  validate(roleSchema),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) throw new HttpError(400, 'Admins cannot change their own role');
    try {
      const user = await prisma.user.update({ where: { id: req.params.id }, data: { role: req.body.role } });
      res.json({ user: toPublicUser(user) });
    } catch (e) {
      if (e.code === 'P2025') throw new HttpError(404, 'User not found');
      throw e;
    }
  })
);

module.exports = router;
