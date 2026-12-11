import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        include: ['tests/**/*.test.ts'],
        //fake environment variables for testing, used to avoid errors when running tests that require these variables
        env: {
            NODE_ENV: 'test',
            DB_HOST: 'localhost',
            DB_NAME: 'test',
            DB_USER: 'test',
            DB_PASSWORD: 'test',
            },
        setupFiles: ['tests/setup.ts'],
        clearMocks: true,
    },
});
