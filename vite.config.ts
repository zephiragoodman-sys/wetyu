import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// BASE lets the same build live at a sub-path, e.g. GitHub Pages: BASE=/skincare/ npm run build
const base = process.env.BASE ?? '/';

export default defineConfig({
  base,
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Skincare',
        short_name: 'Skincare',
        description: 'What to use today, in what order, and what not to mix.',
        theme_color: '#4a6138',
        background_color: '#ece4d2',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Canopy (the home dashboard in public/canopy/) is a separate app with its own service worker.
        globIgnores: ['canopy/**'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/canopy\//],
      },
    }),
  ],
});
