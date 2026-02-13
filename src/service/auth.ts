import { Request, ResponseToolkit } from '@hapi/hapi';
import { Role } from './../models/role'; // Import Role model
import { User } from './../models/user';
import { Consultant } from '../models/consultant';

var jwt = require('jsonwebtoken');
var Boom = require('@hapi/boom');
var bcrypt = require('bcryptjs');

// Function to generate JWT token
export const generateToken = (user: any) => {
  try {
    const tokenPayload = {
      userId: user.userId,
      userName: user.userName,
      email: user.email,
      phoneNumber: user.phoneNumber,
      role: user.role,
      scope: [user.role.title || ''],
    };

    return jwt.sign(tokenPayload, process.env.JWT_SECRET as string, {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRATION,
    });
  } catch (err) {
    throw Boom.badImplementation('Error generating token', err);
  }
};

// Function to validate the JWT token and check the user
export const validateAccessToken = async (artifacts: any, request: Request, h: ResponseToolkit) => {
  let loggedIn: User | null = null;
  const { userId, scope } = artifacts?.decoded?.payload;

  if (userId) {
    loggedIn = await User.findOne({
      where: {
        userId,
      },
      include: [{ model: Role, as: 'role' }],
    });
  }

  if (!loggedIn) {
    return { isValid: false, response: h.response({ message: request.i18n.credentials_invalid }).code(403) };
  }

  if (!request.path.includes('onboardingConsultant') && !request.path.includes('me') && !request.path.includes('languages') && !request.path.includes('services')) {
    {
      if (loggedIn?.role?.title === 'consultant') {
        const consultant = await Consultant.findOne({
          where: {
            userId: loggedIn.userId,
          },
        });
        if (!consultant?.status) {
          return { isValid: false, response: h.response({ message: 'Your user has been deactivated' }).code(403) };
        }
      }
    }
  }

  const allowedScopes = request.route.settings.auth?.access?.[0]?.scope;

  if (!allowedScopes) {
    return { isValid: false, response: h.response({ message: 'Access configuration is missing' }).code(500) };
  }

  const allowedSelection = allowedScopes?.selection;

  if (Array.isArray(allowedSelection)) {
    // If it's an array of scopes in the "selection" field, use .some() to check for any matching scope
    if (!scope || !allowedSelection.some((requiredScope: string) => scope.includes(requiredScope))) {
      return { isValid: false, response: h.response({ message: request.i18n.access_denied }).code(403) };
    }
  } else {
    return { isValid: false, response: h.response({ message: 'Invalid scope format' }).code(500) };
  }

  return { isValid: true, credentials: artifacts?.decoded?.payload };
};

export const checkEmailValidity = async (userName: string, type: string) => {
  let userCount: number = 0;
  if (type === 'user') {
    userCount = await User.count({
      where: {
        userName,
      },
    });
  }

  if (userCount > 0) {
    return { valid: false };
  }

  return { valid: true };
};

// Password management
export const hashPassword = (password: string) => {
  return new Promise<{ passwordHash: string }>(async (resolve, reject) => {
    bcrypt.hash(password, 10).then((hashPassword: any) => {
      resolve({ passwordHash: hashPassword });
    });
  });
};

export const verifyPassword = (password: string, hashed: string) => {
  return new Promise<{ valid: boolean }>(async (resolve, reject) => {
    bcrypt.compare(password, hashed).then((response: boolean) => {
      resolve({ valid: response });
    });
  });
};

// Function to generate random password
export const generateRandomPassword = (minLength: number = 8) => {
  return new Promise<{ password: string }>(async (resolve, reject) => {
    const getRandomChar = (characters: string) => {
      const randomIndex = Math.floor(Math.random() * characters.length);
      return characters[randomIndex];
    };

    const lowercaseLetters = 'abcdefghijklmnopqrstuvwxyz';
    const uppercaseLetters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const numbers = '0123456789';
    const specialChars = '!@#$%^&*()-_=+[]{}|;:,.<>?';

    let password = getRandomChar(lowercaseLetters) + getRandomChar(uppercaseLetters) + getRandomChar(numbers) + getRandomChar(specialChars);

    // Fill the rest of the password with random characters
    const remainingLength = minLength - password.length;
    for (let i = 0; i < remainingLength; i++) {
      const allChars = lowercaseLetters + uppercaseLetters + numbers + specialChars;
      password += getRandomChar(allChars);
    }

    // Shuffle the password characters
    password = password
      .split('')
      .sort(() => Math.random() - 0.5)
      .join('');

    resolve({ password });
  });
};
