import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { AppearanceProvider, readAppearance, showAppearance } from '@/components/theme'
import './index.css'

// The theme and density before the first paint: no flash of the default ones.
showAppearance(readAppearance())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppearanceProvider>
      <App />
    </AppearanceProvider>
  </StrictMode>,
)
