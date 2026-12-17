const bcrypt = require('bcrypt');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');

const SALT_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;
// Compared against when the email is unknown so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) throw new AppError(409, 'An account with this email already exists', 'DUPLICATE');
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // Role is never taken from the request: public registration always creates an engineer.
  const user = await User.create({ name, email, passwordHash, role: 'engineer' });
  res.status(201).json({ success: true, data: { token: signToken(user), user } });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  res.json({ success: true, data: { token: signToken(user), user } });
});

exports.me = (req, res) => res.json({ success: true, data: { user: req.user } });

exports.updateProfile = asyncHandler(async (req, res) => {
  req.user.name = req.body.name;
  await req.user.save();
  res.json({ success: true, data: { user: req.user } });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
    throw new AppError(400, 'Current password is incorrect', 'INVALID_CREDENTIALS');
  }
  user.passwordHash = await bcrypt.hash(req.body.newPassword, SALT_ROUNDS);
  await user.save();
  res.json({ success: true, data: { message: 'Password updated' } });
});
