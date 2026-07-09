import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ResumeProvider } from './context/ResumeContext.jsx'

// The order of wrappers matters:
//   BrowserRouter  -> enables page navigation (URLs)
//   AuthProvider   -> shares "who is logged in" across all pages
//   ResumeProvider -> shares the uploaded resume across all pages
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ResumeProvider>
          <App />
        </ResumeProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
