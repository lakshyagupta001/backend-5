import dotenv from 'dotenv';
import AppError from '../utils/appError.js';

dotenv.config();

if (!process.env.MONGODB_URI) {
    throw new AppError('MONGODB_URI environment variable is not defined.');
}

if (!process.env.ACCESS_SECRET) {
    throw new AppError('ACCESS_SECRET environment variable is not defined.');
}

if (!process.env.REFRESH_SECRET) {
    throw new AppError('REFRESH_SECRET environment variable is not defined.');
}

// Email OAuth configuration validation (required for OTP emails)
if (!process.env.EMAIL_USER) {
    throw new AppError('EMAIL_USER environment variable is not defined.');
}

if (!process.env.GOOGLE_CLIENT_ID) {
    throw new AppError('GOOGLE_CLIENT_ID environment variable is not defined.');
}

if (!process.env.GOOGLE_CLIENT_SECRET) {
    throw new AppError('GOOGLE_CLIENT_SECRET environment variable is not defined.');
}

if (!process.env.GOOGLE_REFRESH_TOKEN) {
    throw new AppError('GOOGLE_REFRESH_TOKEN environment variable is not defined.');
}

const config = {
    PORT: process.env.PORT || 8000,
    MONGODB_URI: process.env.MONGODB_URI,
    ACCESS_SECRET: process.env.ACCESS_SECRET,
    REFRESH_SECRET: process.env.REFRESH_SECRET,
    // Email OAuth configuration
    EMAIL_USER: process.env.EMAIL_USER,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_REFRESH_TOKEN: process.env.GOOGLE_REFRESH_TOKEN,
};

export default config;
