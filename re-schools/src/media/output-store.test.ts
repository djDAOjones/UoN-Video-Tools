import { describe, expect, it } from 'vitest'

import { collectOutput, isOutputName, newOutputName, sweepOutputs, type OutputStore } from './output-store'

/** A stand-in storage: files in a map, names held in a set. */
function fakeStore(files: Map<string, string>, held: Set<string>): OutputStore {
  return {
    names: () => Promise.resolve([...files.keys()]),
    read: (name) => {
      const text = files.get(name)
      return text === undefined ? Promise.reject(new Error('not found')) : Promise.resolve(new Blob([text]))
    },
    remove: (name) => {
      files.delete(name)
      return Promise.resolve()
    },
    hold: (name) => {
      held.add(name)
      return Promise.resolve(() => {
        held.delete(name)
      })
    },
    ifFree: async (name, work) => {
      if (!held.has(name)) await work()
    },
  }
}

const stored = { buffer: null, seconds: 1, width: 1920, height: 1080 }

describe('newOutputName', () => {
  it('names every video’s file differently, each as one of the tool’s', () => {
    const first = newOutputName()
    const second = newOutputName()
    expect(first).not.toBe(second)
    expect(isOutputName(first)).toBe(true)
    expect(isOutputName('re-schools-video.mp4')).toBe(true)
    expect(isOutputName('someone-elses.mp4')).toBe(false)
    // Only names the tool itself writes: the storage is shared across the site.
    expect(isOutputName('re-schools-video-archive.mp4')).toBe(false)
    expect(isOutputName('re-schools-video-00000000-0000-0000-0000-000000000000.mp4')).toBe(false)
    expect(isOutputName('re-schools-video-6a051523-bbd3-4387-b0fc-86809ab2a799.mp4')).toBe(true)
    expect(isOutputName(`${first}.part`)).toBe(false)
  })
})

describe('collectOutput', () => {
  it('gives each of two jobs its own video, however late the first is collected', async () => {
    const files = new Map<string, string>()
    const store = fakeStore(files, new Set())
    const tabA = newOutputName()
    const tabB = newOutputName()
    files.set(tabA, 'interview A')
    // Tab B finishes after A's worker reported and before A collects.
    files.set(tabB, 'interview B')
    expect(await (await collectOutput(store, tabA, stored)).text()).toBe('interview A')
    expect(await (await collectOutput(store, tabB, stored)).text()).toBe('interview B')
  })

  it('takes the video from the worker’s memory where storage was refused', async () => {
    const buffer = new TextEncoder().encode('in memory').buffer
    expect(await (await collectOutput(null, newOutputName(), { ...stored, buffer })).text()).toBe('in memory')
    expect(await (await collectOutput(null, null, { ...stored, buffer })).text()).toBe('in memory')
    await expect(collectOutput(null, newOutputName(), stored)).rejects.toThrow('storage')
  })
})

describe('sweepOutputs', () => {
  it('removes videos no page holds, and nothing else', async () => {
    const mine = newOutputName()
    const leftBehind = newOutputName()
    const files = new Map([
      [mine, 'shown in another tab'],
      [leftBehind, 'from a closed tab'],
      ['re-schools-video.mp4', 'from the first build'],
      ['another-tools-file.bin', 'not ours'],
      ['re-schools-video-archive.mp4', 'not ours either'],
      ['re-schools-video-00000000-0000-0000-0000-000000000000.mp4', 'a name the tool cannot make'],
    ])
    const held = new Set<string>()
    const store = fakeStore(files, held)
    const release = await store.hold(mine)
    await sweepOutputs(store)
    const notOurs = ['another-tools-file.bin', 're-schools-video-archive.mp4', 're-schools-video-00000000-0000-0000-0000-000000000000.mp4']
    expect([...files.keys()]).toEqual([mine, ...notOurs])
    release()
    await sweepOutputs(store)
    expect([...files.keys()]).toEqual(notOurs)
  })
})
