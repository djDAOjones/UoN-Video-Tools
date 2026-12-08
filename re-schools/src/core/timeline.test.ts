import { describe, expect, it } from 'vitest'

import { TIMING } from '../config/timing'
import { buildTimeline } from './timeline'

describe('buildTimeline', () => {
  it('lays the card, the recording and both ending cards end to end', () => {
    const timeline = buildTimeline({ hasTitleCard: true, recordingSeconds: 300, hasPartnerCard: true, hasUonCard: true, frameRate: 25 })
    const cardSeconds = Math.round(TIMING.cardSeconds * 25) / 25
    expect(timeline.recordingStartSeconds).toBeCloseTo(cardSeconds, 9)
    expect(timeline.recordingEndSeconds).toBeCloseTo(cardSeconds + 300, 9)
    expect(timeline.revealSeconds).toBe(TIMING.revealSeconds)
    expect(timeline.endingScenes.map((scene) => scene.kind)).toEqual(['partners', 'uon'])
    const [partners, uon] = timeline.endingScenes
    expect(partners?.startSeconds).toBeCloseTo(timeline.recordingEndSeconds - TIMING.dissolveSeconds, 9)
    expect(partners?.endSeconds).toBeCloseTo(timeline.recordingEndSeconds + TIMING.partnerCardSeconds, 9)
    expect(uon?.startSeconds).toBeCloseTo(partners?.endSeconds ?? Number.NaN, 9)
    expect(uon?.fadeInSeconds).toBe(TIMING.crossfadeSeconds)
    expect(timeline.totalSeconds).toBeCloseTo(timeline.recordingEndSeconds + TIMING.partnerCardSeconds + TIMING.uonCardSeconds, 9)
  })

  it('is the recording alone with nothing chosen', () => {
    const timeline = buildTimeline({ hasTitleCard: false, recordingSeconds: 12.5, hasPartnerCard: false, hasUonCard: false, frameRate: 30 })
    expect(timeline).toEqual({ recordingStartSeconds: 0, recordingEndSeconds: 12.5, revealSeconds: 0, endingScenes: [], totalSeconds: 12.5 })
  })

  it('starts the recording on a frame, at any rate', () => {
    const rate = 30000 / 1001
    const timeline = buildTimeline({ hasTitleCard: true, recordingSeconds: 10, hasPartnerCard: false, hasUonCard: true, frameRate: rate })
    expect(timeline.recordingStartSeconds * rate).toBeCloseTo(Math.round(TIMING.cardSeconds * rate), 6)
    expect(timeline.endingScenes[0]?.kind).toBe('uon')
  })

  it('gives a short recording no more than half to each transition', () => {
    const timeline = buildTimeline({ hasTitleCard: true, recordingSeconds: 1, hasPartnerCard: true, hasUonCard: false, frameRate: 25 })
    expect(timeline.revealSeconds).toBe(0.5)
    expect(timeline.endingScenes[0]?.fadeInSeconds).toBe(0.5)
  })
})
