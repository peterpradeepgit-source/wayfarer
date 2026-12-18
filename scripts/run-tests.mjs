import { startVitest } from 'vitest/node';

await startVitest('test', [], {
  run: true,
  root: process.cwd(),
  environment: 'jsdom',
  setupFiles: ['./src/testSetup.ts'],
  include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  pool: 'threads',
  maxWorkers: 1,
  minWorkers: 1,
});
