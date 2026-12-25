import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App'
import { requestPersistentStorage } from './data/db'
import { setupPwa } from './pwa'
import { Toaster } from './ui/Toast'

void requestPersistentStorage()
setupPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Toaster />
  </StrictMode>,
)
