import { Response } from 'express';
import { Server as SocketServer } from 'socket.io';
import { Task } from '../models/Task';
import { Team } from '../models/Team';
import { AuthRequest } from '../types';

let io: SocketServer;
export const setSocketIO = (socketIO: SocketServer) => { io = socketIO; };

// GET /tasks?teamId=&status=&assignedTo=&page=&limit=
export const getTasks = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { teamId, status, assignedTo, page = '1', limit = '20' } = req.query;
    const filter: Record<string, unknown> = {};

    if (req.user!.role !== 'admin') {
      // Regular users only see tasks from their teams
      const userTeams = await Team.find({ members: req.user!.id }).select('_id');
      filter.team = { $in: userTeams.map(t => t._id) };
    }
    if (teamId) filter.team = teamId;
    if (status) filter.status = status;
    if (assignedTo) filter.assignedTo = assignedTo;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const [tasks, total] = await Promise.all([
      Task.find(filter)
        .populate('assignedTo', 'name email avatar')
        .populate('team', 'name')
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit as string)),
      Task.countDocuments(filter),
    ]);

    res.json({ success: true, data: { tasks, total, page: parseInt(page as string), limit: parseInt(limit as string) } });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch tasks' });
  }
};

export const getTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('assignedTo', 'name email avatar')
      .populate('team', 'name members')
      .populate('createdBy', 'name email');
    if (!task) { res.status(404).json({ success: false, error: 'Task not found' }); return; }
    res.json({ success: true, data: task });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch task' });
  }
};

export const createTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, description, status, priority, assignedTo, team, dueDate, tags } = req.body;
    // Verify team exists and user has access
    const teamDoc = await Team.findById(team);
    if (!teamDoc) { res.status(404).json({ success: false, error: 'Team not found' }); return; }

    const task = await Task.create({
      title, description, status, priority, assignedTo, team, dueDate, tags,
      createdBy: req.user!.id,
    });
    const populated = await task.populate([
      { path: 'assignedTo', select: 'name email avatar' },
      { path: 'team', select: 'name' },
      { path: 'createdBy', select: 'name email' },
    ]);

    // Emit real-time event
    if (io) io.to(`team:${team}`).emit('task:created', populated);

    res.status(201).json({ success: true, data: populated });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to create task' });
  }
};

export const updateTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, description, status, priority, assignedTo, dueDate, tags } = req.body;
    const task = await Task.findById(req.params.id);
    if (!task) { res.status(404).json({ success: false, error: 'Task not found' }); return; }

    const oldStatus = task.status;
    Object.assign(task, { title, description, status, priority, assignedTo, dueDate, tags });
    await task.save();

    const populated = await task.populate([
      { path: 'assignedTo', select: 'name email avatar' },
      { path: 'team', select: 'name' },
      { path: 'createdBy', select: 'name email' },
    ]);

    // Emit real-time update — extra event for status changes
    if (io) {
      io.to(`team:${task.team}`).emit('task:updated', populated);
      if (oldStatus !== status) {
        io.to(`team:${task.team}`).emit('task:statusChanged', {
          task: populated, oldStatus, newStatus: status,
        });
      }
    }

    res.json({ success: true, data: populated });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to update task' });
  }
};

export const deleteTask = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const task = await Task.findByIdAndDelete(req.params.id);
    if (!task) { res.status(404).json({ success: false, error: 'Task not found' }); return; }
    if (io) io.to(`team:${task.team}`).emit('task:deleted', { id: task._id });
    res.json({ success: true, message: 'Task deleted successfully' });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to delete task' });
  }
};

export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const isAdmin = req.user!.role === 'admin';
    let teamFilter: Record<string, unknown> = {};

    if (!isAdmin) {
      const userTeams = await Team.find({ members: req.user!.id }).select('_id');
      teamFilter = { team: { $in: userTeams.map(t => t._id) } };
    }

    const [statusStats, priorityStats, userStats, recentTasks] = await Promise.all([
      Task.aggregate([
        { $match: teamFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: teamFilter },
        { $group: { _id: '$priority', count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: { ...teamFilter, assignedTo: { $exists: true } } },
        { $group: { _id: '$assignedTo', todo: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } }, in_progress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } }, done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } }, total: { $sum: 1 } } },
        { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
        { $unwind: '$user' },
        { $project: { name: '$user.name', email: '$user.email', avatar: '$user.avatar', todo: 1, in_progress: 1, done: 1, total: 1 } },
        { $sort: { total: -1 } },
        { $limit: 10 },
      ]),
      Task.find(teamFilter)
        .populate('assignedTo', 'name avatar')
        .populate('team', 'name')
        .sort({ updatedAt: -1 })
        .limit(5),
    ]);

    res.json({
      success: true,
      data: { statusStats, priorityStats, userStats, recentTasks },
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to fetch dashboard stats' });
  }
};
