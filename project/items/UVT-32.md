# UVT-32 — The sound: the Finisher's 12 general sound files and its output check in shared/core/

## Intent

The sound code is general, so it gets one home. The Finisher makes the
same sound after the move as before it.

## Acceptance criteria

- The files the map lists under "Sound", but for `finisher/src/audio/warnings.ts`, and `finisher/src/media/output-verification.ts` are in shared/core/.
- `biquad.ts`, `kweighting.ts` and `loudness.ts` arrive byte for byte. `truepeak.ts` arrives with one change, its clipping level a required argument, since its import of the Finisher's settings cannot come with it.
- Every setting the map names is a required argument, with no default in `shared/`.
- The general test cases move with the files, on values of their own; the cases that prove the Finisher's numbers stay in the Finisher.
- The same signals give identical numbers before and after, and the EBU harness passes on the shared files, never weakened.
- The owner has landed the rules' new line for the three protected files' paths, prepared here.
- It lands after the owner lands the signed wording (wish PLAN-20.4), back to back with the Finisher's switch, VH-250's step 4.

## Now

Updated: 2026-12-24

Next step: VH-250's step 4, the Finisher's switch to these files, after the owner lands the rules' line on `owner-UVT-32-1`. The files reach `main` with the signed wording or after it.

Open question: None.

## Context and sources

- [The engine's map](UVT-29.md): each file's settings, tests and place
- [The decisions](../decisions.md): UVT-29, PLAN-20
- [The shared folder's rules](../../shared/README.md)

## What VH-250's step 4 passes

| Shared | The Finisher passes |
| --- | --- |
| `new TruePeakDetector(channelCount, level)`, `new AudioAnalyser({ …, clippingDbtp })` | `WARNING_THRESHOLDS.clippingDbtp`, through two wrappers in `finisher/src/audio/`: the EBU harness builds both without it |
| `new AudioChain({ …, highPassHz, compressor, limiter })` | `HIGH_PASS_HZ`, `COMPRESSOR`, `{ ...LIMITER, ceilingDbtp: limiterCeilingDbtp }`; the old optional `limiterCeilingDbtp` is gone. Where none was given, as in the tests, `LIMITER` unchanged: spreading an undefined ceiling would lose the standing one |
| `buildGainEnvelope(input, settings)` | `MACRO_LEVEL` |
| `solveChainGainDb(measure, targetLufs, settings)` | `TARGET_INTEGRATED_LUFS`, `GAIN_SOLVE` |
| `new DecodeDamageGate(aboveDbfs)` | `DECODE_DAMAGE.aboveDbfs` |
| `verifyOutputAudio(measurement, target, toleranceLu)` | `{ integratedLufs: TARGET_INTEGRATED_LUFS, ceilingDbtp: TRUE_PEAK_CEILING_DBTP }`, then `INTEGRATED_TOLERANCE_LU` or `PEAK_RESCUE.loudnessToleranceLu` |
| `peakRescueTrimDb(measurement, target, settings, alreadyTrimmedDb)` | the same target, `PEAK_RESCUE` |

The compressor is `new Compressor(sampleRate, settings)` and the limiter `new TruePeakLimiter(sampleRate, channelCount, settings)`, where a tool builds either alone. `finisher/src/media/audio-plan-bite.test.ts`, lines 51 to 57 and 189 to 195, wraps the chain and reads the retired `limiterCeilingDbtp`: it must read `limiter.ceilingDbtp`.

## What step 4 keeps in the Finisher's tests

The shared tests pass values of their own, so they cannot notice a change to the Finisher's. Each of these stays there, through `finisher/src/config/audio.ts`:

| Setting | The case that proves it |
| --- | --- |
| `HIGH_PASS_HZ` | `highpass.test.ts`, −3 dB at 60 Hz |
| `COMPRESSOR` | `compressor.test.ts`, quiet material alone and 2:1 above −18 dBFS |
| `MACRO_LEVEL` | `macrolevel.test.ts`, nothing at or below 9 LU, no faster than 1 dB a second, the clamp and the pause freeze |
| `GAIN_SOLVE`, `TARGET_INTEGRATED_LUFS` | `chain.test.ts`, criterion 2 on its seven recordings and VH-106's |
| `LIMITER`, `TRUE_PEAK_CEILING_DBTP` | `limiter.test.ts`, the working ceiling below the published one; `chain.test.ts`, the standing ceiling |
| `DECODE_DAMAGE` | `decode-damage.test.ts`, a hot recording left alone and the measurement healed |
| the output check's | `output-verification.test.ts`, the contract's boundaries and the largest trim |
| `WARNING_THRESHOLDS.clippingDbtp` | `warnings.test.ts`, "the configured numbers are the ones in use", through the detector's wrapper; the analyser's wrapper needs the same case |

`chain.test.ts` also keeps criterion 4's consistent recording and its two drifting ones of 120 s. The signals' helper is `shared/core/audio/test/signals.ts`, the Finisher's bytes; `warnings.test.ts` uses it too, and its knee-width case builds the compressor alone: read the width off a built `AudioChain`, or it only compares the setting with itself.

## Notes

- 2026-12-24 — Filed by UVT-29, with its ID from the sprint's lead.
- 2026-12-24 — The comparison: eight signals through the old files and the new, 98 results, 55,956,090 numbers, one hash on both sides; 30 settings moved in turn, each noticed. Script and output are with the sprint's notes, outside the repository.
- 2026-12-24 — The EBU harness was pointed at the shared files with Vitest's cache off: with it on, a second run answered from the cache and never showed which files it had read.
- 2026-12-24 — Until step 4 the harness in the gate reads the Finisher's copies, so a change here before then would pass it unseen.
- 2026-12-24 — The sound tests run in four gates, the root's and each tool's: about two seconds each on a quiet Mac.
