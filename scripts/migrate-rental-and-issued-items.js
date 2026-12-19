const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

function isRental(value) {
  return /^R/i.test(String(value ?? '').trim());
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
    const employees = db.collection('employees');
    const assets = db.collection('assets');

    const employeeDocs = await employees.find({}, { projection: { empno: 1, employment: 1, issuedItems: 1 } }).toArray();
    let employeesUpdated = 0;
    for (const doc of employeeDocs) {
      const rental = isRental(doc.empno);
      const employmentType = rental ? 'rental' : doc.employment?.employmentType || 'own';
      const result = await employees.updateOne(
        { _id: doc._id },
        {
          $set: {
            schemaVersion: 3,
            workforceType: rental ? 'rental' : 'own',
            'employment.employmentType': employmentType,
            issuedItems: Array.isArray(doc.issuedItems) ? doc.issuedItems : [],
          },
        }
      );
      employeesUpdated += result.modifiedCount;
    }

    await employees.createIndex({ workforceType: 1 }, { name: 'workforceType_1' });
    await employees.createIndex({ 'employment.employmentType': 1 }, { name: 'employment_type_1' });

    let assetsUpdated = 0;
    if ((await db.listCollections({ name: 'assets' }).toArray()).length > 0) {
      const assetDocs = await assets.find({}, { projection: { assetnumber: 1 } }).toArray();
      for (const doc of assetDocs) {
        const result = await assets.updateOne(
          { _id: doc._id },
          { $set: { isRental: isRental(doc.assetnumber) } }
        );
        assetsUpdated += result.modifiedCount;
      }
      await assets.createIndex({ isRental: 1 }, { name: 'isRental_1' });
    }

    console.log(
      JSON.stringify(
        {
          dbName,
          employees: employeeDocs.length,
          employeesUpdated,
          rentalEmployees: employeeDocs.filter((doc) => isRental(doc.empno)).length,
          assetsUpdated,
        },
        null,
        2
      )
    );
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
