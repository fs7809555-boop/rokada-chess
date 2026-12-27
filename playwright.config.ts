import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const executablePath = ['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(path => existsSync(path))
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 35000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173', locale:'ru-RU', viewport:{ width:393, height:851 },
    isMobile:true, hasTouch:true,
    launchOptions: { executablePath, args:['--disable-dev-shm-usage'] },
    screenshot:'only-on-failure',
  },
  webServer: {
    command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    port:4173,
    reuseExistingServer:!process.env.CI,
  },
})
