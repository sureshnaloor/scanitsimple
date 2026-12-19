const fs = require('fs');
const path = require('path');
const { MongoClient, ObjectId } = require('mongodb');

const SCHEMA_VERSION = 3;

const DEFAULT_CATEGORY_TREE = [
  { name: 'Facility' },
  { name: 'Software' },
  {
    name: 'Portable Housing Unit',
    children: [
      { name: 'Pre-engineered' },
      { name: 'Container 20 ft' },
      { name: 'Container 40 ft' },
      { name: 'Prefabricated Sheet' },
    ],
  },
  { name: 'Equipment' },
  {
    name: 'Transport',
    children: [
      { name: 'Heavy Vehicle' },
      { name: 'Light Vehicle', children: [{ name: 'Pick-up' }, { name: 'Sedan' }, { name: 'SUV' }] },
    ],
  },
  { name: 'IT Asset' },
];

const SOURCE_COLLECTIONS = [
  { name: 'equipmentandtools', isMme: true, rootCategory: 'Equipment' },
  { name: 'fixedassets', isMme: false, rootCategory: '' },
  { name: 'facilityasset', isMme: false, rootCategory: 'Facility' },
  { name: 'softwareasset', isMme: false, rootCategory: 'Software' },
  { name: 'portableasset', isMme: false, rootCategory: 'Portable Housing Unit' },
  { name: 'transportasset', isMme: false, rootCategory: 'Transport' },
];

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

function text(value) {
  return String(value ?? '').trim();
}

function inferRoot(source, doc) {
  if (source.rootCategory) return source.rootCategory;
  const category = text(doc.assetcategory).toLowerCase();
  if (category.includes('software')) return 'Software';
  if (category.includes('portable')) return 'Portable Housing Unit';
  if (category.includes('facility')) return 'Facility';
  if (category.includes('transport') || category.includes('vehicle')) return 'Transport';
  if (category.includes('it')) return 'IT Asset';
  return text(doc.assetcategory) || 'Equipment';
}

async function seedCategories(db) {
  const collection = db.collection('assetcategories');
  if ((await collection.countDocuments()) > 0) {
    return { seeded: 0, total: await collection.countDocuments() };
  }

  let seeded = 0;
  const insertLevel = async (items, parent) => {
    for (const item of items) {
      const ancestors = parent ? [...parent.ancestors, parent._id] : [];
      const pathNames = parent ? [...parent.path, item.name] : [item.name];
      const result = await collection.insertOne({
        name: item.name,
        nameKey: `${parent ? parent._id.toString() : 'root'}::${item.name.trim().toLowerCase()}`,
        parentId: parent ? parent._id : null,
        parentName: parent ? parent.name : null,
        ancestors,
        path: pathNames,
        level: ancestors.length,
        schemaVersion: 1,
        createdAt: new Date(),
      });
      seeded += 1;
      if (item.children) {
        await insertLevel(item.children, {
          _id: result.insertedId,
          name: item.name,
          ancestors,
          path: pathNames,
        });
      }
    }
  };

  await insertLevel(DEFAULT_CATEGORY_TREE, null);
  await collection.createIndex({ nameKey: 1 }, { unique: true, name: 'nameKey_unique' });
  await collection.createIndex({ parentId: 1 }, { name: 'parentId_1' });
  return { seeded, total: await collection.countDocuments() };
}

