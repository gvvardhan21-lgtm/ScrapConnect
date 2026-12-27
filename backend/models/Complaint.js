import mongoose from 'mongoose'

const resolutionNoteSchema = new mongoose.Schema({
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  note: { type: String, required: true, trim: true, maxlength: 1000 },
  at: { type: Date, default: Date.now, required: true },
}, { _id: false })

const complaintSchema = new mongoose.Schema({
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  submittedByRole: { type: String, enum: ['customer', 'dealer'], required: true },
  subject: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
  description: { type: String, required: true, trim: true, minlength: 20, maxlength: 3000 },
  relatedListing: { type: mongoose.Schema.Types.ObjectId, ref: 'Scrap' },
  relatedTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },
  status: { type: String, enum: ['open', 'in_review', 'resolved', 'rejected'], default: 'open', required: true, index: true },
  priority: { type: String, enum: ['low', 'normal', 'high'], default: 'normal', required: true, index: true },
  resolutionNotes: { type: [resolutionNoteSchema], default: [] },
  resolvedAt: { type: Date },
  lastReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true })

complaintSchema.index({ status: 1, priority: -1, createdAt: -1 })
complaintSchema.index({ submittedBy: 1, createdAt: -1 })

export default mongoose.model('Complaint', complaintSchema)
