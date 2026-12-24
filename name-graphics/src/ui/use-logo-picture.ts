/**
 * The pack's logo as a picture the graphic can draw (VNG-7): asked for as the
 * form opens, held as a promise the preview and the file both wait for, so
 * neither is ever drawn without it.
 */

import { useEffect, useState } from 'react'

import { log } from '../../../shared/core/logger'
import { loadPicture } from '../adapters/load-picture'

/** The picture on its way, and whether it is known never to come. */
export interface LogoPicture {
  readonly arriving: Promise<HTMLImageElement>
  readonly hasFailed: boolean
}

/**
 * The logo's picture, loaded once.
 *
 * @param address - Where it is, or null where no style the build offers draws one.
 * @returns The picture, or null where there is none to load.
 */
export function useLogoPicture(address: string | null): LogoPicture | null {
  const [arriving] = useState(() => {
    if (address === null) return null
    const loading = loadPicture(address)
    // Whoever waits for it hears of a failure; a promise React makes and lets go in development has no one.
    loading.catch(() => undefined)
    return loading
  })
  const [hasFailed, setHasFailed] = useState(false)
  useEffect(() => {
    arriving?.catch(() => {
      log.warn('ui', 'the logo did not load', {})
      setHasFailed(true)
    })
  }, [arriving])
  return arriving && { arriving, hasFailed }
}
