/**
 * The import boundaries of UoN Video Tools, as an ESLint rule (UVT-1).
 *
 * D9, in the parent's rules: `shared/` imports from no tool; no tool imports
 * from another. Each relative or absolute import is resolved against the
 * importing file and judged by the top folder of where it lands: a file in
 * `shared/` may not reach `finisher/`, `name-graphics/` or `re-schools/`
 * (UVT-12), and a file in one tool may not reach another. Packages, the importing tool's own folder,
 * `shared/` and the root's files (a tool's config extending the root's) are
 * allowed. CSS `@import` is not linted.
 *
 * One layer inside `shared/` (UVT-25): `shared/core/` imports nothing outside
 * itself, no package either, so neither React nor Carbon; its tests alone may
 * import Vitest. An import it cannot read, a glob or a file name worked out as
 * the page runs, is refused there. It judges imports only, not the browser features a file uses.
 *
 * Imported by the root's `eslint.config.js` and by each tool's, so one rule
 * holds in every folder.
 */
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'

export const ROOT = import.meta.dirname
export const TOOLS = ['finisher', 'name-graphics', 're-schools']
export const SHARED = 'shared'

/** The area an absolute path falls in: a tool's folder, `shared`, `root`, or `outside` the repository. */
export function areaOf(absolutePath) {
  const rel = relative(ROOT, absolutePath)
  if (rel === '') return 'root'
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return 'outside'
  const top = rel.split(sep)[0]
  if (TOOLS.includes(top)) return top
  return top === SHARED ? SHARED : 'root'
}

/** Why an import from `fromFile` of `specifier` crosses a boundary, or null when it may. */
export function crossing(fromFile, specifier) {
  if (typeof specifier !== 'string') return null
  if (!specifier.startsWith('.') && !specifier.startsWith('/')) return null // a package or an alias
  const clean = specifier.replace(/[?#].*$/, '')
  const from = areaOf(fromFile)
  const to = areaOf(resolve(dirname(fromFile), clean))
  if (from === SHARED && TOOLS.includes(to)) return { from, to }
  if (TOOLS.includes(from) && TOOLS.includes(to) && to !== from) return { from, to }
  return null
}

/** Where the shared core lives, and the one package its tests may import. */
const CORE = resolve(ROOT, SHARED, 'core')
const CORE_TEST = /\.test\.tsx?$/
const CORE_TEST_PACKAGE = 'vitest'

/** Whether an absolute path lies in `shared/core/`. */
const inCore = (absolutePath) => absolutePath.startsWith(`${CORE}${sep}`)

/** Whether an import from `fromFile` of `specifier` takes the shared core outside itself. */
export function leavesCore(fromFile, specifier) {
  if (typeof specifier !== 'string' || !inCore(fromFile)) return false
  if (specifier.startsWith('.') || specifier.startsWith('/'))
    return !inCore(resolve(dirname(fromFile), specifier.replace(/[?#].*$/, '')))
  return !(specifier === CORE_TEST_PACKAGE && CORE_TEST.test(fromFile))
}

const rule = {
  meta: {
    type: 'problem',
    docs: { description: 'shared/ imports from no tool; no tool imports from another (D9)' },
    schema: [],
    messages: {
      crossing:
        "'{{specifier}}' reaches {{to}}/ from {{from}}/: shared/ imports from no tool, and no tool imports from another (D9, the parent's rules). Move the code to shared/ by a parent item.",
      core: "'{{specifier}}' is outside shared/core/, which imports nothing outside itself, neither React nor Carbon; only its tests may import Vitest (UVT-25). Pass the value in as an argument, or put the code in another folder of shared/.",
      unread:
        'shared/core/ imports nothing outside itself (UVT-25), and this import names no one file the rule can check: name each file, or pass the loader in as an argument.',
    },
  },
  create(context) {
    const file = context.filename
    /** The text a specifier's node names: a string, a template with nothing filled in, or a type's string. */
    const textOf = (source) => {
      if (source?.type === 'TSLiteralType') return textOf(source.literal)
      if (source?.type === 'Literal') return source.value
      if (source?.type === 'TemplateLiteral' && source.expressions.length === 0) return source.quasis[0].value.cooked
      return undefined
    }
    const check = (node, source) => {
      const value = textOf(source)
      const found = crossing(file, value)
      if (found)
        context.report({ node, messageId: 'crossing', data: { specifier: value, ...found } })
      else if (leavesCore(file, value))
        context.report({ node, messageId: 'core', data: { specifier: value } })
    }
    // In the core an import must be readable here: a file name worked out as the page runs, or Vite's
    // `import.meta.glob`, whose reach its options and the build's root decide, is refused whatever it names.
    const refuse = (node) => context.report({ node, messageId: 'unread' })
    const checkCall = (node) => {
      const { callee } = node
      if (!inCore(file) || callee.type !== 'MemberExpression' || callee.object.type !== 'MetaProperty') return
      if ((callee.computed ? textOf(callee.property) : callee.property.name) === 'glob') refuse(node)
    }
    const checkDynamic = (node) => {
      if (inCore(file) && typeof textOf(node.source) !== 'string') refuse(node)
      else check(node, node.source)
    }
    return {
      ImportDeclaration: (node) => check(node, node.source),
      ExportAllDeclaration: (node) => check(node, node.source),
      ExportNamedDeclaration: (node) => check(node, node.source),
      ImportExpression: checkDynamic,
      CallExpression: checkCall,
      TSImportType: (node) => check(node, node.source ?? node.argument),
      TSExternalModuleReference: (node) => check(node, node.expression),
    }
  },
}

export const plugin = { meta: { name: 'uvt' }, rules: { boundaries: rule } }

/** The config block every folder's ESLint config includes. */
export const boundaries = {
  plugins: { uvt: plugin },
  rules: { 'uvt/boundaries': 'error' },
}
