import authRoutes from './routes/authRoutes.js';
import connectDB from './config/db.js';
import cors from 'cors';
import customerRoutes from './routes/customerRoutes.js';
import dotenv from 'dotenv';
import env from './config/env.js';
import express from 'express';
import notificationRoutes from './routes/notificationRoutes.js';
import { startCronJobs } from './services/cronScheduler.js';
import transactionRoutes from './routes/transactionRoutes.js';

dotenv.config();
connectDB();
startCronJobs();

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // Parses incoming JSON requests
app.set('trust proxy', true); 
// Routes
app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/transactions', transactionRoutes);

// Fallback Route
app.get('/', (_req, res) => res.send('Awín API is running...'));

const PORT = env.PORT;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));