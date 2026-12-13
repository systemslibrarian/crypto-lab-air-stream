import { defineConfig } from 'vitest/config'
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide'
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit'

export default defineConfig({
  base: '/crypto-lab-air-stream/',
  plugins: [
    pyodideAssets(),
    pythonKit({ fileName: 'air-stream-python-kit.zip', prefix: 'air-stream-python-kit' }),
  ],
  build: {
    sourcemap: true,
    rollupOptions: { input: { index: 'index.html' } },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
