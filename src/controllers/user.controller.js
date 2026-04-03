import {
	getAllUsersService,
	getUserProfileService,
} from '../services/user.service.js';

export const getAllUsers = async (req, res) => {
	const users = await getAllUsersService();

	res.status(200).json({
		status: 'success',
		results: users.length,
		data: {
			users,
		},
	});
};

export const getUserProfile = async (req, res) => {
	const user = await getUserProfileService(req.user._id);

	res.status(200).json({
		status: 'success',
		data: {
			user,
		},
	});
};
