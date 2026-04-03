import express from 'express';
import morgan from 'morgan';
import errorHandler from './middleware/errorHandling.middleware.js';
import userRouter from './routes/user.route.js';
import authRouter from './routes/auth.route.js';
import cookieParser from 'cookie-parser';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

// Auth routes (OTP-based email verification)
app.use('/api/auth', authRouter);

// User routes (existing)
app.use('/api/users', userRouter);

app.use(errorHandler);
export default app;