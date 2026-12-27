import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { SCRAP_CATEGORIES } from '../constants/scrapCategories.js'

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  businessName: { type: String, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  phone: { type: String, trim: true, maxlength: 25 },
  role: { type: String, required: true, enum: ['customer', 'dealer', 'admin'], immutable: true },
  verificationStatus: { type: String, enum: ['not-required', 'pending', 'verified', 'rejected'], default: 'not-required' },
  verificationReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  verificationReviewedAt: { type: Date },
  verificationRejectionReason: { type: String, trim: true, maxlength: 300 },
  dealerProfile: {
    acceptedCategories: [{ type: String, enum: SCRAP_CATEGORIES }],
    available: { type: Boolean, default: true }, city: { type: String, trim: true, maxlength: 100 }, locality: { type: String, trim: true, maxlength: 100 },
    coordinates: { type: { type: String, enum: ['Point'] }, coordinates: { type: [Number], validate: { validator: (v) => !v?.length || (v.length === 2 && v.every(Number.isFinite) && v[0] >= -180 && v[0] <= 180 && v[1] >= -90 && v[1] <= 90), message: 'Coordinates must be [longitude, latitude].' } } },
  },
  tokenVersion: { type: Number, default: 0, select: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true, toJSON: { transform(_doc, ret) { delete ret.password; delete ret.tokenVersion; delete ret.__v; return ret } } })

userSchema.pre('save', async function hashPassword() {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12)
})
userSchema.index({ 'dealerProfile.coordinates': '2dsphere' }, { partialFilterExpression: { role: 'dealer', 'dealerProfile.coordinates.type': 'Point' } })
userSchema.index({ role: 1, verificationStatus: 1, createdAt: -1 })

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password)
}

export default mongoose.model('User', userSchema)
