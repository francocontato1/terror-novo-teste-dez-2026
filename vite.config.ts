import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const base = process.env.VAZANTE_BASE ?? '/terror-novo-teste-dez-2026/';

export default defineConfig({
  base,
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('rapier')) return 'rapier';
          return undefined;
        },
      },
    },
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['icons/*.png'],
      manifest: {
        name: 'Vazante',
        short_name: 'Vazante',
        description: 'Terror psicológico em primeira pessoa. A seca devolveu a cidade que a represa engoliu.',
        lang: 'pt-BR',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        background_color: '#07080a',
        theme_color: '#07080a',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['index.html', 'assets/index-*.js', 'assets/*.css', 'icons/*.png'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/assets/') || url.pathname.includes('/audio/') || url.pathname.includes('/tex/') || url.pathname.includes('/models/'),
            handler: 'CacheFirst',
            options: { cacheName: 'vazante-assets-v1', expiration: { maxEntries: 600 } },
          },
        ],
      },
    }),
  ],
});
