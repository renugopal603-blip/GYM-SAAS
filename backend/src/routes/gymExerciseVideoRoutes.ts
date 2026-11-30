import express from 'express';
import {
  getGymExerciseVideos,
  createGymExerciseVideo,
  deleteGymExerciseVideo,
  getVideoDuration
} from '../controllers/gymExerciseVideoController';
import { authenticate } from '../middlewares/auth';

const router = express.Router();

router.get('/video-duration', authenticate, getVideoDuration);
router.get('/', authenticate, getGymExerciseVideos);
router.post('/', authenticate, createGymExerciseVideo);
router.delete('/:id', authenticate, deleteGymExerciseVideo);

export default router;
