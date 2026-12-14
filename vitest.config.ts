import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      {
        extends: false,
        test: {
          name: 'web',
          root: './apps/web',
          environment: 'jsdom',
          include: ['src/**/*.test.{ts,tsx}'],
        },
      },
      {
        extends: false,
        test: {
          name: 'api',
          root: './apps/api',
          environment: 'node',
          include: ['src/**/*.test.ts'],
        },
      },
      {
        extends: false,
        test: {
          name: 'packages',
          root: './packages',
          environment: 'node',
          include: ['*/src/**/*.test.ts', '*/agent/**/*.test.ts'],
        },
      },
      {
        extends: false,
        test: {
          name: 'scripts',
          root: './scripts',
          environment: 'node',
          include: ['*.test.ts'],
        },
      },
    ],
  },
})
