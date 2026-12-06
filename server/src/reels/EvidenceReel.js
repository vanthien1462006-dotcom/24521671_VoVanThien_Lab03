import mongoose from 'mongoose'

// All telemetry in this project is labelled sample data, not verified match telemetry.
const telemetrySchema = new mongoose.Schema(
  {
    fps: { type: Number, required: true, min: 0 },
    verticalRecoilDeg: { type: Number, required: true },
    syncOffsetMs: { type: Number, required: true, default: 0 },
    summary: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false, strict: 'throw' },
)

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
    telemetry: { type: telemetrySchema, required: true },
    playerTag: { type: String, enum: ['himass', 'tanvuu'] },
    stage: { type: String, trim: true, lowercase: true, match: /^[a-z0-9-]{1,40}$/ },
    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true, strict: 'throw' },
)

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 })

export const EvidenceReel = mongoose.models.EvidenceReel || mongoose.model('EvidenceReel', evidenceReelSchema)
export { evidenceReelSchema }
