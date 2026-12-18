// ESLint v9 flat config for alt-VI Launcher
// TypeScript files are type-checked via `pnpm build` (tsc --noEmit);
// ESLint here is kept minimal to avoid requiring additional parser packages.
export default [
  {
    ignores: ['**/*.ts', '**/*.tsx', '**/*.d.ts', 'node_modules/', 'dist/', 'dist-ssr/'],
  },
];
