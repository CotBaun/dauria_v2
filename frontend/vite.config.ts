import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function readAdminPathFromEnv(): string {
  const envFile = path.resolve(__dirname, '../.env');
  if (fs.existsSync(envFile)) {
    const raw = fs.readFileSync(envFile, 'utf8');
    const match = raw.match(/^ADMIN_PATH=(.+)$/m);
    if (match?.[1]) {
      const val = match[1].trim();
      return val.startsWith('/') ? val.replace(/\/+$/, '') : `/${val.replace(/\/+$/, '')}`;
    }
  }
  return '/k-studio-panel';
}

function hiddenAdminRewritePlugin(adminPath: string): Plugin {
  return {
    name: 'hidden-admin-rewrite',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && (req.url === adminPath || req.url.startsWith(`${adminPath}/`))) {
          req.url = '/admin.html';
        }
        next();
      });
    },
  };
}

const adminPath = process.env.ADMIN_PATH || readAdminPathFromEnv();

export default defineConfig({
  plugins: [react(), hiddenAdminRewritePlugin(adminPath)],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8095',
      '/media': 'http://127.0.0.1:8095',
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        admin: path.resolve(__dirname, 'admin.html'),
      },
    },
  },
});
