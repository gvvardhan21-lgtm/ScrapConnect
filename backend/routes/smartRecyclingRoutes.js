import {Router} from 'express'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import validate from '../middleware/validate.js'
import {estimateSchema,recommendSchema,priceSchema,priceUpdateSchema,rewardRuleSchema,rewardRuleUpdateSchema,dealerProfileSchema} from '../validation/smartRecyclingValidation.js'
import {estimate,recommend,myRewards,listPrices,createPrice,updatePrice,deletePrice,listRules,createRule,updateRule,deleteRule,updateDealerProfile} from '../controllers/smartRecyclingController.js'
const r=Router();r.use(authenticate)
r.post('/prices/estimate',authorizeRoles('customer'),validate(estimateSchema),estimate)
r.post('/dealers/recommendations',authorizeRoles('customer'),validate(recommendSchema),recommend)
r.get('/rewards/me',authorizeRoles('customer'),myRewards)
r.patch('/dealers/me/profile',authorizeRoles('dealer'),validate(dealerProfileSchema),updateDealerProfile)
r.get('/admin/prices',authorizeRoles('admin'),listPrices);r.post('/admin/prices',authorizeRoles('admin'),validate(priceSchema),createPrice);r.patch('/admin/prices/:id',authorizeRoles('admin'),validate(priceUpdateSchema),updatePrice);r.delete('/admin/prices/:id',authorizeRoles('admin'),deletePrice)
r.get('/admin/reward-rules',authorizeRoles('admin'),listRules);r.post('/admin/reward-rules',authorizeRoles('admin'),validate(rewardRuleSchema),createRule);r.patch('/admin/reward-rules/:id',authorizeRoles('admin'),validate(rewardRuleUpdateSchema),updateRule);r.delete('/admin/reward-rules/:id',authorizeRoles('admin'),deleteRule)
export default r
