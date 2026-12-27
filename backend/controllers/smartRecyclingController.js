import asyncHandler from '../utils/asyncHandler.js'
import ScrapPrice from '../models/ScrapPrice.js'
import RewardRule from '../models/RewardRule.js'
import User from '../models/User.js'
import { estimatePrice, recommendDealers, customerRewards } from '../services/smartRecyclingService.js'
export const estimate=asyncHandler(async(req,res)=>res.json({success:true,data:await estimatePrice(req.body)}))
export const recommend=asyncHandler(async(req,res)=>res.json({success:true,data:{recommendations:await recommendDealers(req.body)}}))
export const myRewards=asyncHandler(async(req,res)=>res.json({success:true,data:await customerRewards(req.auth.id)}))
export const updateDealerProfile=asyncHandler(async(req,res)=>{const profile={acceptedCategories:req.body.acceptedCategories,available:req.body.available,city:req.body.city||undefined,locality:req.body.locality||undefined,coordinates:req.body.coordinates?{type:'Point',coordinates:[req.body.coordinates.longitude,req.body.coordinates.latitude]}:undefined};const user=await User.findOneAndUpdate({_id:req.auth.id,role:'dealer'},{$set:{dealerProfile:profile}},{new:true,runValidators:true}).select('name businessName dealerProfile');res.json({success:true,data:{dealer:user}})})
export const listPrices=asyncHandler(async(_req,res)=>res.json({success:true,data:{prices:await ScrapPrice.find().sort({category:1,effectiveFrom:-1})}}))
export const createPrice=asyncHandler(async(req,res)=>res.status(201).json({success:true,data:{price:await ScrapPrice.create({...req.body,createdBy:req.auth.id,updatedBy:req.auth.id})}}))
export const updatePrice=asyncHandler(async(req,res)=>{const price=await ScrapPrice.findByIdAndUpdate(req.params.id,{...req.body,updatedBy:req.auth.id},{new:true,runValidators:true});if(!price)return res.status(404).json({success:false,error:{message:'Price not found.'}});res.json({success:true,data:{price}})})
export const deletePrice=asyncHandler(async(req,res)=>{const price=await ScrapPrice.findByIdAndUpdate(req.params.id,{active:false,updatedBy:req.auth.id},{new:true});if(!price)return res.status(404).json({success:false,error:{message:'Price not found.'}});res.json({success:true,data:{price}})})
export const listRules=asyncHandler(async(_req,res)=>res.json({success:true,data:{rules:await RewardRule.find().sort({effectiveFrom:-1})}}))
export const createRule=asyncHandler(async(req,res)=>res.status(201).json({success:true,data:{rule:await RewardRule.create({...req.body,createdBy:req.auth.id,updatedBy:req.auth.id})}}))
export const updateRule=asyncHandler(async(req,res)=>{const rule=await RewardRule.findByIdAndUpdate(req.params.id,{...req.body,updatedBy:req.auth.id},{new:true,runValidators:true});if(!rule)return res.status(404).json({success:false,error:{message:'Reward rule not found.'}});res.json({success:true,data:{rule}})})
export const deleteRule=asyncHandler(async(req,res)=>{const rule=await RewardRule.findByIdAndUpdate(req.params.id,{active:false,updatedBy:req.auth.id},{new:true});if(!rule)return res.status(404).json({success:false,error:{message:'Reward rule not found.'}});res.json({success:true,data:{rule}})})
