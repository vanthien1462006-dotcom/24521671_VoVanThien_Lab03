import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const ENV_DIR = '../../'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ENV_DIR, 'VITE_')
  return {
    envDir: ENV_DIR,
    plugins: [react()],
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
