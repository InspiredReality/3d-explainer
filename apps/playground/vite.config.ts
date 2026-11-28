import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { include: ['three', '@react-three/fiber', '@react-three/drei'] },
  server: { fs: { allow: ['../..'] } },
  build: { chunkSizeWarningLimit: 1500 },
});
