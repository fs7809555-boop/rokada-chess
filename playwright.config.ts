import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const useWebKit = process.env.ROKADA_BROWSER === 'webkit'
const port = useWebKit ? 4174:4173
const executablePath = ['/usr/bin/chromium','/usr/bin/google-chrome','/usr/bin/google-chrome-stable'].find(path => existsSync(path))
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 35000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:'+port, locale:'ru-RU', viewport:{ width:393, height:851 },
    isMobile:true, hasTouch:true,
    browserName:useWebKit ? 'webkit':'chromium',
    launchOptions: useWebKit ? {} : { executablePath, args:['--disable-dev-shm-usage'] },
    screenshot:'only-on-failure',
  },
  webServer: {
    command:'npm run preview -- --host 127.0.0.1 --port '+port+' --strictPort --bypass-lock',
    port,
    reuseExistingServer:!process.env.CI,
  },
})
