// src/server.ts
import { Server, ServerRegisterPluginObject } from '@hapi/hapi';
import * as HapiSwagger from 'hapi-swagger';
require('dotenv').config();
import { prefixRoutes } from './util/routeConfig';
import * as Inert from '@hapi/inert';

const Jwt = require('@hapi/jwt');
import { validateAccessToken } from './service/auth';

import { defaultRoutes } from './config/routes/defaultRoutes';
require('./config/db');

const Vision = require('@hapi/vision');
const Path = require('path');

import { sequelize } from './config/db';
import { localizationMiddleware } from './service/localizationMiddleware';
import { setupSocketIO } from './config/socket';  // ← ADD THIS IMPORT

const init = async () => {
  const server = new Server({
    port: process.env.PORT || 4000,
    host: '0.0.0.0',
    routes: {
      cors: {
        origin: ['*'],
        headers: ['Accept', 'Authorization', 'Content-Type', 'If-None-Match', 'Accept-language', 'locale'],
        additionalHeaders: ['cache-control', 'x-requested-with', 'Access-Control-Allow-Origin'],
      },
      validate: {
        failAction: async (request, h, err: any) => {
          console.error(err);

          return h
            .response({
              message: 'Validation failed. Check the provided data.',
              isError: true,
              statusCode: err.output.statusCode,
              validation: err.details,
            })
            .code(err.output.statusCode)
            .takeover();
        },
      },
      files: {
        relativeTo: Path.join(__dirname, 'public'),
      },
    },
  });

  const swaggerOptions: HapiSwagger.RegisterOptions = {
    info: {
      title: 'Pro-Consultant API Documentation',
      version: '1.0.0',
    },
    securityDefinitions: {
      jwt: {
        type: 'apiKey',
        name: 'Authorization',
        in: 'header',
      },
    },
    security: [{ jwt: [] }],
    schemes: ['http', 'https'],
  };

  const plugins: Array<ServerRegisterPluginObject<any>> = [
    {
      plugin: Inert,
    },
    {
      plugin: Jwt,
    },
    {
      plugin: Vision,
    },
    {
      plugin: HapiSwagger,
      options: swaggerOptions,
    },
  ];

  await server.register(plugins);

  server.auth.strategy('jwt', 'jwt', {
    keys: process.env.JWT_SECRET,
    verify: false,
    validate: validateAccessToken,
  });

  server.auth.default('jwt');

  server.ext(localizationMiddleware);

  server.ext({
    type: 'onPreResponse',
    method: async (request, h) => {
      if (request.response && 'isBoom' in request.response && request.response.message !== 'Invalid request payload input') {
        if (request.response.isServer) {
          request.response.output.payload.message = request.response.message;
        }
      }
      return h.continue;
    },
  });

  //========== Routes Registration ============//

  server.route([...defaultRoutes.map((r) => prefixRoutes(r)).flat()]);

  server.route({
    method: 'GET',
    path: '/',
    options: {
      auth: false,
    },
    handler: function (request, h) {
      const localizedMessage = request.i18n?.hello || 'Hello!';
      return h.response(localizedMessage).code(200);
    },
  });

  server.route({
    method: 'GET',
    path: '/public/{file*}',
    options: {
      auth: false,
    },
    handler: {
      directory: {
        path: Path.join(__dirname, 'public'),
        listing: false,
        index: false,
      },
    },
  });
  
  await server.register(Inert);

  // ============ ADD SOCKET.IO SETUP HERE ============
  // Setup Socket.IO BEFORE starting the server
  const io = setupSocketIO(server);
  console.log('✅ Socket.IO initialized on /ai namespace');
  // ==================================================

  await server.start();
  console.log(`🚀 Server running on ${server.info.uri}`);

  // Handle graceful shutdown
  const gracefulShutdown = async () => {
    console.log('Shutting down gracefully...');
    try {
      // ← ADD: Disconnect Socket.IO before shutdown
      io.close(() => {
        console.log('Socket.IO closed.');
      });
      
      await server.stop({ timeout: 10000 });
      await sequelize.close();
      console.log('Server and Sequelize connection closed.');
      process.exit(0);
    } catch (err) {
      console.error('Error during shutdown:', err);
      process.exit(1);
    }
  };

  process.on('SIGTERM', gracefulShutdown);
  process.on('SIGINT', gracefulShutdown);
};

process.on('unhandledRejection', (err) => {
  console.log(err);
  process.exit(1);
});

init();