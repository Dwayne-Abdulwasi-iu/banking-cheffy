import prisma from "@/lib/prisma";
import { getMongoClient } from "@/lib/mongo";

const INTERVAL = Number(process.env.DB_MONITOR_INTERVAL_SECONDS || 60) * 1000;

async function checkMongo() {
  // MongoDB DISABLED in this duplicate version
  return { ok: true, skipped: true };
  // Original MongoDB check commented out:
  /*
  try {
    const client = await getMongoClient();
    const adminDb = client.db();
    // ping
    // @ts-ignore
    await adminDb.command({ ping: 1 });
    return { ok: true };
  } catch (err: any) {
    console.error("DB Monitor: MongoDB connectivity error:", err?.message || err);
    return { ok: false, error: err?.message || String(err) };
  }
  */
}

async function checkPrisma() {
  try {
    // Simple lightweight raw query; works for Postgres
    // Skip if DATABASE_URL points to MongoDB (Prisma not in use) or MongoDB is disabled
    const dbUrl = process.env.DATABASE_URL || "";
    if (dbUrl.startsWith("mongodb") || !dbUrl) return { ok: true, skipped: true };
    // run a simple query
    // @ts-ignore
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  } catch (err: any) {
    console.error("DB Monitor: Prisma connectivity error:", err?.message || err);
    return { ok: false, error: err?.message || String(err) };
  }
}

export async function checkDatabases() {
  const results: any = {};
  try {
    results.mongo = await checkMongo();
  } catch (e: unknown) {
    results.mongo = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  try {
    results.prisma = await checkPrisma();
  } catch (e: unknown) {
    results.prisma = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  const unhealthy = Object.values(results).some((r: any) => r && r.ok === false);
  if (unhealthy) {
    console.warn("DB Monitor: One or more databases are unhealthy:", results);
  } else {
    console.log("DB Monitor: All databases OK");
  }
  return results;
}

let _intervalHandle: NodeJS.Timeout | null = null;
export function startMonitoring() {
  if (_intervalHandle) return;
  // run immediately, then periodically
  void checkDatabases();
  _intervalHandle = setInterval(() => { void checkDatabases(); }, INTERVAL);
}

export function stopMonitoring() {
  if (_intervalHandle) clearInterval(_intervalHandle);
  _intervalHandle = null;
}

export default { startMonitoring, stopMonitoring, checkDatabases };
