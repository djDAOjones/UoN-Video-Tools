/**
 * Loads a picture for a canvas to draw (VNG-7). A canvas draws one still
 * loading, or one that failed, as nothing at all, so whoever draws it waits
 * for this first.
 */

/**
 * Loads a picture.
 *
 * @param address - Where it is.
 * @returns The picture, whole and with a size; rejected where it does not load or is no picture.
 */
export function loadPicture(address: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const picture = new Image()
    const refuse = (): void => reject(new Error('the picture did not load'))
    picture.addEventListener('load', () => (picture.naturalWidth > 0 ? resolve(picture) : refuse()))
    picture.addEventListener('error', refuse)
    picture.src = address
  })
}
