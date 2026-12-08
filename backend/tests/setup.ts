process.env.NODE_ENV ??= 'test';
process.env.DB_HOST ??= 'localhost';
process.env.DB_PORT ??= '5432';
process.env.DB_NAME ??= 'freefood_test';
process.env.DB_USER ??= 'postgres';
process.env.DB_PASSWORD ??= 'pass';
process.env.AUTH0_ISSUER_BASE_URL ??= 'https://test.auth0.com/';
process.env.AUTH0_AUDIENCE ??= 'https://api.freefood.test';