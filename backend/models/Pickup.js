import mongoose from 'mongoose'

const eventSchema = new mongoose.Schema({ status: { type: String, required: true }, actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, note: { type: String, maxlength: 300 }, at: { type: Date, default: Date.now } }, { _id: false })
const pickupSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Scrap', required: true, unique: true },
  quotation: { type: mongoose.Schema.Types.ObjectId, ref: 'Quotation', required: true, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  scheduledFor: { type: Date, required: true }, status: { type: String, enum: ['requested','confirmed','assigned','pickup scheduled','collected','completed','cancelled'], default: 'requested', required: true },
  otpHash: { type: String, select: false }, otpExpiresAt: Date, otpAttempts: { type: Number, default: 0, select: false }, otpLockedAt: { type: Date, select: false }, otpRegenerationCount: { type: Number, default: 0, select: false }, otpRegenerationWindowStartedAt: { type: Date, select: false }, actualWeightKg: { type: Number, min: 0.1 }, agreedPricePerKg: { type: Number, required: true }, transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },
  history: { type: [eventSchema], default: [] },
}, {
  timestamps: true,
  toJSON: {
    transform(_doc, ret) {
      delete ret.otpHash
      delete ret.otpAttempts
      delete ret.otpLockedAt
      delete ret.otpRegenerationCount
      delete ret.otpRegenerationWindowStartedAt
      delete ret.__v
      return ret
    },
  },
})
export default mongoose.model('Pickup', pickupSchema)
