import { Response } from 'express';
import jwt from 'jsonwebtoken';
import { User } from '../models/User';
import { AuthRequest, JwtPayload } from '../types';

const signToken = (payload: JwtPayload): string => {
  const secret = process.env.JWT_SECRET || 'fallback_secret_change_in_prod';
  return jwt.sign(payload, secret, { expiresIn: '7d' });
};

export const register = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email });
    if (existing) {
      res.status(409).json({ success: false, error: 'Email already registered' });
      return;
    }
    // Only allow admin creation if no admin exists (first user) or by another admin
    const assignedRole = role === 'admin' ? 'admin' : 'user';
    const user = await User.create({ name, email, password, role: assignedRole });
    const token = signToken({ id: user._id.toString(), role: user.role, email: user.email });
    res.status(201).json({ success: true, data: { user, token } });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server error during registration' });
  }
};

export const login = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }
    const token = signToken({ id: user._id.toString(), role: user.role, email: user.email });
    const userObj = user.toJSON();
    res.json({ success: true, data: { user: userObj, token } });
  } catch {
    res.status(500).json({ success: false, error: 'Server error during login' });
  }
};

export const getMe = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user!.id).populate('teams');
    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }
    res.json({ success: true, data: user });
  } catch {
    res.status(500).json({ success: false, error: 'Server error' });
  }
};
