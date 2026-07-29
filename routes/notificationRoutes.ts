import {
  deleteNotification,
  getNotifications,
  getUnreadNotificationCount,
  getWeeklySummary,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  scanDueAndOverdue,
} from '../controllers/transactionControllers.js';
import express, { Router } from 'express';

import { protect } from '../middleware/authMiddleware.js';

const router: Router = express.Router();

// All notification routes require a valid merchant auth token
router.use(protect as express.RequestHandler);

// Static paths first so they don't collide with the `/:id` params below
router.get('/', getNotifications as express.RequestHandler);
router.get('/unread-count', getUnreadNotificationCount as express.RequestHandler);
router.get('/weekly-summary', getWeeklySummary as express.RequestHandler);
router.post('/scan', scanDueAndOverdue as express.RequestHandler);
router.put('/read-all', markAllNotificationsAsRead as express.RequestHandler);
router.put('/:id/read', markNotificationAsRead as express.RequestHandler);
router.delete('/:id', deleteNotification as express.RequestHandler);

export default router;