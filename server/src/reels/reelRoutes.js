import { Router } from 'express'
import mongoose from 'mongoose'
import { EvidenceReel } from './EvidenceReel.js'

export function createReelRouter({ ReelModel = EvidenceReel } = {}) {
  const router = Router()

  router.get('/', async (_request, response) => {
    const reels = await ReelModel.find().sort({ createdAt: -1 }).lean()
    response.json(reels)
  })

  router.patch('/:id/endorse', async (request, response, next) => {
    try {
      if (!mongoose.isValidObjectId(request.params.id)) {
        return response.status(400).json({ error: 'Invalid reel id' })
      }
      const updated = await ReelModel.findByIdAndUpdate(
        request.params.id,
        { $inc: { endorsements: 1 } },
        { new: true, runValidators: true },
      )
      if (!updated) return response.status(404).json({ error: 'Reel not found' })
      return response.json(updated)
    } catch (error) {
      return next(error)
    }
  })

  return router
}
