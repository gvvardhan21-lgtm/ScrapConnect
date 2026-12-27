import mongoose from 'mongoose'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'
const localitySchema = new mongoose.Schema({ city:{type:String,required:true,trim:true}, locality:{type:String,required:true,trim:true}, minimumPerKg:{type:Number,required:true,min:0}, maximumPerKg:{type:Number,required:true,min:0} },{_id:false})
const schema = new mongoose.Schema({ category:{type:String,required:true,enum:SCRAP_CATEGORIES,index:true}, minimumPerKg:{type:Number,required:true,min:0}, maximumPerKg:{type:Number,required:true,min:0}, qualityMultipliers:{type:Map,of:{type:Number,min:0},default:{}}, localityRates:{type:[localitySchema],default:[]}, active:{type:Boolean,default:true,index:true}, effectiveFrom:{type:Date,required:true,default:Date.now}, createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}, updatedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true} },{timestamps:true})
schema.pre('validate', function(){ if(this.minimumPerKg>this.maximumPerKg)this.invalidate('minimumPerKg','Minimum cannot exceed maximum.'); for(const r of this.localityRates||[]) if(r.minimumPerKg>r.maximumPerKg)this.invalidate('localityRates','Locality minimum cannot exceed maximum.') })
schema.index({category:1,active:1,effectiveFrom:-1})
export default mongoose.model('ScrapPrice',schema)
