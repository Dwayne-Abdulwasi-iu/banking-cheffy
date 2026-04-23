const fs = require('fs');
const { MongoClient } = require('mongodb');

function readEnvFile(path) {
  try { return fs.readFileSync(path, 'utf8'); } catch (e) { return ''; }
}

async function main() {
  const env = readEnvFile('.env.local');
  const urlMatch = env.match(/DATABASE_URL=(.*)/);
  const nameMatch = env.match(/MONGODB_DB_NAME=(.*)/);
  const uri = (urlMatch && urlMatch[1].trim()) || process.env.DATABASE_URL;
  const dbName = (nameMatch && nameMatch[1].trim()) || process.env.MONGODB_DB_NAME || 'banking';
  if (!uri) { console.error('No DATABASE_URL'); process.exit(2); }
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(dbName);
    const userId = process.argv[2] || '69e920110a44ab324fb2d4c2';
    const accounts = await db.collection('accounts').find({ userId }).toArray();
    console.log('Found', accounts.length, 'accounts');
    console.log(accounts);
  } catch (e) { console.error(e); process.exit(1); } finally { await client.close(); }
}

main();
