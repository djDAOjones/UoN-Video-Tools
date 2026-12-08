/**
 * What the page and the render worker say to each other (UVT-12). The page
 * sends one job; the worker answers with progress, then with the finished
 * video or an error.
 */

/** A video to make: what the user chose, apart from the files. */
export interface RenderSpec {
  /** Whether the title card opens the video. */
  readonly hasTitleCard: boolean
  readonly title: string
  readonly subtitle: string
  /** The part of the recording kept, in seconds of the recording. */
  readonly trimStartSeconds: number
  readonly trimEndSeconds: number
  /** Whether the project's logo heads the partners' card. */
  readonly projectLogoOnEnding: boolean
  /** Whether the University's card closes the video. */
  readonly hasUonCard: boolean
}

/** The pictures a job draws with; null where the user left one off. */
export interface RenderArt {
  readonly illustration: ImageBitmap | null
  readonly projectLogo: ImageBitmap
  /** The partners chosen, in the order drawn; none for a video with no partners. */
  readonly partnerLogos: readonly ImageBitmap[]
  readonly uonLogo: ImageBitmap
}

/** The files a job needs besides the recording: the card's two faces, and the music chosen. */
export interface RenderFiles {
  readonly fontLight: ArrayBuffer
  readonly fontRegular: ArrayBuffer
  /** The opening and closing music as WAV files; null for none. */
  readonly openingMusic: ArrayBuffer | null
  readonly closingMusic: ArrayBuffer | null
}

/** The page to the worker: one job. The page stops it by ending the worker. */
export interface ToWorker {
  readonly type: 'start'
  readonly recording: File
  readonly spec: RenderSpec
  readonly art: RenderArt
  readonly files: RenderFiles
  /**
   * The finished file's own name in the browser's private storage, made by
   * the page for this job alone and held by it; null where the page could not
   * hold one, and the video is made in memory.
   */
  readonly storeName: string | null
}

/** The finished video's facts. */
export interface RenderOutcome {
  /**
   * The video itself where the browser's private storage could not be used;
   * null when it is stored there, under the name the page gave the job.
   */
  readonly buffer: ArrayBuffer | null
  /** Its length in seconds, and its frame. */
  readonly seconds: number
  readonly width: number
  readonly height: number
}

/** The worker to the page. */
export type FromWorker =
  | { readonly type: 'progress'; readonly share: number }
  | { readonly type: 'done'; readonly outcome: RenderOutcome }
  | { readonly type: 'error'; readonly message: string }
