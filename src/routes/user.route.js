import express from 'express';
import protect from '../middleware/auth.middleware.js';
import asyncWrapper from '../utils/asyncWrapper.js';
import {
    getAllUsers,
    getUserProfile,
} from '../controllers/user.controller.js';

const router = express.Router();

router.get('/', protect, asyncWrapper(getAllUsers));
router.get('/profile', protect, asyncWrapper(getUserProfile));

export default router;
