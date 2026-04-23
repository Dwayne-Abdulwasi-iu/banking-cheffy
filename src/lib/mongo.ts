import { MongoClient } from "mongodb";

const uri = process.env.DATABASE_URL || "";
if (!uri) {
  // Allow code to import even if env not set; connect will throw when used.
}

let cachedClient: MongoClient | null = null;

export async function getMongoClient(): Promise<MongoClient> {
  if (cachedClient) return cachedClient;
  const client = new MongoClient(uri);
  await client.connect();
  cachedClient = client;
  return client;
}

// clientPromise for adapters that expect a promise resolving to a connected MongoClient
export const clientPromise: Promise<MongoClient> = getMongoClient();

export async function getDb() {
  const client = await getMongoClient();
  const dbName = process.env.MONGODB_DB_NAME || "banking";
  return client.db(dbName);
}

export default getDb;
