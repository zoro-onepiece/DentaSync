import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';

/**
 * Token payload intentionally carries clinic_id so tenant isolation is
 * anchored to the signed token, not to a client-supplied header.
 */
export const signToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      clinic_id: user.clinic_id,
      role: user.role,
      name: user.full_name,
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );

export const verifyToken = (token) => jwt.verify(token, config.jwt.secret);
