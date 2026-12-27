import mongoose from 'mongoose'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'

const scrapImageSchema = new mongoose.Schema({
  url: { type: String, required: true },
  publicId: { type: String, required: true },
}, { _id: false })

const scrapSchema = new mongoose.Schema({
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
  description: { type: String, required: true, trim: true, maxlength: 1500 },
  category: { type: String, required: true, enum: SCRAP_CATEGORIES },
  weightKg: { type: Number, required: true, min: 0.1, max: 100000 },
  images: { type: [scrapImageSchema], default: [] },
  pickupAddress: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  locality: { type: String, required: true, trim: true, maxlength: 100 },
  expectedPrice: { type: Number, min: 0, max: 1000000000 },
  status: { type: String, enum: ['active', 'paused', 'accepted', 'cancelled', 'completed'], default: 'active', required: true },
}, { timestamps: true })

scrapSchema.index({ customer: 1, createdAt: -1 })
scrapSchema.index({ customer: 1, category: 1, status: 1 })

export default mongoose.model('Scrap', scrapSchema)
