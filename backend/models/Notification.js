import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['quotation_received', 'quotation_accepted', 'quotation_rejected'], required: true },
  message: { type: String, required: true, maxlength: 300 },
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Scrap', required: true },
  quotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation', required: true },
  readAt: { type: Date, default: null },
}, { timestamps: true })

export default mongoose.model('Notification', notificationSchema)
