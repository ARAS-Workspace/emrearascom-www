import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import mdx from '@mdx-js/rollup';
import remarkGfm from 'remark-gfm';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdxFrontmatter from 'remark-mdx-frontmatter';
import * as path from 'path';
import * as fs from 'fs';

import { siteShell } from './tools/scripts/lib/shell.js';

export default defineConfig({
  plugins: [
    mdx({
      include: /\.mdx$/,
      remarkPlugins: [
        remarkGfm,
        remarkFrontmatter,
        [remarkMdxFrontmatter, { name: 'frontmatter' }],
      ],
      providerImportSource: '@mdx-js/react',
    }) as Plugin,
    react(),
    // index.html holds no value of the site: it asks for them by name.
    siteShell(import.meta.dirname),
    // No compression plugin, deliberately: Cloudflare's edge compresses every
    // response at its own quality regardless of what is uploaded — measured
    // live, the edge's brotli body was 12-33% larger than the stored .br for
    // the same URL, proving the sidecars were never read. They were 62% of
    // dist's file count and bought nothing.
  ],
  server: {
    port: 5173,
    open: false,
    // HTTPS with the certificate `npm run cert` makes for the site's host
    https: fs.existsSync(path.resolve(import.meta.dirname, './certs/cert.pem'))
      ? {
          cert: fs.readFileSync(path.resolve(import.meta.dirname, './certs/cert.pem')),
          key: fs.readFileSync(path.resolve(import.meta.dirname, './certs/key.pem')),
        }
      : undefined,
  },
  preview: {
    port: 5175,
    // HTTPS with the certificate `npm run cert` makes for the site's host
    https: fs.existsSync(path.resolve(import.meta.dirname, './certs/cert.pem'))
      ? {
          cert: fs.readFileSync(path.resolve(import.meta.dirname, './certs/cert.pem')),
          key: fs.readFileSync(path.resolve(import.meta.dirname, './certs/key.pem')),
        }
      : undefined,
  },
  resolve: {
    alias: {
      '@shared': path.resolve(import.meta.dirname, './src/shared'),
      '@pages': path.resolve(import.meta.dirname, './src/pages'),
      '@local': path.resolve(import.meta.dirname, './src/local'),
      '~@ibm/plex-sans': path.resolve(import.meta.dirname, './node_modules/@ibm/plex-sans'),
      '~@ibm/plex-mono': path.resolve(import.meta.dirname, './node_modules/@ibm/plex-mono'),
      '~@ibm/plex-serif': path.resolve(import.meta.dirname, './node_modules/@ibm/plex-serif'),
      '~@ibm/plex': path.resolve(import.meta.dirname, './node_modules/@ibm/plex'),
    },
    extensions: ['.tsx', '.ts', '.jsx', '.js', '.mdx'],
  },
  css: {
    preprocessorOptions: {
      scss: {
        quietDeps: true,
        additionalData: `
          @use 'sass:map';
          @use 'sass:math';
        `,
      },
    },
  },
  optimizeDeps: {
    exclude: ['shiki']
  },
  build: {
    sourcemap: false,
    // Which file each module became. The prerender reads the files each page
    // loads from it, then takes it out of dist/.
    manifest: true,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        chunkFileNames: 'assets/[name]-[hash].js',
        entryFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash].[ext]',
      },
    },
  },
});
