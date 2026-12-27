import mongoose from 'mongoose'
const schema=new mongoose.Schema({name:{type:String,required:true,trim:true,maxlength:100},pointsPerKg:{type:Number,required:true,min:0},active:{type:Boolean,default:true,index:true},effectiveFrom:{type:Date,required:true,default:Date.now},createdBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},updatedBy:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true}},{timestamps:true})
export default mongoose.model('RewardRule',schema)
