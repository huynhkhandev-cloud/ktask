import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:3100'

export default defineConfig({
  plugins: [react(), tailwindcss(), babel({ presets: [reactCompilerPreset()] })],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
            {
              name: 'vendor-query-i18n',
              test: /node_modules[\\/](@tanstack|i18next|react-i18next|zod|react-hook-form|@hookform)[\\/]/,
            },
            {
              name: 'vendor-realtime-dnd',
              test: /node_modules[\\/](socket\.io-client|engine\.io-client|@dnd-kit)[\\/]/,
            },
            {
              name: 'vendor-radix',
              test: /node_modules[\\/]@radix-ui[\\/]/,
            },
            {
              name: 'vendor-charts',
              test: /node_modules[\\/](recharts|d3-|victory-vendor)[\\/]/,
            },
            {
              name: 'vendor-markdown',
              test: /node_modules[\\/](react-markdown|remark-|rehype-|unified|micromark|mdast-|hast-|unist-|vfile|property-information|comma-separated-tokens|space-separated-tokens|decode-named-character-reference|character-entities)/,
            },
          ],
        },
      },
    },
  },
  server: {
    port: 5180,
    // One origin for the browser, so the session cookie stays first party.
    proxy: {
      '/api': apiTarget,
      '/.well-known': apiTarget,
      '/oauth/register': apiTarget,
      '/oauth/authorize': apiTarget,
      '/oauth/token': apiTarget,
      '/oauth/revoke': apiTarget,
      '/mcp': apiTarget,
      '/socket.io': { target: apiTarget, ws: true },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test-setup.ts'],
    testTimeout: 20_000,
  },
})
