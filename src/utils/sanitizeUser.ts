import { User } from '@prisma/client';

type UserWithRelations = User & Record<string, unknown>;

export function sanitizeUser<T extends UserWithRelations>(user: T) {
  const { passwordHash, deletedAt, ...safe } = user;
  void passwordHash;
  void deletedAt;
  return safe;
}
