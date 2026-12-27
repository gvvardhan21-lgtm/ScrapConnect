import { Router } from 'express'
import { classifyListingImage, createListing, deleteListing, getListing, getMyListings, updateListing } from '../controllers/scrapController.js'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import uploadScrapImages from '../middleware/uploadScrapImages.js'
import uploadClassificationImage from '../middleware/uploadClassificationImage.js'
import validate from '../middleware/validate.js'
import validateScrapId from '../middleware/validateScrapId.js'
import validateScrapQuery from '../middleware/validateScrapQuery.js'
import { createScrapSchema, listScrapsQuerySchema, scrapIdSchema, updateScrapSchema } from '../validation/scrapValidation.js'

const router = Router()
router.use(authenticate, authorizeRoles('customer'))

router.post('/ai-classification', uploadClassificationImage, classifyListingImage)

router.route('/')
  .post(uploadScrapImages, validate(createScrapSchema), createListing)
  .get(validateScrapQuery(listScrapsQuerySchema), getMyListings)

router.route('/:listingId')
  .get(validateScrapId(scrapIdSchema), getListing)
  .patch(validateScrapId(scrapIdSchema), uploadScrapImages, validate(updateScrapSchema), updateListing)
  .delete(validateScrapId(scrapIdSchema), deleteListing)

export default router
