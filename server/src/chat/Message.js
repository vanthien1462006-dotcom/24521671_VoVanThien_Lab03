import mongoose from 'mongoose'

const messageSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, trim: true, lowercase: true, maxlength: 40, match: /^[a-z0-9-]+$/ },
    senderUid: { type: String, required: true, trim: true },
    senderName: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, required: true, enum: ['member', 'support'] },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, strict: 'throw' },
)

messageSchema.index({ roomId: 1, createdAt: 1 })

export const Message = mongoose.models.Message || mongoose.model('Message', messageSchema)
export { messageSchema }
