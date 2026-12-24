/** The proof page's entry (UVT-25): the tokens, then the theme and the page's styles, then the page. */

import '../styles/tokens.carbon.css'
import './roles.css'
import './gallery.scss'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Gallery } from './gallery'

const root = document.getElementById('root')
if (root === null) throw new Error('index.html has no #root')
createRoot(root).render(
  <StrictMode>
    <Gallery plain={new URLSearchParams(window.location.search).has('plain')} />
  </StrictMode>,
)
