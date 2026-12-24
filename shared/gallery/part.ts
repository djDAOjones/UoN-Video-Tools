/** What the proof page gives each section shown alone (UVT-25, stage 5). */
export interface PartProps {
  /** The page's address after its `?`, by which a section chooses which of its states it draws. */
  readonly query: URLSearchParams
}
