/** The proof page's entry (UVT-25): the tokens, then the theme and the page's styles, then the page. */

import '../styles/tokens.carbon.css'
import './roles.css'
import './gallery.scss'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { DEFAULT_LANGUAGE } from '../core/language/languages'
import { Gallery, PartAlone } from './gallery'
import { WORDS } from './words'

const root = document.getElementById('root')
if (root === null) throw new Error('index.html has no #root')

// The address chooses the page's form: `?plain`, `?held`, and `?lang=` with a language's tag; or `?part=`, one part alone.
const query = new URLSearchParams(window.location.search)
const asked = query.get('lang')
const part = query.get('part')
const opensIn = Object.keys(WORDS).find((tag): tag is keyof typeof WORDS => tag === asked)

createRoot(root).render(
  <StrictMode>
    {part === null ? (
      <Gallery plain={query.has('plain')} opensIn={opensIn ?? DEFAULT_LANGUAGE} isHeld={query.has('held')} />
    ) : (
      <PartAlone name={part} query={query} />
    )}
  </StrictMode>,
)
