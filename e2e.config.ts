import type { E2EConfig } from 'e2e'
import { web } from '@e2e-dev/web'

try {
  process.loadEnvFile('.env.local')
} catch {
  // Optional local overrides (absent in CI).
}

export default {
  tests: 'e2e/**/*.e2e.ts',
  workers: 1,
  timeout: 45_000,
  actionTimeout: 10_000,
  assertionTimeout: 8_000,
  targets: [
    {
      name: 'web',
      engine: web({
        browser: 'chromium',
        chromiumSandbox: false,
        locale: 'id-ID',
        timezoneId: 'Asia/Makassar',
        reducedMotion: 'reduce',
      }),
      app: {
        url: 'http://127.0.0.1:0',
        command: {
          executable: 'bun',
          args: ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '{port}', '--strictPort'],
          startupTimeout: 30_000,
          log: '.e2e/logs/app.log',
        },
      },
    },
  ],
} satisfies E2EConfig
