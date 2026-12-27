import asyncHandler from '../utils/asyncHandler.js'
import AppError from '../utils/AppError.js'
import { cancelPickup, listPickups, regeneratePickupCode, schedulePickup, transactionHistory, updatePickup } from '../services/pickupService.js'
export const createPickup=asyncHandler(async(req,res)=>{const result=await schedulePickup(req.validatedParams.quotationId,req.auth.id,req.body.scheduledFor);const data={pickup:result.pickup};if(process.env.NODE_ENV!=='production')data.verificationCode=result.verificationCode;res.status(201).json({success:true,message:'Pickup requested.',data})})
export const myPickups=asyncHandler(async(req,res)=>res.json({success:true,data:{pickups:await listPickups(req.auth.id,req.auth.role)}}))
export const pickupVerificationCode=asyncHandler(async(req,res)=>res.json({success:true,data:await regeneratePickupCode(req.validatedParams.pickupId,req.auth.id)}))
export const patchPickup=asyncHandler(async(req,res)=>{const p=await updatePickup(req.validatedParams.pickupId,req.auth.id,req.body.status,req.body);res.json({success:true,data:{pickup:p}})})
export const cancel=asyncHandler(async(req,res)=>res.json({success:true,data:{pickup:await cancelPickup(req.validatedParams.pickupId,req.auth.id)}}))
export const transactions=asyncHandler(async(req,res)=>res.json({success:true,data:{transactions:await transactionHistory(req.auth.id,req.auth.role)}}))
export const validatePickupQuery=(req,res,next)=>{try{req.validatedParams={pickupId:req.params.pickupId};if(!/^[a-f\d]{24}$/i.test(req.params.pickupId))throw Error();next()}catch{next(new AppError('Invalid pickup ID.',400))}}
