import { defineConfig } from 'vitest/config'

// Runs the checks against the live web. Kept apart from the normal tests, which never use the internet.
export default defineConfig({ test: { include: ['evaluation/*.run.ts'], testTimeout: 280_000, silent: false, reporters: ['default'] } })
