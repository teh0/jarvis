import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { Theme, applySkin, readSkin } from '@/components/theme'
import './index.css'
import './bureau.css'
import './jarvis.css'

// The skin before the first paint: no flash of the other one.
applySkin(readSkin())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme>
      <App />
    </Theme>
  </StrictMode>,
)
