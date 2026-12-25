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
 * Read as an import is (UVT-53): what Vitest's `importActual` and `importMock`
 * name, which may only be called outright with a name written out, and not from `/`; and each
 * pattern of Vite's `import.meta.glob`, by the folder it starts from.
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
import { fileURLToPath, pathToFileURL } from 'node:url'

export const ROOT = import.meta.dirname
export const TOOLS = ['finisher', 'name-graphics', 're-schools']
export const SHARED = 'shared'

/** The area an absolute path falls in: a tool's folder, `shared`, `root`, or `outside` the repository. */
export function areaOf(absolutePath) {
  // In one case, since a Mac's disk, and a glob told to, take `Finisher` for `finisher`.
  const rel = relative(ROOT.toLowerCase(), absolutePath.toLowerCase())
  if (rel === '') return 'root'
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return 'outside'
  const top = rel.split(sep)[0]
  if (TOOLS.includes(top)) return top
  return top === SHARED ? SHARED : 'root'
}

/** Whether a specifier is a file's whole address, `file:///…`, as Node reads one. */
const isAddress = (specifier) => URL.canParse(specifier) && new URL(specifier).protocol === 'file:'

/**
 * Where an import may land: its text as a path, and as the URL Node reads it as, in which `%2e%2e` and `..\\` are
 * parent folders too (UVT-53).
 */
