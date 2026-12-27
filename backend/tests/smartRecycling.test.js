import test from 'node:test'
import assert from 'node:assert/strict'
process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/scrapconnect-test'
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-for-the-config-check'
const [{calculateEstimate},{default:ScrapPrice},{default:RewardTransaction}] = await Promise.all([import('../services/smartRecyclingService.js'),import('../models/ScrapPrice.js'),import('../models/RewardTransaction.js')])

test('calculates an indicative quality and locality adjusted range',()=>{
 const price={minimumPerKg:10,maximumPerKg:20,qualityMultipliers:new Map([['clean',1.5]]),localityRates:[{city:'Pune',locality:'Aundh',minimumPerKg:12,maximumPerKg:22}]}
 const result=calculateEstimate(price,{category:'Paper',weightKg:2,quality:'clean',city:'Pune',locality:'Aundh'})
 assert.deepEqual(result.estimate,{minimum:36,maximum:66,midpoint:51});assert.equal(result.rateSource,'locality')
})

test('rejects administrator price ranges where minimum exceeds maximum',async()=>{
 const doc=new ScrapPrice({category:'Paper',minimumPerKg:20,maximumPerKg:10,createdBy:'507f1f77bcf86cd799439011',updatedBy:'507f1f77bcf86cd799439011'})
 await assert.rejects(()=>doc.validate(),/Minimum cannot exceed maximum/)
})

test('reward transaction declares unique transactionId index',()=>{
 const index=RewardTransaction.schema.indexes().find(([keys,options])=>keys.transactionId===1&&options.unique)
 assert.ok(index)
})
