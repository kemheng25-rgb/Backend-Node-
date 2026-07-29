import type { User } from '../generated/prisma/client';

// Prisma returns plain objects (no instance methods/hooks like Sequelize's toJSON
// override), so stripping the password hash before a response leaves the service
// layer is a plain helper rather than a model method.
export type UserResponse = Omit<User, 'password'>;

export function toUserResponse(user: User): UserResponse {
  const { password, ...rest } = user;
  return rest;
}