function landings(fromFile, specifier) {
  const paths = isAddress(specifier) ? [] : [resolve(dirname(fromFile), specifier.replace(/[?#].*$/, ''))]
  try {
    const url = new URL(specifier, pathToFileURL(fromFile))
    url.pathname = url.pathname.replace(/%(2f|5c)/gi, '/') // Node refuses a coded slash; a server may not
    paths.push(fileURLToPath(url))
  } catch {
    // No URL, so Node cannot load it: its text alone is judged.
  }
  return paths
}

/** Why something in `from` may not reach an absolute path, or null when it may. */
function crossingTo(from, absolutePath) {
  const to = areaOf(absolutePath)
  if (from === SHARED && TOOLS.includes(to)) return { from, to }
  if (TOOLS.includes(from) && TOOLS.includes(to) && to !== from) return { from, to }
  return null
}

/** Whether a specifier goes up out of an alias, `@brand/../…`, whose folder a tool's Vite settings know and this rule does not. */
const climbsFromAlias = (specifier) =>
  !/^[./]/.test(specifier) && !isAddress(specifier) && /(^|[/\\])(\.|%2e){2}([/\\?#]|%2f|%5c|$)/i.test(specifier)

/** Why an import from `fromFile` of `specifier` crosses a boundary, or null when it may. */
export function crossing(fromFile, specifier) {
  if (typeof specifier !== 'string') return null
  if (!/^[./]/.test(specifier) && !isAddress(specifier)) return null // a package or an alias
  const from = areaOf(fromFile)
  return landings(fromFile, specifier).map((path) => crossingTo(from, path)).find(Boolean) ?? null
}

/** A name in a glob's pattern that stands for itself alone. */
const PLAIN_NAME = /^[\w.-]+$/

/**
 * Why an `import.meta.glob` pattern in `fromFile` crosses a boundary, `'unread'` when it names no one folder at the
 * repository's top, or null when it may. A pattern with a quote, which Vite drops, or a `|`, which may part it in two, is
 * not read, nor is one that leaves the repository, which may come back in. Vite takes a leading `/` as the build's
 * root, which this file cannot tell, a leading `**` as any folder on the disk, and a `file:` address as its path.
 */
export function globCrossing(fromFile, pattern) {
  const from = areaOf(fromFile)
  if (from !== SHARED && !TOOLS.includes(from)) return null // held to nothing by an import either
  if (typeof pattern !== 'string') return 'unread'
  if (pattern.startsWith('!')) return null // it only takes files away
  if (!pattern.startsWith('.'))
    return /^[/*]/.test(pattern) || URL.canParse(pattern) || climbsFromAlias(pattern) ? 'unread' : null // else an alias
  const reach = resolve(dirname(fromFile), pattern)
  const top = relative(ROOT, reach).split(sep)[0]
  if (/["'|]/.test(pattern) || top === '..' || !PLAIN_NAME.test(top)) return 'unread'
  return crossingTo(from, reach)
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
    return !landings(fromFile, specifier).every(inCore)
  return !(specifier === CORE_TEST_PACKAGE && CORE_TEST.test(fromFile))
}

/** Vitest's own imports, which load a file as an import does. */
const VITEST_IMPORT = /^import(Actual|Mock)$/

/** An expression without TypeScript's casts, which are gone before Vite looks for a glob. */
const uncast = (node) => (/^TS\w+(Expression|Assertion)$/.test(node.type) ? uncast(node.expression) : node)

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
      alias: "'{{specifier}}' goes up out of an alias, so the folder it reaches cannot be read here: write the path from this file, starting with './' or '../' (D9, the parent's rules).",
      glob: "this glob may reach a tool's folder, or its reach cannot be read here: shared/ imports from no tool, and no tool imports from another (D9, the parent's rules). Write each pattern out as text that starts with './' or '../' and names its folder, inside the repository and with no quote or `|`, and give no `base`.",
      vitest:
        "Vitest's own import is checked as any other (UVT-53): call it outright, `vi.importActual('./file')`, with the file's name written out and not from '/', which is the root of whichever project runs the test.",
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
      else if (typeof value === 'string' && climbsFromAlias(value) && areaOf(file) !== 'root')
        context.report({ node, messageId: 'alias', data: { specifier: value } })
    }
    // In the core an import must be readable here: a file name worked out as the page runs, or Vite's
    // `import.meta.glob`, whose reach its options and the build's root decide, is refused whatever it names.
    const refuse = (node) => context.report({ node, messageId: 'unread' })
    const checkCall = (node) => {
      const callee = uncast(node.callee)
      if (callee.type !== 'MemberExpression' || uncast(callee.object).type !== 'MetaProperty') return
      if ((callee.computed ? textOf(callee.property) : callee.property.name) !== 'glob') return
      if (inCore(file)) refuse(node)
      else checkGlob(node)
    }
    // Outside it a glob is judged by its patterns, with no `base`, which moves where they start from.
    const checkGlob = (node) => {
      const [first, options] = node.arguments
      const patterns = first?.type === 'ArrayExpression' ? first.elements : [first]
      const plain =
        options === undefined ||
        (options.type === 'ObjectExpression' &&
          options.properties.every(
            ({ type, computed, key }) => type === 'Property' && !computed && (key.name ?? key.value) !== 'base',
          ))
      const found = patterns.map((pattern) => ({ pattern, why: globCrossing(file, textOf(pattern)) })).find(({ why }) => why)
      if (found && found.why !== 'unread')
        context.report({ node, messageId: 'crossing', data: { specifier: textOf(found.pattern), ...found.why } })
      else if (found || (!plain && globCrossing(file, undefined))) context.report({ node, messageId: 'glob' })
    }
    // Named in any way but one outright call, either may be kept under another name and called where no check looks.
    const checkVitest = (node) => {
      if (!VITEST_IMPORT.test(node.type === 'Identifier' ? node.name : textOf(node))) return
      const member = node.parent
      const call = member.parent
      const outright =
        member.type === 'MemberExpression' && !member.computed && member.property === node &&
        call.type === 'CallExpression' && call.callee === member && typeof textOf(call.arguments[0]) === 'string'
      // Vitest takes a leading `/` as the root of whichever project runs the test, which this file cannot tell.
      const rooted = outright && textOf(call.arguments[0]).startsWith('/') && areaOf(file) !== 'root'
      if (outright && !rooted) check(call, call.arguments[0])
      else context.report({ node, messageId: 'vitest' })
    }
    const checkDynamic = (node) => {
      if (inCore(file) && typeof textOf(node.source) !== 'string') refuse(node)
      else check(node, node.source)
    }
    // Vitest's own object asked for a method by a name worked out, whatever the file calls that object.
    const checkVitestNames = (node) => {
      if (node.source.value !== 'vitest') return
      for (const { references } of context.sourceCode.getDeclaredVariables(node))
        for (const { identifier } of references)
          for (let at = identifier, up = at.parent; up; at = up, up = up.parent) {
            if (up.type === 'MemberExpression' && up.object === at) {
              if (up.computed && textOf(up.property) === undefined) context.report({ node: up, messageId: 'vitest' })
            } else if (uncast(up) === up) break
          }
    }
    return {
      ImportDeclaration: (node) => {
        check(node, node.source)
        checkVitestNames(node)
      },
      ExportAllDeclaration: (node) => check(node, node.source),
      ExportNamedDeclaration: (node) => check(node, node.source),
      ImportExpression: checkDynamic,
      CallExpression: checkCall,
      Identifier: checkVitest,
      Literal: checkVitest,
      TemplateLiteral: checkVitest,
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
