import mongoose from 'mongoose'

const quotationSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Scrap', required: true, index: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  dealer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  pricePerKg: { type: Number, required: true, min: 0.01, max: 1000000 },
  estimatedTotalPrice: { type: Number, required: true, min: 0.01, max: 1000000000 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  validUntil: { type: Date, required: true },
  status: { type: String, enum: ['active', 'accepted', 'rejected', 'withdrawn', 'closed'], default: 'active', required: true },
}, { timestamps: true })

// A dealer may have only one active quotation for a listing. Withdrawn/rejected offers free the slot.
quotationSchema.index({ listing: 1, dealer: 1 }, { unique: true, partialFilterExpression: { status: 'active' } })
quotationSchema.index({ customer: 1, createdAt: -1 })

export default mongoose.model('Quotation', quotationSchema)
