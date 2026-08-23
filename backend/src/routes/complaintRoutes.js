import express from 'express';
import {
  getRestaurants,
  createRestaurant,
  verifyRestaurant,
  createComplaint,
  getComplaints,
  getComplaintById,
  cancelComplaint,
  respondToComplaint,
  adminAction,
  getRestaurantHistory,
} from '../controllers/complaintController.js';
import { authenticateToken, requireRole } from '../middleware/authMiddleware.js';
import { upload } from '../services/fileService.js';

const router = express.Router();

// Restaurant profile claiming
router.get('/restaurants', authenticateToken, getRestaurants);
router.post('/restaurants', authenticateToken, createRestaurant);
router.patch('/restaurants/:id/verify', authenticateToken, requireRole(['admin']), verifyRestaurant);

// Complaint actions
router.post('/', authenticateToken, requireRole(['user']), upload.array('evidence', 5), createComplaint);
router.get('/', authenticateToken, getComplaints);
router.get('/:id', authenticateToken, getComplaintById);
router.patch('/:id/cancel', authenticateToken, requireRole(['user']), cancelComplaint);
router.post('/:id/response', authenticateToken, requireRole(['restaurant']), upload.array('evidence', 5), respondToComplaint);
router.patch('/:id/action', authenticateToken, requireRole(['admin']), adminAction);
router.get('/restaurants/:id/history', authenticateToken, requireRole(['admin']), getRestaurantHistory);

export default router;
