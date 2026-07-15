import authRoutes from './routes/authRoutes.js';
import connectDB from './config/db.js';
import cors from 'cors';
import dotenv from 'dotenv';
import env from './config/env.js';
import express from 'express';

dotenv.config();
connectDB();

const app = express();

// Middleware
app.use(cors());
app.use(express.json()); // Parses incoming JSON requests

// Routes
app.use('/api/auth', authRoutes);

// Fallback Route
app.get('/', (_req, res) => res.send('Awín API is running...'));

const PORT = env.PORT;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));