import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  cacheDir:
    process.env.ING_TUBO_TEST_ADAPTER === '1' ? 'node_modules/.vite-test' : 'node_modules/.vite',
  optimizeDeps: {
    include: [
      'react',
      'react-dom/client',
      '@doscientos/ui',
      '@doscientos/auth-supabase/browser',
      '@tanstack/react-router',
      '@tanstack/react-query',
      'lucide-react',
    ],
  },
  server: {
    warmup: { clientFiles: ['./src/routes/__root.tsx', './src/features/reports/index.ts'] },
  },
  plugins: [
    tailwindcss(),
    tanstackStart({
      router: { entry: 'app/router.tsx' },
      importProtection: {
        behavior: 'error',
        client: {
          files: ['**/server/**'],
          specifiers: ['node:fs/promises', 'node:crypto', '@ai-sdk/openai'],
        },
      },
    }),
    nitro({
      preset: 'node-server',
      plugins: ['./src/features/reports/infrastructure/server/worker-plugin.ts'],
    }),
    react(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
