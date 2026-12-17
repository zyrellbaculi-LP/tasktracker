import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

// Fonts are bundled locally; the app never calls Google Fonts (PLAN section 3).
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/space-grotesk/500.css'
import '@fontsource/space-grotesk/600.css'
import '@fontsource/space-grotesk/700.css'
import './index.css'

import { isThemeClass } from '@shared/theme'
import { App } from './app/App'
import { THEME_STORAGE_KEY } from './theme/ThemeProvider'

// Open in the last theme straight away; ThemeProvider confirms it once settings load.
const cachedTheme = localStorage.getItem(THEME_STORAGE_KEY)
if (isThemeClass(cachedTheme)) document.documentElement.className = cachedTheme

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
)
