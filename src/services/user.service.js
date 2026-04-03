import AppError from '../utils/appError.js';
import {
    findUserByIdDAO,
    getAllUsersDAO,
} from '../daos/user.dao.js';

// ──── Get All Users ────
export const getAllUsersService = async () => getAllUsersDAO();

// ──── Get User Profile ────
export const getUserProfileService = async (userId) => {
    const user = await findUserByIdDAO(userId);
    if (!user) {
        throw new AppError('user not found', 404);
    }
    return {
        id: user._id,
        name: user.name,
        email: user.email,
    };
};
