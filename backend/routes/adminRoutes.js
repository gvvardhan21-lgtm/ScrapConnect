import { Router } from 'express'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import validate from '../middleware/validate.js'
import validateQuery from '../middleware/validateQuery.js'
import { customers, dealers, updateDealerVerification } from '../controllers/adminUserController.js'
import { adminUserListQuerySchema, dealerVerificationSchema } from '../validation/adminUserValidation.js'
import { adminComplaintQuerySchema, adminListingQuerySchema, adminPickupQuerySchema, adminTransactionQuerySchema, complaintUpdateSchema } from '../validation/adminOperationsValidation.js'
import { categories, complaintDetails, complaints, listingDetails, listings, pickups, transactions, updateComplaint } from '../controllers/adminOperationsController.js'
import { categories as analyticsCategories, monthly as monthlyAnalytics, overview as analyticsOverview } from '../controllers/environmentalAnalyticsController.js'
import { analyticsDateQuerySchema } from '../validation/analyticsValidation.js'

const router = Router()
router.use(authenticate, authorizeRoles('admin'))
router.get('/customers', validateQuery(adminUserListQuerySchema), customers)
router.get('/dealers', validateQuery(adminUserListQuerySchema), dealers)
router.patch('/dealers/:dealerId/verification', validate(dealerVerificationSchema), updateDealerVerification)
router.get('/listings', validateQuery(adminListingQuerySchema), listings)
router.get('/listings/:listingId', listingDetails)
router.get('/pickups', validateQuery(adminPickupQuerySchema), pickups)
router.get('/transactions', validateQuery(adminTransactionQuerySchema), transactions)
router.get('/complaints', validateQuery(adminComplaintQuerySchema), complaints)
router.get('/complaints/:complaintId', complaintDetails)
router.patch('/complaints/:complaintId', validate(complaintUpdateSchema), updateComplaint)
router.get('/categories', categories)
router.get('/analytics/overview', validateQuery(analyticsDateQuerySchema), analyticsOverview)
router.get('/analytics/categories', validateQuery(analyticsDateQuerySchema), analyticsCategories)
router.get('/analytics/monthly', validateQuery(analyticsDateQuerySchema), monthlyAnalytics)

export default router
