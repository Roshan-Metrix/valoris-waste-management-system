import express from 'express';
import adminMiddleware from '../middlewares/adminMiddleware.js';
import { AllTransactionsVendorController, deleteVendor, generateDailyReportManual, getAllRelatedStores, getAllRelatedStoresTransactions, getAllUnassignVendors, getAllVendors, getTotalWeightsByDates, getVendorLoggedInDetails, logoutVendor, vendorLogin, vendorRegister } from '../controllers/vendorController.js';
import vendorMiddleware from '../middlewares/vendorMiddleware.js';
import { ParticularTransactionController } from '../controllers/transactionController.js';
import authMiddleware from '../middlewares/authMiddleware.js';

const vendorRouter = express.Router();

vendorRouter.get('/', (req, res) => {
    res.status(200).json({ status: 'OK', message: 'Vendor Endpoint Running...' });
});

// ---- Vendor Portal Routes ----
//vendor
vendorRouter.post('/register', adminMiddleware, vendorRegister);
vendorRouter.post('/login', vendorLogin);
vendorRouter.post('/logout', logoutVendor);
vendorRouter.get('/profile', vendorMiddleware, getVendorLoggedInDetails);

// Get total transaction of all store related to particular vendor
vendorRouter.get('/get-all-related-transactions', vendorMiddleware, AllTransactionsVendorController);
vendorRouter.get('/get-related-stores', vendorMiddleware, getAllRelatedStores);
vendorRouter.get('/get-all-vendors', authMiddleware, getAllVendors);
vendorRouter.get('/particular-transactions/:transactionId', authMiddleware, ParticularTransactionController);
vendorRouter.get('/transactions-particular-store/:storeId', vendorMiddleware, getAllRelatedStoresTransactions);

//Get vendors which are not yet assign to any state
vendorRouter.get('/get-all-unassign-vendors', authMiddleware, getAllUnassignVendors);

// Get total transactions according to material type of a particular store
vendorRouter.get('/transactions-particular-store/:storeId/:from/:to', vendorMiddleware, getTotalWeightsByDates);

// Generate daily report manually (for testing or manual report generation)
vendorRouter.post('/generate-daily-report', adminMiddleware, generateDailyReportManual);

// Delete vendor -> By Admin only
vendorRouter.delete('/delete-vendor/:vendorId', adminMiddleware, deleteVendor)

export default vendorRouter
