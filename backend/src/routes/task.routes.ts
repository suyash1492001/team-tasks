import { Router } from 'express';
import {
  getTasks, getTask, createTask, updateTask, deleteTask, getDashboardStats,
} from '../controllers/task.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/dashboard', getDashboardStats);
router.get('/', getTasks);
router.get('/:id', getTask);
router.post('/', createTask);
router.put('/:id', updateTask);
router.delete('/:id', authorize('admin'), deleteTask);

export default router;
