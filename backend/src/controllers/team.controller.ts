import { Response } from 'express';
import { Team } from '../models/Team';
import { User } from '../models/User';
import { AuthRequest } from '../types';

export const getTeams = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const filter = req.user!.role === 'admin' ? {} : { members: req.user!.id };
    const teams = await Team.find(filter)
      .populate('members', 'name email avatar role')
      .populate('createdBy', 'name email');
    res.json({ success: true, data: teams });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch teams' });
  }
};

export const getTeam = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const team = await Team.findById(req.params.id)
      .populate('members', 'name email avatar role')
      .populate('createdBy', 'name email');
    if (!team) { res.status(404).json({ success: false, error: 'Team not found' }); return; }
    res.json({ success: true, data: team });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch team' });
  }
};

export const createTeam = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, memberIds } = req.body;
    const members: string[] = [req.user!.id, ...(memberIds || [])];
    const uniqueMembers = [...new Set(members)];

    const team = await Team.create({ name, description, members: uniqueMembers, createdBy: req.user!.id });
    await User.updateMany({ _id: { $in: uniqueMembers } }, { $addToSet: { teams: team._id } });

    const populated = await team.populate([
      { path: 'members', select: 'name email avatar role' },
      { path: 'createdBy', select: 'name email' },
    ]);
    res.status(201).json({ success: true, data: populated });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to create team' });
  }
};

export const updateTeam = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description } = req.body;
    const team = await Team.findByIdAndUpdate(req.params.id, { name, description }, { new: true })
      .populate('members', 'name email avatar role')
      .populate('createdBy', 'name email');
    if (!team) { res.status(404).json({ success: false, error: 'Team not found' }); return; }
    res.json({ success: true, data: team });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update team' });
  }
};

export const addMember = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userId } = req.body;
    const [team, user] = await Promise.all([
      Team.findById(req.params.id),
      User.findById(userId),
    ]);
    if (!team) { res.status(404).json({ success: false, error: 'Team not found' }); return; }
    if (!user) { res.status(404).json({ success: false, error: 'User not found' }); return; }

    if (!team.members.some(m => m.toString() === userId)) {
      team.members.push(user._id);
      await team.save();
      await User.findByIdAndUpdate(userId, { $addToSet: { teams: team._id } });
    }

    const populated = await team.populate('members', 'name email avatar role');
    res.json({ success: true, data: populated });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to add member' });
  }
};

export const removeMember = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) { res.status(404).json({ success: false, error: 'Team not found' }); return; }

    team.members = team.members.filter(m => m.toString() !== req.params.userId);
    await team.save();
    await User.findByIdAndUpdate(req.params.userId, { $pull: { teams: team._id } });

    res.json({ success: true, message: 'Member removed' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to remove member' });
  }
};

export const deleteTeam = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const team = await Team.findByIdAndDelete(req.params.id);
    if (!team) { res.status(404).json({ success: false, error: 'Team not found' }); return; }
    await User.updateMany({ teams: team._id }, { $pull: { teams: team._id } });
    res.json({ success: true, message: 'Team deleted' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to delete team' });
  }
};
