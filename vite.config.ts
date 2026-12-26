import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'world-obi': ['./src/worlds/obi/ObiWorld.tsx'],
          'world-suminagashi': ['./src/worlds/suminagashi/SuminagashiWorld.tsx'],
          'world-stage': ['./src/worlds/stage/StageWorld.tsx'],
        },
      },
    },
  },
});
