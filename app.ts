import authRoutes from './routes/authRoutes';
import connectDB from './config/db';
import cors from 'cors';
import customerRoutes from './routes/customerRoutes';
import dotenv from 'dotenv';
import env from './config/env';
import express from 'express';
import notificationRoutes from './routes/notificationRoutes';
import { startCronJobs } from './services/cronScheduler';
import transactionRoutes from './routes/transactionRoutes';

dotenv.config();
connectDB();
startCronJobs();

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // Parses incoming JSON requests

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/transactions', transactionRoutes);

// Fallback Route
app.get('/', (_req, res) => res.send('Awín API is running...'));

const PORT = env.PORT;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));