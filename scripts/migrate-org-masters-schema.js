const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const SCHEMA_VERSION = 2;

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

async function migrateCollection(db, name) {
  const collections = await db.listCollections({ name }).toArray();
  if (collections.length === 0) {
    return { name, skipped: true, total: 0, updated: 0 };
  }

  const collection = db.collection(name);
  const docs = await collection.find({}).toArray();
  let updated = 0;

  for (const doc of docs) {
    const $set = {};
    const name = String(doc.name ?? '').trim();
    if (!doc.nameKey && name) {
      $set.nameKey = name.toLowerCase();
    }
    if (doc.parentId === undefined) {
      $set.parentId = null;
    }
    if (doc.parentName === undefined) {
      $set.parentName = null;
    }
    if (!Array.isArray(doc.ancestors)) {
      $set.ancestors = [];
    }
    if (typeof doc.level !== 'number') {
      $set.level = Array.isArray(doc.ancestors) ? doc.ancestors.length : 0;
    }
    if (doc.schemaVersion !== SCHEMA_VERSION) {
      $set.schemaVersion = SCHEMA_VERSION;
    }
    if (Object.keys($set).length > 0) {
      await collection.updateOne({ _id: doc._id }, { $set });
      updated += 1;
    }
  }

  await collection.createIndex({ nameKey: 1 }, { unique: true, name: 'nameKey_unique' });
  await collection.createIndex({ parentId: 1 }, { name: 'parentId_1' });

  return {
    name,
    total: await collection.countDocuments(),
    updated,
    migrated: await collection.countDocuments({ schemaVersion: SCHEMA_VERSION }),
  };
}

async function main() {
  loadEnvFile(path.join(process.cwd(), '.env.local'));
  loadEnvFile(path.join(process.cwd(), '.env'));

  const uri = process.env.MIGRATE_MONGODB_URI || process.env.MONGODB_URI;
  const dbName = process.env.MIGRATE_MONGODB_DB || process.env.MONGODB_DB;
  if (!uri || !dbName) {
    throw new Error('Missing MONGODB_URI or MONGODB_DB');
  }

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName);
    const departments = await migrateCollection(db, 'departments');
    const designations = await migrateCollection(db, 'designations');
    console.log(JSON.stringify({ dbName, departments, designations }, null, 2));
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
