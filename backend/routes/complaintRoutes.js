import { Router } from 'express'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import validate from '../middleware/validate.js'
import validateQuery from '../middleware/validateQuery.js'
import { create, mine, mineDetails } from '../controllers/complaintController.js'
import { complaintSubmissionSchema, userComplaintQuerySchema } from '../validation/adminOperationsValidation.js'

const router = Router()
router.use(authenticate, authorizeRoles('customer', 'dealer'))
router.get('/mine', validateQuery(userComplaintQuerySchema), mine)
router.post('/', validate(complaintSubmissionSchema), create)
router.get('/:complaintId', mineDetails)

export default router
