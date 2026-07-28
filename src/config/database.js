const { Sequelize } = require('sequelize');
const config = require('./environment');
const logger = require('../utils/logger');

let sequelize;

if (config.db.dialect === 'sqlite') {
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: config.db.storage,
    logging: (msg) => logger.debug(msg),
  });
} else {
  sequelize = new Sequelize(
    config.db.database,
    config.db.username,
    config.db.password,
    {
      host: config.db.host,
      port: config.db.port,
      dialect: config.db.dialect,
      logging: (msg) => logger.debug(msg),
      pool: {
        max: 10,
        min: 2,
        acquire: 30000,
        idle: 10000,
      },
    }
  );
}

async function connectDatabase() {
  try {
    await sequelize.authenticate();
    logger.info('Database connected successfully');

    // Sync models (use migrations in production)
    if (config.nodeEnv !== 'production') {
      await sequelize.sync({ alter: true });
      logger.info('Database models synchronized');
    }
  } catch (error) {
    logger.error('Database connection failed:', error);
    process.exit(1);
  }
}

module.exports = { sequelize, connectDatabase };
