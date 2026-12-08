import { sequelize } from './config/database.js';
import { seedDatabase } from './seed.js';

seedDatabase()
    .then(() => console.log('Seed done'))
    .catch((err) => {
        console.error('Seed failed:', err);
        process.exitCode = 1;
    })
    .finally(() => sequelize.close());
