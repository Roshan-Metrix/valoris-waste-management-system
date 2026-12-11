import express from 'express';
import { loginUser, logoutUser, getLoggedInUserDetails, sendPasswordResetOtp, resetPassword, registerAdmin, registerStore, registerManager, changePassword, restrictAnyAdminAccess } from '../controllers/authController.js';
import authMiddleware from '../middlewares/authMiddleware.js';
import { addMaterialMapping, addMaterials, deleteMaterialMapping, deleteRegion, getAllAdmins, getAllMaterials, getAllRegions, getMaterialMapping } from '../controllers/adminController.js';
import { deleteManager, deleteParticularStoreManagers, getAllManagers, getManagerProfile, getParticularStoreManagers } from '../controllers/managerController.js';
import adminMiddleware from '../middlewares/adminMiddleware.js';
import { deleteStore, editStoreDetails, getAllStores, getStoreProfile } from '../controllers/storeController.js';
import managerMiddleware from '../middlewares/managerMiddleware.js';
import storeMiddleware from '../middlewares/storeMiddleware.js';
import { authLimiter } from '../middlewares/rateLimiter.js';

const authRouter = express.Router();

authRouter.get('/', (req, res) => {
    res.status(200).json({ status: 'OK', message: 'Auth API Endpoint Running...' });
});

// ----- App routes -------
//common routes
authRouter.post('/login', authLimiter, loginUser);
authRouter.post('/logout', authLimiter, logoutUser);
authRouter.post('/send-reset-otp', authLimiter, sendPasswordResetOtp);
authRouter.post('/reset-password', authLimiter, resetPassword);
authRouter.get('/profile', authMiddleware, getLoggedInUserDetails);
authRouter.put('/change-password', authLimiter, authMiddleware, changePassword);

//admin
authRouter.post('/admin/registerAdmin', adminMiddleware, registerAdmin);
authRouter.post('/admin/registerStore', adminMiddleware, registerStore);
authRouter.get('/admin/get-all-stores', adminMiddleware, getAllStores);
authRouter.get('/admin/get-all-admins', adminMiddleware, getAllAdmins);
authRouter.delete('/admin/delete-store/:storeId', adminMiddleware, deleteStore);
authRouter.delete('/admin/delete-manager/:managerId', adminMiddleware, deleteManager)
authRouter.get('/get-all-managers', adminMiddleware, getAllManagers);
authRouter.patch('/admin/restrict-admin/:adminId', adminMiddleware, restrictAnyAdminAccess);
authRouter.patch('/admin/edit-store/:storeId', adminMiddleware, editStoreDetails)

//manager
authRouter.post('/registerManager', authMiddleware, registerManager);
authRouter.get('/manager/profile', managerMiddleware, getManagerProfile);

// store
authRouter.get('/store/get-store-managers/:storeId', storeMiddleware, getParticularStoreManagers);
authRouter.delete('/store/delete-store-manager/:storeId/:managerId', storeMiddleware, deleteParticularStoreManagers);
authRouter.get('/store/profile', storeMiddleware, getStoreProfile);

// region & materials
authRouter.post('/admin/add-materials', adminMiddleware, addMaterials);
authRouter.get('/get-regions', authMiddleware, getAllRegions);
authRouter.get('/get-regional-materials/:region/:vendor', authMiddleware, getAllMaterials);
authRouter.delete('/admin/delete-region/:region/:vendor', adminMiddleware, deleteRegion);

// materialMapping routes
authRouter.post('/add-material-mapping', adminMiddleware, addMaterialMapping);
authRouter.post('/add-material-mapping/:region/:vendor', adminMiddleware, addMaterialMapping);
authRouter.get('/get-material-mapping', authMiddleware, getMaterialMapping);
authRouter.get('/get-material-mapping/:region/:vendor', authMiddleware, getMaterialMapping);
authRouter.delete('/delete-material-mapping', adminMiddleware, deleteMaterialMapping);
authRouter.delete('/delete-material-mapping/:region/:vendor', adminMiddleware, deleteMaterialMapping);

export default authRouter;
