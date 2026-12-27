import bcrypt from 'bcryptjs'
import { randomInt } from 'node:crypto'
import mongoose from 'mongoose'
import Notification from '../models/Notification.js'
import Pickup from '../models/Pickup.js'
import Quotation from '../models/Quotation.js'
import Scrap from '../models/Scrap.js'
import Transaction from '../models/Transaction.js'
import { awardRewardForTransaction } from './smartRecyclingService.js'
import AppError from '../utils/AppError.js'

const transitions = { requested: ['confirmed','cancelled'], confirmed: ['assigned','cancelled'], assigned: ['pickup scheduled','cancelled'], 'pickup scheduled': ['collected','cancelled'], collected: ['completed'], completed: [], cancelled: [] }
const activeOtpStatuses = ['requested', 'confirmed', 'assigned', 'pickup scheduled']
const otpRegenerationLimit = 5
const otpRegenerationWindowMs = 15 * 60 * 1000
export async function schedulePickup(quotationId, customerId, scheduledFor) {
  if (!mongoose.isValidObjectId(quotationId)) throw new AppError('Invalid quotation ID.',400)
  const quote=await Quotation.findOne({_id:quotationId,customer:customerId,status:'accepted'}); if(!quote) throw new AppError('An accepted quotation is required to schedule pickup.',409)
  const listing=await Scrap.findById(quote.listing); if(!listing) throw new AppError('Listing not found.',404)
  const otp=String(randomInt(100000,1000000)); const pickup=await Pickup.create({listing:listing._id,quotation:quote._id,customer:customerId,dealer:quote.dealer,scheduledFor,status:'requested',agreedPricePerKg:quote.pricePerKg,otpHash:await bcrypt.hash(otp,10),otpExpiresAt:new Date(Date.now()+24*60*60*1000),history:[{status:'requested',actor:customerId,note:'Pickup requested by customer.'}]})
  await Notification.create({recipient:quote.dealer,type:'quotation_accepted',listing:listing._id,quotation:quote._id,message:`A pickup was requested for ${listing.title}.`})
  return {pickup,verificationCode:otp}
}
export async function regeneratePickupCode(pickupId, customerId) {
 const pickup=await Pickup.findOne({_id:pickupId,customer:customerId}).select('+otpHash +otpRegenerationCount +otpRegenerationWindowStartedAt')
 if(!pickup)throw new AppError('Pickup not found.',404)
 if(!activeOtpStatuses.includes(pickup.status))throw new AppError('A verification code is not available for this pickup.',409)
 const now=Date.now();const windowStart=pickup.otpRegenerationWindowStartedAt?.getTime?.()||0;const expiredWindow=!windowStart||now-windowStart>=otpRegenerationWindowMs
 if(!expiredWindow&&(pickup.otpRegenerationCount||0)>=otpRegenerationLimit){if(pickup.otpExpiresAt&&pickup.otpExpiresAt.getTime()<=now)throw new AppError('Pickup verification code has expired. Try again after the regeneration limit resets.',410);throw new AppError('A new pickup code can be requested up to 5 times every 15 minutes.',429)}
 const code=String(randomInt(100000,1000000));pickup.otpHash=await bcrypt.hash(code,10);pickup.otpExpiresAt=new Date(now+24*60*60*1000);pickup.otpAttempts=0;pickup.otpLockedAt=undefined
 pickup.otpRegenerationWindowStartedAt=new Date(expiredWindow?now:windowStart);pickup.otpRegenerationCount=expiredWindow?1:(pickup.otpRegenerationCount||0)+1
 await pickup.save();return {verificationCode:code,expiresAt:pickup.otpExpiresAt}
}
export async function listPickups(userId,role){const filter=role==='customer'?{customer:userId}:{dealer:userId};return Pickup.find(filter).populate('listing','title category weightKg pickupAddress city locality').populate('customer','name').populate('dealer','name businessName').sort({scheduledFor:-1})}
export async function updatePickup(id,dealerId,status,input={}){
 const p=await Pickup.findOne({_id:id,dealer:dealerId}).select('+otpHash +otpAttempts +otpLockedAt');if(!p)throw new AppError('Pickup not found.',404)
 if(!transitions[p.status]?.includes(status))throw new AppError('Invalid pickup status transition.',409)
 if(status==='collected'){
  if(!p.otpHash||p.otpExpiresAt<Date.now())throw new AppError('Pickup verification code is invalid or expired.',400)
  if(p.otpLockedAt||p.otpAttempts>=5)throw new AppError('Pickup verification attempts are locked.',429)
  if(!input.otp||!(await bcrypt.compare(input.otp,p.otpHash))){p.otpAttempts+=1;if(p.otpAttempts>=5)p.otpLockedAt=new Date();await p.save();throw new AppError(p.otpLockedAt?'Pickup verification attempts are locked.':'Pickup verification code is invalid or expired.',p.otpLockedAt?429:400)}
  if(!input.actualWeightKg)throw new AppError('Actual collected weight is required.',400);p.actualWeightKg=input.actualWeightKg;p.otpHash=undefined;p.otpExpiresAt=undefined
 }
 p.status=status;p.history.push({status,actor:dealerId,note:input.note});
 if(status==='completed'){
  if(p.transaction)throw new AppError('Transaction already recorded.',409)
  const session=await mongoose.startSession()
  try {
   await session.withTransaction(async()=>{
    const current=await Pickup.findOne({_id:p._id,dealer:dealerId,status:'collected',transaction:null}).session(session).select('+otpHash')
    if(!current)throw new AppError('Pickup was already completed or changed by another request.',409)
    const amount=Math.round(current.actualWeightKg*current.agreedPricePerKg*100)/100
    const [tx]=await Transaction.create([{pickup:current._id,listing:current.listing,quotation:current.quotation,customer:current.customer,dealer:current.dealer,actualWeightKg:current.actualWeightKg,pricePerKg:current.agreedPricePerKg,amount}],{session})
    await awardRewardForTransaction(tx,session)
    await Scrap.updateOne({_id:current.listing,status:'accepted'},{$set:{status:'completed'}},{session})
    current.transaction=tx._id;current.status='completed';current.history.push({status:'completed',actor:dealerId,note:input.note});await current.save({session})
   })
   return await Pickup.findById(p._id)
  } catch(error) {
   if(error instanceof AppError)throw error
   if(error.code===11000)throw new AppError('Pickup transaction already exists.',409)
   throw error
  } finally {await session.endSession()}
 }
 await p.save();return p
}
export async function cancelPickup(id,customerId){const p=await Pickup.findOne({_id:id,customer:customerId}).select('+otpHash');if(!p)throw new AppError('Pickup not found.',404);if(!transitions[p.status]?.includes('cancelled'))throw new AppError('Pickup can no longer be cancelled.',409);p.status='cancelled';p.otpHash=undefined;p.otpExpiresAt=undefined;p.history.push({status:'cancelled',actor:customerId,note:'Cancelled by customer.'});await p.save();return p}
export async function transactionHistory(id,role){return Transaction.find(role==='customer'?{customer:id}:{dealer:id}).populate('listing','title category').populate('dealer','name businessName').sort({createdAt:-1})}
