import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App'
import { requestPersistentStorage } from './data/db'
import { setupNative } from './native'
import { setupPwa } from './pwa'
import { Toaster } from './ui/Toast'
import { setupUpdates } from './updates'

void requestPersistentStorage()
setupPwa()
setupNative()
setupUpdates()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Toaster />
  </StrictMode>,
)
