import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // During development, any request the frontend makes to "/api/..." is
    // forwarded to our Express backend on port 5000. This lets us call
    // fetch('/api/resume/upload') from React without CORS problems or
    // hardcoding "http://localhost:5000" everywhere.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
})
