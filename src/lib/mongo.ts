// MongoDB client - ENABLED for banking_free instance

import { MongoClient, MongoNetworkError } from "mongodb";

const uri = process.env.DATABASE_URL || "";
if (!uri) {
  // Allow code to import even if env not set; connect will throw when used.
}

let cachedClient: MongoClient | null = null;

async function sleep(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

export async function getMongoClient(): Promise<MongoClient> {
  if (cachedClient) return cachedClient;

  const maxRetries = 6;
  const opts = {
    // Increase server selection a bit to tolerate transient DNS/network issues
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 20000,
    // recommended for modern drivers
    retryWrites: true,
  } as const;

  let attempt = 0;
  while (attempt < maxRetries) {
    attempt++;
    try {
      // Log (masked) connection details for diagnostics
      const mask = (s: string) => {
        if (!s) return s;
        if (s.length <= 12) return s;
        return `${s.slice(0, 6)}...${s.slice(-6)}`;
      };
      console.info(`MongoDB connect attempt ${attempt} — uri=${mask(uri)} opts=${JSON.stringify(opts)}`);

      const client = new MongoClient(uri, opts as any);
      await client.connect();

      // perform an early ping to ensure server is reachable
      try {
        const dbName = process.env.MONGODB_DB_NAME || "banking";
        const pingRes = await client.db(dbName).command({ ping: 1 });
        console.info(`MongoDB ping result for db='${dbName}':`, pingRes);
      } catch (pingErr) {
        console.error('MongoDB ping after connect failed:', pingErr instanceof Error ? pingErr.stack || pingErr.message : String(pingErr));
        // close client and throw so caller can retry/handle
        await client.close().catch(() => {});
        throw pingErr;
      }

      cachedClient = client;
      if (attempt > 1) console.info(`Connected to MongoDB after ${attempt} attempts`);
      else console.info('Connected to MongoDB successfully');
      return client;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      // Log the full error for diagnostics (stack where available)
      console.error(`MongoDB connect attempt ${attempt} failed:`, err instanceof Error ? err.stack || err.message : String(err));
      // If this is a network error, retry; otherwise rethrow
      if (err instanceof MongoNetworkError || /failed to connect|timed out|ENOTFOUND|network|ECONNREFUSED|getaddrinfo/i.test(msg)) {
        if (attempt >= maxRetries) {
          console.error("MongoDB connect: max retries reached");
          throw err;
        }
        // exponential backoff
        await sleep(500 * attempt);
        continue;
      }
      throw err;
    }
  }
  // Shouldn't reach here
  throw new Error("Unable to obtain MongoDB client");
}

// clientPromise for adapters that expect a promise resolving to a connected MongoClient
export const clientPromise: Promise<MongoClient> = getMongoClient();

export async function getDb() {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB_NAME || "banking";
  return client.db(dbName);
}

export default getDb;
