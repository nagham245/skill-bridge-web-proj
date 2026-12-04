const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
  role: z.enum(['MEMBER', 'LEADER']).default('MEMBER'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

const isProd = process.env.NODE_ENV === 'production';

// Compared against when the email is unknown, so a login takes the same time
// whether or not the account exists (no user enumeration by timing)
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-not-a-real-password', 12);

const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? 'none' : 'lax',
};

const sendToken = (res, user, statusCode) => {
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

  // the cookie lives exactly as long as the token inside it
  const { exp } = jwt.decode(token);
  res.cookie('token', token, { ...cookieOptions, maxAge: exp * 1000 - Date.now() });
  res.status(statusCode).json({ success: true, data: { user } });
};

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = registerSchema.parse(req.body ?? {});

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new ApiError(409, 'Email is already registered');

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
    select: { id: true, name: true, email: true, role: true },
  });

  sendToken(res, user, 201);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = loginSchema.parse(req.body ?? {});

  const user = await prisma.user.findUnique({ where: { email } });
  const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid) throw new ApiError(401, 'Invalid email or password');

  sendToken(res, { id: user.id, name: user.name, email: user.email, role: user.role }, 200);
});

const logout = asyncHandler(async (req, res) => {
  res.clearCookie('token', cookieOptions);
  res.json({ success: true, message: 'Logged out' });
});

const me = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      bio: true,
      availability: true,
      createdAt: true,
    },
  });
  res.json({ success: true, data: { user } });
});

// Session check for the frontend: answers 200 with user null when signed out,
// so a visitor who is not logged in does not produce a 401 error in the browser console
const session = asyncHandler(async (req, res) => {
  const { token } = req.cookies;
  let user = null;
  if (token) {
    try {
      const { id } = jwt.verify(token, process.env.JWT_SECRET);
      user = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true } });
    } catch {
      user = null;
    }
  }
  res.json({ success: true, data: { user } });
});

module.exports = { register, login, logout, me, session };