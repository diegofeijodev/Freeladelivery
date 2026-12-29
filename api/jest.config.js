// Um processo por vez: a máquina de desenvolvimento trava com o jest em paralelo.
const base = { preset: 'ts-jest', testEnvironment: 'node', rootDir: __dirname };
const transform = { '^.+\\.ts$': ['ts-jest', { diagnostics: false }] };
// O Node carrega estes pacotes só-ESM sozinho; o jest 29 não, então eles são convertidos na hora do teste.
const esmToCjs = { '^.+\\.js$': ['ts-jest', { diagnostics: false, tsconfig: { allowJs: true, module: 'commonjs', target: 'es2022' } }] };
module.exports = {
  maxWorkers: 1,
  testTimeout: 60_000,
  projects: [
    { ...base, transform, displayName: 'unit', testMatch: ['<rootDir>/src/**/*.spec.ts'] },
    {
      ...base,
      displayName: 'e2e',
      transform: { ...transform, ...esmToCjs },
      transformIgnorePatterns: ['node_modules/(?!(?:.*/)?(?:cookie|path-to-regexp)/)'],
      testMatch: ['<rootDir>/test/**/*.e2e-spec.ts'],
      globalSetup: '<rootDir>/test/global-setup.ts',
    },
  ],
};
