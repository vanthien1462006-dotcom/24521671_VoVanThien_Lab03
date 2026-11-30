import { useEffect } from 'react'
import { resolveModelContext, registerToolWithLifecycle } from './modelContextTools.js'

export function searchEvidenceClips(clips, player = '') {
  if (!Array.isArray(clips) || typeof player !== 'string') throw new TypeError('Invalid evidence search input')
  const query = player.trim().toLocaleLowerCase()
  return clips
    .filter((clip) => !query || String(clip.player || '').toLocaleLowerCase().includes(query))
    .slice(0, 20)
    .map(({ _id, title, player: playerName, tag }) => ({ _id, title, player: playerName, tag }))
}

export function useEvidenceMcp(clips) {
  useEffect(() => {
    const modelContext = resolveModelContext()
    if (!modelContext) return undefined
    return registerToolWithLifecycle(modelContext, {
      name: 'searchEvidenceClips',
      description: 'Search the sample evidence archive by player name.',
      inputSchema: {
        type: 'object',
        properties: { player: { type: 'string', description: 'Optional player name filter' } },
      },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: ({ player = '' }) => searchEvidenceClips(clips, player),
    })
  }, [clips])
}
