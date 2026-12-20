import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'
import { annotate } from '@wefaber/annotate'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

const API_TARGET = process.env.API_TARGET ?? 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [annotate(), tailwindcss(), react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': API_TARGET,
      '/auth': API_TARGET,
      '/graphql': API_TARGET,
      '/transcripts': API_TARGET,
    },
  },
})
