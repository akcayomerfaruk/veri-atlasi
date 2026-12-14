import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4237'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { baseURL },
  webServer: {
    command: 'npm run build -- --outDir .test-dist && npm run preview -- --outDir .test-dist --host 127.0.0.1 --port 4237 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
})
