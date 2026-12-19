/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Build-Kennung für den Startbildschirm: so sieht man am Handy, ob die neue Version da ist
const stamp = new Date().toISOString().slice(5, 16).replace('T', ' ');
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const sha = (env.GITHUB_SHA ?? 'dev').slice(0, 7);

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(`${stamp} · ${sha}`) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Portal Surfer',
        short_name: 'Portal Surfer',
        description: 'Endlos-Runner durchs Multiversum',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0a0614',
        theme_color: '#0a0614',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,webp,svg}'] },
    }),
  ],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
