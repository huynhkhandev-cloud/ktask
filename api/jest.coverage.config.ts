import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

const { config: tsconfig } = ts.readConfigFile(
  './tsconfig.json',
  ts.sys.readFile,
);
const paths = tsconfig?.compilerOptions?.paths ?? {};

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  coverageProvider: 'v8',
  testRegex: '.*\\.(spec|e2e-spec)\\.ts$',
  testTimeout: 20000,
  setupFiles: ['<rootDir>/test/e2e-env.ts'],
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  moduleNameMapper: pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/main.ts',
    '!src/worker.ts',
  ],
  coverageDirectory: './coverage-all',
  coverageReporters: ['text-summary', 'json-summary'],
  testEnvironment: 'node',
};

export default config;
