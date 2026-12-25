import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    // The page uses the app's own rules, two folders up.
    fs: { allow: ['../..'] },
  },
});
