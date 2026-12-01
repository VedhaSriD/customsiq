import { Types } from 'mongoose';

export interface AuthenticatedUser {
  id: string;
  _id: Types.ObjectId;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
