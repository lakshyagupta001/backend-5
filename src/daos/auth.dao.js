import User from '../models/user.model.js';
import Session from '../models/session.model.js';

export const findAuthUserByEmailDAO = async (email) =>
    User.findOne({ email });

export const findAuthUserByEmailWithPasswordDAO = async (email) =>
    User.findOne({ email }).select('+password +salt');

export const createAuthUserDAO = async (payload) => User.create(payload);

export const verifyUserEmailDAO = async (user) => {
    user.isVerified = true;
    return user.save();
};

export const createSessionDAO = async (payload) => Session.create(payload);

export const findSessionByIdDAO = async (sessionId) =>
    Session.findById(sessionId);

export const findSessionByHashDAO = async (userId, hashedToken) =>
    Session.findOne({ userId, refreshToken: hashedToken });

export const revokeSessionDAO = async (sessionId) =>
    Session.findByIdAndUpdate(sessionId, { isRevoked: true });

export const revokeAllSessionsDAO = async (userId) =>
    Session.updateMany({ userId, isRevoked: false }, { isRevoked: true });
