/** Types for `package-xerte.mjs`'s pure parts, so its tests can import them. */

export function readBuildId(scripts: readonly string[], version: string): string

export type PackageEdition = 'staff' | 'student'

export const PACKAGES: Readonly<
  Record<
    PackageEdition,
    {
      readonly name: string
      readonly address: string
      readonly script: string
      readonly dist: string
      readonly zip: string
    }
  >
>

export function editionFromArgs(args: readonly string[]): PackageEdition

export function zipName(edition: PackageEdition, buildId: string): string

export function hostingReadme(build: {
  readonly edition?: PackageEdition
  readonly appVersion: string
  readonly buildId: string
  readonly files: readonly { readonly name: string; readonly bytes: number }[]
}): string
