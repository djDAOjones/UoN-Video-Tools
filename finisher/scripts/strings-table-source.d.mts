/** Types for `strings-table-source.mjs`, so the tests can import it. */

export function placeholdersOf(value: string): string

export function guardedTableSource(table: object, staffOnlyKeys: readonly string[]): string

export function tableModule(module: {
  readonly tag: string
  readonly heading: string
  readonly source: string
  readonly table: object
  readonly staffOnlyKeys: readonly string[]
}): Promise<string>