function toUnified(doc, source) {
  const attributes = {};
  [
    'plateNumber',
    'chassisNumber',
    'engineNumber',
    'vehicleModel',
    'modelYear',
    'fuelType',
    'portableType',
    'installationLocation',
    'trackerSerialNumber',
    'trackerMake',
    'trackerModel',
    'amcStartDate',
    'amcEndDate',
    'amcCompanyName',
  ].forEach((key) => {
    if (doc[key] !== undefined) attributes[key] = doc[key];
  });

  const rootCategory = inferRoot(source, doc);
  return {
    assetnumber: text(doc.assetnumber),
    assetdescription: text(doc.assetdescription),
    assetstatus: text(doc.assetstatus),
    acquireddate: doc.acquireddate ?? null,
    acquiredvalue: doc.acquiredvalue ?? null,
    assetmanufacturer: text(doc.assetmanufacturer),
    assetmodel: text(doc.assetmodel),
    assetserialnumber: text(doc.assetserialnumber),
    legacyassetnumber: text(doc.legacyassetnumber),
    accessories: doc.accessories ?? '',
    assetnotes: doc.assetnotes ?? '',
    anyotheridentifier: text(doc.anyotheridentifier),
    location: text(doc.location),
    department: text(doc.department),
    assetcategory: text(doc.assetcategory) || rootCategory,
    assetsubcategory: text(doc.assetsubcategory),
    isMme: source.isMme,
    rootCategory,
    categoryId: null,
    categoryPath: [rootCategory, text(doc.assetsubcategory)].filter(Boolean),
    categoryIds: [],
    attributes,
    calibration: {
      required: source.isMme,
      idlePeriodFrom: null,
      idlePeriodTo: null,
      idleCalibrationDuration: '',
    },
    spares: Array.isArray(doc.spares) ? doc.spares : [],
    preventiveSchedule: Array.isArray(doc.preventiveSchedule) ? doc.preventiveSchedule : [],
    schemaVersion: SCHEMA_VERSION,
    sourceCollection: source.name,
    createdAt: doc.createdAt || new Date(),
    updatedAt: new Date(),
    ...attributes,
  };
}

async function importLegacy(db) {
  const assets = db.collection('assets');
  const summary = {};
  for (const source of SOURCE_COLLECTIONS) {
    const exists = await db.listCollections({ name: source.name }).toArray();
    if (exists.length === 0) {
      summary[source.name] = { skipped: true, imported: 0 };
      continue;
    }
    const docs = await db.collection(source.name).find({}).toArray();
    let imported = 0;
    for (const doc of docs) {
      const assetnumber = text(doc.assetnumber);
      if (!assetnumber) continue;
      const existing = await assets.findOne({ assetnumber });
      if (existing) continue;
      await assets.insertOne(toUnified(doc, source));
      imported += 1;
    }
    summary[source.name] = { total: docs.length, imported };
  }
  return summary;
}

async function importMaintenance(db) {
  const assets = db.collection('assets');
  const sources = [
    { name: 'transport_maint_record_preventive', kind: 'preventive' },
    { name: 'transport_maint_record_breakdown', kind: 'breakdown' },
    { name: 'facility_oncall_maintenance', kind: 'oncall' },
    { name: 'portable_modification', kind: 'modification' },
  ];
  const summary = {};
  for (const source of sources) {
    const exists = await db.listCollections({ name: source.name }).toArray();
    if (exists.length === 0) {
      summary[source.name] = { skipped: true, imported: 0 };
      continue;
    }
    const docs = await db.collection(source.name).find({}).toArray();
    let imported = 0;
    for (const doc of docs) {
      const assetnumber = text(doc.assetnumber);
      if (!assetnumber) continue;
      const asset = await assets.findOne({ assetnumber });
      if (!asset) continue;
      const current = Array.isArray(asset.maintenanceRecords) ? asset.maintenanceRecords : [];
      if (current.some((item) => item.legacyId === String(doc._id))) continue;
      const record = {
        ...doc,
        id: new ObjectId().toString(),
        kind: source.kind,
        legacyCollection: source.name,
        legacyId: String(doc._id),
      };
      delete record._id;
      await assets.updateOne(
        { _id: asset._id },
        { $set: { maintenanceRecords: [...current, record] } }
      );
      imported += 1;
    }
    summary[source.name] = { total: docs.length, imported };
  }
  return summary;
}

async function main() {
  loadEnvFile(path.join(process.cwd(), '.env.local'));
  loadEnvFile(path.join(process.cwd(), '.env'));
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB;
  if (!uri || !dbName) throw new Error('Missing MONGODB_URI or MONGODB_DB');

  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName);
    const categories = await seedCategories(db);
    await db.collection('assets').createIndex({ assetnumber: 1 }, { unique: true, name: 'assetnumber_unique' });
    await db.collection('assets').createIndex({ isMme: 1 }, { name: 'isMme_1' });
    await db.collection('assets').createIndex({ rootCategory: 1 }, { name: 'rootCategory_1' });
    await db.collection('assets').createIndex({ categoryIds: 1 }, { name: 'categoryIds_1' });
    const imported = await importLegacy(db);
    const maintenance = await importMaintenance(db);
    console.log(
      JSON.stringify(
        {
          dbName,
          categories,
          assets: await db.collection('assets').countDocuments(),
          imported,
          maintenance,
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
