import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { cspMetaPlugin } from './src/lib/cspPolicy.ts'

const ENV_DIR = '../../'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ENV_DIR, 'VITE_')
  return {
    envDir: ENV_DIR,
    // The CSP meta tag is added to the production build only (D33, D43).
    plugins: [react(), cspMetaPlugin(env)],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: env.VITE_DEV_API_TARGET || 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },
  }
})
