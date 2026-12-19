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

function text(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function splitFullName(fullName) {
  const parts = fullName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: '', middle: '', last: '' };
  if (parts.length === 1) return { first: parts[0], middle: '', last: '' };
  return {
    first: parts[0],
    middle: parts.slice(1, -1).join(' '),
    last: parts[parts.length - 1],
  };
}

function migrateDoc(doc) {
  const fullName = text(doc.legalName?.full) || text(doc.empname);
  const split = splitFullName(fullName);
  const department = text(doc.employment?.department) || text(doc.department);
  const designation = text(doc.employment?.designation) || text(doc.designation);
  const email = text(doc.contact?.email) || text(doc.email);
  const phone = text(doc.contact?.mobile) || text(doc.phone);
  const active = text(doc.active).toUpperCase() === 'N' ? 'N' : 'Y';
  const status = text(doc.employment?.status) || (active === 'N' ? 'inactive' : 'active');

  return {
    schemaVersion: SCHEMA_VERSION,
    empno: text(doc.empno),
    empname: fullName,
    legalName: {
      first: text(doc.legalName?.first) || split.first,
      middle: text(doc.legalName?.middle) || split.middle,
      last: text(doc.legalName?.last) || split.last,
      full: fullName,
      arabic: text(doc.legalName?.arabic),
    },
    identityDocuments: Array.isArray(doc.identityDocuments) ? doc.identityDocuments : [],
    dob: text(doc.dob),
    gender: text(doc.gender),
    nationality: text(doc.nationality),
    maritalStatus: text(doc.maritalStatus),
    bloodGroup: text(doc.bloodGroup),
    photoUrl: text(doc.photoUrl),
    contact: {
      mobile: phone,
      email,
      personalEmail: text(doc.contact?.personalEmail),
      emergencyContactName: text(doc.contact?.emergencyContactName),
      emergencyContactRelation: text(doc.contact?.emergencyContactRelation),
      emergencyContactPhone: text(doc.contact?.emergencyContactPhone),
      currentAddress: text(doc.contact?.currentAddress),
      homeCountryAddress: text(doc.contact?.homeCountryAddress),
    },
    employment: {
      department,
      designation,
      grade: text(doc.employment?.grade),
      trade: text(doc.employment?.trade),
      position: text(doc.employment?.position),
      managerEmpno: text(doc.employment?.managerEmpno),
      location: text(doc.employment?.location),
      costCenter: text(doc.employment?.costCenter),
      employmentType: text(doc.employment?.employmentType) || 'own',
      vendor: text(doc.employment?.vendor),
      joinDate: text(doc.employment?.joinDate),
      confirmationDate: text(doc.employment?.confirmationDate),
      exitDate: text(doc.employment?.exitDate),
      status,
    },
    compliance: {
      gosiNumber: text(doc.compliance?.gosiNumber),
      iqamaProfession: text(doc.compliance?.iqamaProfession),
      sponsorName: text(doc.compliance?.sponsorName),
      qiwaContractRef: text(doc.compliance?.qiwaContractRef),
      medicalInsurancePolicy: text(doc.compliance?.medicalInsurancePolicy),
      medicalInsuranceExpiry: text(doc.compliance?.medicalInsuranceExpiry),
      medicalFitnessExpiry: text(doc.compliance?.medicalFitnessExpiry),
      safetyInductionExpiry: text(doc.compliance?.safetyInductionExpiry),
    },
    department,
    designation,
    email,
    phone,
    active,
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
    const collections = await db.listCollections({ name: 'employees' }).toArray();
    if (collections.length === 0) {
      console.log(`No employees collection in ${dbName}; nothing to migrate.`);
      return;
    }

    const collection = db.collection('employees');
    const total = await collection.countDocuments();
    const cursor = collection.find({});
    let updated = 0;
    let batch = [];

    while (await cursor.hasNext()) {
      const doc = await cursor.next();
      batch.push({
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: migrateDoc(doc) },
        },
      });

      if (batch.length >= 500) {
        const result = await collection.bulkWrite(batch, { ordered: false });
        updated += result.modifiedCount;
        batch = [];
      }
    }

    if (batch.length > 0) {
      const result = await collection.bulkWrite(batch, { ordered: false });
      updated += result.modifiedCount;
    }

    const indexes = await collection.indexes();
    const empnoIndex = indexes.find((index) => index.key && index.key.empno === 1 && Object.keys(index.key).length === 1);
    if (empnoIndex && !empnoIndex.unique) {
      await collection.dropIndex(empnoIndex.name);
    }
    await collection.createIndex({ empno: 1 }, { unique: true, name: 'empno_unique' });
    await collection.createIndex(
      { 'identityDocuments.number': 1 },
      { name: 'identity_document_number', sparse: true }
    );
    await collection.createIndex({ nationality: 1 }, { name: 'nationality_1' });
    await collection.createIndex({ 'employment.status': 1 }, { name: 'employment_status_1' });

    const migrated = await collection.countDocuments({ schemaVersion: SCHEMA_VERSION });
    const sample = await collection.findOne({}, { projection: { empno: 1, empname: 1, legalName: 1, employment: 1, contact: 1, schemaVersion: 1 } });
    console.log(JSON.stringify({ dbName, total, updated, migrated, sample }, null, 2));
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
