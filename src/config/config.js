require('dotenv').config(); // load from .env if needed

module.exports = {
  development: {
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || '11223344',
    database: process.env.DB_NAME || 'consultant_db',
    host: process.env.DB_HOST || 'localhost',
    dialect: 'postgres',
  },
  production: {
    username: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || '11223344',
    database: process.env.DB_NAME || 'consultant_db',
    host: process.env.DB_HOST || 'localhost',
    dialect: 'postgres',
  },
};

