import mongoose from 'mongoose'

const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    videoUrl: {
      type: String,
      required: true,
      validate: {
        validator: (value) => /^https?:\/\//i.test(value),
        message: 'videoUrl must use http or https',
      },
    },
    telemetry: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      default: undefined,
    },
    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, strict: 'throw' },
)

evidenceReelSchema.index({ createdAt: -1 })

export const EvidenceReel = mongoose.models.EvidenceReel || mongoose.model('EvidenceReel', evidenceReelSchema)
export { evidenceReelSchema }
