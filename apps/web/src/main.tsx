import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import './kit.css'
import './styles.css'

const stored = localStorage.getItem('hades:theme')
const theme = stored === 'light' || stored === 'dark' ? stored : 'dark'
document.documentElement.dataset.theme = theme

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
