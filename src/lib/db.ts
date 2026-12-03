import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma &&
  "systemConfiguration" in globalForPrisma.prisma &&
  "circlePrayerRequest" in globalForPrisma.prisma &&
  "devotionCompletion" in globalForPrisma.prisma
    ? globalForPrisma.prisma
    : new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
      });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
