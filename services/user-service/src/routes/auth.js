const express = require('express');
const bcrypt = require('bcrypt');
const { prisma } = require('../db');
const config = require('../config');
const { registerSchema, loginSchema } = require('../schemas');
const { validate } = require('../middleware/validate');
const { HttpError, asyncHandler } = require('../middleware/errors');
const { signToken } = require('../lib/token');
const { toPublicUser } = require('../lib/serialize');

const router = express.Router();

router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, password, name } = req.body;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new HttpError(409, 'Email already registered');

    const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
    let user;
    try {
      // role is deliberately NOT taken from the request: every self-registered user is a CUSTOMER.
      user = await prisma.user.create({ data: { email, passwordHash, name } });
    } catch (e) {
      if (e.code === 'P2002') throw new HttpError(409, 'Email already registered');
      throw e;
    }
    res.status(201).json({ user: toPublicUser(user), token: signToken(user) });
  })
);

router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });
    // Same message for unknown email and wrong password so accounts cannot be enumerated.
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!ok) throw new HttpError(401, 'Invalid email or password');
    res.json({ user: toPublicUser(user), token: signToken(user) });
  })
);

module.exports = router;
