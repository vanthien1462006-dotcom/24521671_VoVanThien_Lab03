import { Router } from 'express'
import mongoose from 'mongoose'
import { EvidenceReel } from './EvidenceReel.js'
import { AppealSignature } from './AppealSignature.js'
import { computeVoterHash } from './voterHash.js'
import { verifyFirebaseToken } from '../middleware/verifyFirebaseToken.js'

const DUPLICATE_KEY = 11000

/**
 * Reel routes. The endorsement handler is mounted twice, at `PATCH /:id/endorse` and
 * `POST /:id/signatures`, and always runs behind the Firebase token guard.
 * @param {{ ReelModel?: object, SignatureModel?: object, verifyToken?: import('express').RequestHandler }} [options]
 */
export function createReelRouter({
  ReelModel = EvidenceReel,
  SignatureModel = AppealSignature,
  verifyToken = verifyFirebaseToken,
} = {}) {
  const router = Router()

  // Best effort: the signature must not outlive a failed increment, or a retry would get a false 409.
  async function removeSignature(signature) {
    try {
      await SignatureModel.deleteOne({ _id: signature._id })
    } catch {
      // The original failure is what the caller must see.
    }
  }

  async function endorse(request, response, next) {
    try {
      const { id } = request.params
      if (!mongoose.isValidObjectId(id)) {
        return response.status(400).json({ error: 'Invalid reel id' })
      }
      if (!(await ReelModel.exists({ _id: id }))) {
        return response.status(404).json({ error: 'Reel not found' })
      }

      const voterHash = computeVoterHash(request.ip, request.user.uid)
      let signature
      try {
        signature = await SignatureModel.create({ reelId: id, voterHash })
      } catch (error) {
        if (error?.code === DUPLICATE_KEY) return response.status(409).json({ error: 'Already endorsed' })
        throw error
      }

      let updated
      try {
        updated = await ReelModel.findByIdAndUpdate(
          id,
          { $inc: { endorsements: 1 } },
          { new: true, runValidators: true },
        )
      } catch (error) {
        await removeSignature(signature)
        throw error
      }
      if (!updated) {
        await removeSignature(signature)
        return response.status(404).json({ error: 'Reel not found' })
      }
      return response.json(updated)
    } catch (error) {
      return next(error)
    }
  }

  router.get('/', async (_request, response) => {
    const reels = await ReelModel.find().sort({ createdAt: -1 }).lean()
    response.json(reels)
  })

  router.patch('/:id/endorse', verifyToken, endorse)
  router.post('/:id/signatures', verifyToken, endorse)

  return router
}
