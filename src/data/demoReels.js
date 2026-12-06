// Synthetic interface samples only. Player tags are filter labels; no number below was measured
// from a real match, and nothing here describes a verified event.
const sampleVideoUrl = '/videos/lab5-demo.mp4'
const sampleSummary = 'Synthetic UI sample only. No verified match telemetry.'

function sampleReel(number, playerTag, stage, fps, verticalRecoilDeg, syncOffsetMs) {
  return Object.freeze({
    _id: `demo-reel-${String(number).padStart(2, '0')}`,
    title: `Sample Reel ${String(number).padStart(2, '0')}`,
    videoUrl: sampleVideoUrl,
    playerTag,
    stage,
    telemetry: Object.freeze({ fps, verticalRecoilDeg, syncOffsetMs, summary: sampleSummary }),
    endorsements: 0,
  })
}

export const demoReels = Object.freeze([
  sampleReel(1, 'himass', 'qualifier', 60.0, 14.2, 0),
  sampleReel(2, 'tanvuu', 'qualifier', 59.6, 13.8, 12),
  sampleReel(3, 'himass', 'group-stage', 57.2, 15.1, 38),
  sampleReel(4, 'tanvuu', 'group-stage', 55.4, 14.9, 41),
  sampleReel(5, 'himass', 'finals', 52.8, 16.3, 96),
  sampleReel(6, 'tanvuu', 'finals', 60.0, 13.5, 3),
])
