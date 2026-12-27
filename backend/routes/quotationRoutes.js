import { Router } from 'express'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import validate from '../middleware/validate.js'
import validateScrapId from '../middleware/validateScrapId.js'
import { acceptQuotation, createQuotation, customerListingQuotations, dealerQuotations, marketplace, rejectQuotation, withdrawDealerQuotation } from '../controllers/quotationController.js'
import { createQuotationSchema, listingIdSchema, marketplaceQuerySchema, quotationIdSchema } from '../validation/quotationValidation.js'

const router = Router()
router.use(authenticate)

router.get('/marketplace', authorizeRoles('dealer'), (req, _res, next) => { req.querySchema = marketplaceQuerySchema; next() }, marketplace)
router.get('/dealer/mine', authorizeRoles('dealer'), dealerQuotations)
router.post('/listings/:listingId', authorizeRoles('dealer'), validateScrapId(listingIdSchema), validate(createQuotationSchema), createQuotation)
router.get('/listings/:listingId', authorizeRoles('customer'), validateScrapId(listingIdSchema), customerListingQuotations)
router.patch('/:quotationId/accept', authorizeRoles('customer'), validateScrapId(quotationIdSchema), acceptQuotation)
router.patch('/:quotationId/reject', authorizeRoles('customer'), validateScrapId(quotationIdSchema), rejectQuotation)
router.patch('/:quotationId/withdraw', authorizeRoles('dealer'), validateScrapId(quotationIdSchema), withdrawDealerQuotation)

export default router
