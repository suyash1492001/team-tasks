import { Router } from 'express';
import { getAllUsers, updateUserRole, deleteUser, updateProfile } from '../controllers/user.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', authorize('admin'), getAllUsers);
router.put('/profile', updateProfile);
router.put('/:id/role', authorize('admin'), updateUserRole);
router.delete('/:id', authorize('admin'), deleteUser);

export default router;
