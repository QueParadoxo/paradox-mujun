import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  base: '/paradox-mujun/',
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // Bibliotecas em pedaços próprios: baixam em paralelo e ficam em cache
        // entre deploys (o código do app muda mais que elas).
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
            {
              name: 'vendor',
              test: /node_modules[\\/](react-router|@tanstack|zustand|lucide-react)[\\/]/,
            },
          ],
        },
      },
    },
  },
});
