import type { Atelier } from './index.js'

declare global {
  interface Window {
    atelier: Atelier
  }
}
