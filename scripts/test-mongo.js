const fs = require('fs');
const { MongoClient } = require('mongodb');

function readEnvFile(path) {
  try {
    return fs.readFileSync(path, 'utf8');
  } catch (e) {
    return '';
  }
}

async function main() {
  const env = readEnvFile('.env.local');
  const urlMatch = env.match(/DATABASE_URL=(.*)/);
  const nameMatch = env.match(/MONGODB_DB_NAME=(.*)/);
  const uri = (urlMatch && urlMatch[1].trim()) || process.env.DATABASE_URL;
  const dbName = (nameMatch && nameMatch[1].trim()) || process.env.MONGODB_DB_NAME || 'banking';

  if (!uri) {
    console.error('No DATABASE_URL found in .env.local or environment.');
    process.exit(2);
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    const db = client.db(dbName);
    await db.command({ ping: 1 });
    console.log('MongoDB connection OK — ping succeeded to DB:', dbName);
    process.exit(0);
  } catch (err) {
    console.error('MongoDB connection failed:', err.message || err);
    process.exit(1);
  } finally {
    await client.close().catch(() => {});
  }
}

main();
