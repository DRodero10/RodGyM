import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './app/App'
import { requestPersistentStorage } from './data/db'
import { setupReminders } from './features/health/reminderSync'
import { setupNative } from './native'
import { setupPwa } from './pwa'
import { setupTheme } from './theme'
import { Toaster } from './ui/Toast'
import { setupUpdates } from './updates'

void requestPersistentStorage()
setupTheme()
setupPwa()
setupNative()
setupUpdates()
setupReminders()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Toaster />
  </StrictMode>,
)
