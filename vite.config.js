import { defineConfig } from 'vite';

// The stem splitter runs ONNX Runtime Web, which uses SharedArrayBuffer for
// multi-threaded inference. Browsers only expose it to cross-origin isolated
// pages, so both servers send the required headers.
const crossOriginIsolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// This app uses plain JavaScript. Avoid spawning the native esbuild executable,
// which can be locked by Windows while packages are being installed.
export default defineConfig({
  esbuild: false,
  server: { headers: crossOriginIsolation },
  preview: { headers: crossOriginIsolation },
  build: { minify: false, cssMinify: false },
});
