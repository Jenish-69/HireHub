export type UserRole = 'STUDENT' | 'RECRUITER' | 'ADMIN';

export type User = {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
};

export type AuthResponse = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: User;
};

export type AuthSession = {
  accessToken: string;
  expiresAt: number;
  user: User;
};

export const authStorageKey = 'hirehub.auth.session';
