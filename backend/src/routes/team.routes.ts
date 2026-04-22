import { Router } from 'express';
import {
  getTeams, getTeam, createTeam, updateTeam, addMember, removeMember, deleteTeam,
} from '../controllers/team.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', getTeams);
router.get('/:id', getTeam);
router.post('/', authorize('admin'), createTeam);
router.put('/:id', authorize('admin'), updateTeam);
router.post('/:id/members', authorize('admin'), addMember);
router.delete('/:id/members/:userId', authorize('admin'), removeMember);
router.delete('/:id', authorize('admin'), deleteTeam);

export default router;
