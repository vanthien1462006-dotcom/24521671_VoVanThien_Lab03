import mongoose from 'mongoose'

// One document per (reel, voter). The unique compound index is what makes an endorsement idempotent:
// a second insert for the same pair fails with duplicate key error code 11000.
const appealSignatureSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, required: true },
    voterHash: { type: String, required: true, match: /^[0-9a-f]{64}$/ },
  },
  { timestamps: true, strict: 'throw' },
)

appealSignatureSchema.index({ reelId: 1, voterHash: 1 }, { unique: true })

export const AppealSignature =
  mongoose.models.AppealSignature || mongoose.model('AppealSignature', appealSignatureSchema)
export { appealSignatureSchema }
