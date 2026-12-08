/**
 * The RE in Schools Video Tool's entry (UVT-12): Carbon's styles on the
 * University's tokens, then the page's own, then the page.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import './ui/theme.scss'
import './styles/app.css'
import { installGlobalErrorCapture } from '../../shared/core/diagnostics'
import { log } from '../../shared/core/logger'
import { APP_VERSION, BUILD_ID } from '../../shared/core/version'
import { App } from './ui/App'

installGlobalErrorCapture('main')
log.info('app', 'RE in Schools Video Tool starting', { version: APP_VERSION, build: BUILD_ID })

const root = document.getElementById('root')
if (root === null) throw new Error('the page has no #root element')
createRoot(root).render(
  <StrictMode>
    <App version={`RE in Schools Video Tool ${APP_VERSION} · build ${BUILD_ID}`} />
  </StrictMode>,
)
