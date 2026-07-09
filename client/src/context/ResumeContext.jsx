// src/context/ResumeContext.jsx
// ---------------------------------------------------------------------------
// A shared "resume" state for the whole app using React Context.
//
// WHY: the user uploads a resume ONCE, then several pages (ATS, Job Match,
// Interview) all need its id. Passing that id manually through every component
// ("prop drilling") is painful. Context lets any page read/update it directly.
//
// Anything wrapped by <ResumeProvider> can call useResume() to get:
//   { resume, setResume }  where resume = { id, fileName } | null
// ---------------------------------------------------------------------------

import { createContext, useContext, useState } from 'react'

const ResumeContext = createContext(null)

export function ResumeProvider({ children }) {
  // null until the user uploads a resume; then { id, fileName }.
  const [resume, setResume] = useState(null)

  return (
    <ResumeContext.Provider value={{ resume, setResume }}>
      {children}
    </ResumeContext.Provider>
  )
}

// Custom hook so pages just call useResume() instead of importing the context.
export function useResume() {
  const ctx = useContext(ResumeContext)
  if (!ctx) throw new Error('useResume must be used inside <ResumeProvider>')
  return ctx
}
