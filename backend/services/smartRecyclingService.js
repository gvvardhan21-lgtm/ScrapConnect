import mongoose from 'mongoose'
import ScrapPrice from '../models/ScrapPrice.js'
import RewardRule from '../models/RewardRule.js'
import RewardTransaction from '../models/RewardTransaction.js'
import User from '../models/User.js'
import AppError from '../utils/AppError.js'

export async function estimatePrice({category,weightKg,quality='standard',city,locality}) {
  const rate=await ScrapPrice.findOne({category,active:true,effectiveFrom:{$lte:new Date()}}).sort({effectiveFrom:-1,updatedAt:-1})
  if(!rate)return {available:false,message:'No administrator-managed indicative price is available for this category.',category,weightKg}
  return calculateEstimate(rate,{category,weightKg,quality,city,locality})
}
export function calculateEstimate(rate,{category,weightKg,quality='standard',city,locality}) {
  const local=(city&&locality)?rate.localityRates.find(x=>x.city.toLowerCase()===city.toLowerCase()&&x.locality.toLowerCase()===locality.toLowerCase()):null
  const multiplier=rate.qualityMultipliers?.get?.(quality) ?? rate.qualityMultipliers?.[quality] ?? 1
  const minimumPerKg=(local?.minimumPerKg ?? rate.minimumPerKg)*multiplier, maximumPerKg=(local?.maximumPerKg ?? rate.maximumPerKg)*multiplier
  return {available:true,category,weightKg,quality,multiplier,rateSource:local?'locality':'base',estimate:{minimum:Math.round(minimumPerKg*weightKg*100)/100,maximum:Math.round(maximumPerKg*weightKg*100)/100,midpoint:Math.round((minimumPerKg+maximumPerKg)*weightKg*50)/100},message:'Indicative estimate only; not a guaranteed market price or dealer offer.'}
}

export async function recommendDealers({category,city,locality,latitude,longitude,limit=10}) {
  const dealers=await User.find({role:'dealer',isActive:true,verificationStatus:'verified','dealerProfile.available':true,'dealerProfile.acceptedCategories':category}).select('name businessName dealerProfile').lean()
  const results=dealers.map(d=>{const p=d.dealerProfile||{}, reasons=['Accepts this scrap category','Currently marked available'];let distanceKm=null,score=50
    if(city&&p.city?.toLowerCase()===city.toLowerCase()){score+=20;reasons.push('City match')}
    if(locality&&p.locality?.toLowerCase()===locality.toLowerCase()){score+=20;reasons.push('Locality match')}
    const c=p.coordinates?.coordinates
    if(Number.isFinite(latitude)&&Number.isFinite(longitude)&&c?.length===2){const [lon,lat]=c;const rad=x=>x*Math.PI/180;const a=Math.sin(rad(lat-latitude)/2)**2+Math.cos(rad(latitude))*Math.cos(rad(lat))*Math.sin(rad(lon-longitude)/2)**2;distanceKm=6371*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));score+=Math.max(0,30-distanceKm/2);reasons.push(`Approximately ${distanceKm.toFixed(1)} km away`)}else reasons.push('Distance unavailable (coordinates missing)')
    reasons.push('Rating not included: dealer ratings are not stored in this project')
    return {dealer:{id:d._id,name:d.businessName||d.name,city:p.city||null,locality:p.locality||null,acceptedCategories:p.acceptedCategories||[],available:Boolean(p.available)},distanceKm:distanceKm===null?null:Number(distanceKm.toFixed(2)),score:Number(score.toFixed(2)),reasons}
  }).sort((a,b)=>b.score-a.score).slice(0,limit)
  return results
}

export async function customerRewards(customerId){const history=await RewardTransaction.find({customer:customerId}).populate({path:'transactionId',select:'listing actualWeightKg amount createdAt',populate:{path:'listing',select:'title category'}}).sort({createdAt:-1}).lean();return {totalPoints:history.reduce((sum,x)=>sum+x.points,0),transactions:history}}
export async function awardRewardForTransaction(transaction,session){
  const rule=await RewardRule.findOne({active:true,effectiveFrom:{$lte:new Date()}}).sort({effectiveFrom:-1,createdAt:-1}).session(session)
  if(!rule)return null
  const points=Math.floor(transaction.actualWeightKg*rule.pointsPerKg)
  if(points<=0)return null
  const [reward]=await RewardTransaction.create([{transactionId:transaction._id,customer:transaction.customer,points,ruleSnapshot:{ruleId:rule._id,name:rule.name,pointsPerKg:rule.pointsPerKg,actualWeightKg:transaction.actualWeightKg}}],{session})
  return reward
}

export function validateObjectId(id){if(!mongoose.isValidObjectId(id))throw new AppError('Invalid ID.',400)}
