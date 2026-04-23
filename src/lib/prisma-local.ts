// Local lightweight types to avoid depending on the generated `Prisma` namespace
// These are intentionally permissive but named so we can tighten them later.
import { prisma } from "./prisma";

export type PrismaClientType = typeof prisma;

export type WhereInputLocal = Record<string, unknown>;
export type TransactionWhereInputLocal = Record<string, unknown>;
export type LoanUncheckedCreateInputLocal = Record<string, unknown>;
export type CardUpdateInputLocal = Record<string, unknown>;
export type CardUncheckedCreateInputLocal = Record<string, unknown>;
export type AccountUpdateManyMutationInputLocal = Record<string, unknown>;
export type TransactionUncheckedCreateInputLocal = Record<string, unknown>;
export type UserUpdateInputLocal = Record<string, unknown>;

export default {};
