import { defineConfig } from 'orval';
import { config as loadEnv } from 'dotenv';

loadEnv();

const ORVAL_SPEC_URL =
  process.env.ORVAL_SPEC_URL || './spec/admin-openapi.json';
export default defineConfig({
  orderItYouthApi: {
    input: {
      target: ORVAL_SPEC_URL,
    },
    output: {
      target: './lib/api/generated/endpoints',
      schemas: './lib/api/generated/models',
      mode: 'split',
      client: 'react-query',
      httpClient: 'axios',
      clean: true,
      tsconfig: './tsconfig.json',
      override: {
        mutator: {
          path: './lib/api/custom-instance.ts',
          name: 'customInstance',
        },
      },
    },
  },
});
