import mongoose from 'mongoose'
const schema=new mongoose.Schema({transactionId:{type:mongoose.Schema.Types.ObjectId,ref:'Transaction',required:true,unique:true},customer:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,index:true},points:{type:Number,required:true,min:0},ruleSnapshot:{ruleId:{type:mongoose.Schema.Types.ObjectId,ref:'RewardRule',required:true},name:{type:String,required:true},pointsPerKg:{type:Number,required:true},actualWeightKg:{type:Number,required:true}}},{timestamps:true})
schema.index({customer:1,createdAt:-1})
export default mongoose.model('RewardTransaction',schema)
