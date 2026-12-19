const fs = require('fs');
const path = require('path');
const { MongoClient } = require('mongodb');

const CALIB_CSV = '/Users/sureshmenon/Downloads/equipment.equipmentcalibcertificates.csv';
const CUSTODY_CSV = '/Users/sureshmenon/Downloads/equipment.equipmentcustody.csv';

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

function parseCsv(filePath) {
  const text = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  const rows = [];
  let i = 0;
  let field = '';
  let row = [];
  let inQuotes = false;
  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += c;
      i += 1;
      continue;
    }
    if (c === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (c === ',') {
      row.push(field);
      field = '';
      i += 1;
      continue;
    }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      i += 1;
      continue;
    }
    field += c;
    i += 1;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift() || [];
  return rows.map((values) => Object.fromEntries(header.map((key, index) => [key, values[index] ?? ''])));
}

function text(value) {
  return String(value ?? '').trim();
}

function parseDate(value) {
  const raw = text(value);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function timeValue(value) {
  const date = parseDate(value);
  return date ? date.getTime() : 0;
}

function latestCalibration(rows) {
  return [...rows].sort((a, b) => {
    const left = timeValue(a.calibrationdate) || timeValue(a.calibrationtodate) || timeValue(a.createdat);
    const right = timeValue(b.calibrationdate) || timeValue(b.calibrationtodate) || timeValue(b.createdat);
    if (right !== left) return right - left;
    return timeValue(b.createdat) - timeValue(a.createdat);
  })[0];
}

function isOpenCustody(row) {
  const value = text(row.custodyto).toLowerCase();
  return !value || value === 'null' || value === 'none';
}

function latestOpenCustody(rows) {
  const open = rows.filter(isOpenCustody);
  if (!open.length) return null;
  return [...open].sort((a, b) => {
    const left = timeValue(a.custodyfrom) || timeValue(a.createdat);
    const right = timeValue(b.custodyfrom) || timeValue(b.createdat);
    if (right !== left) return right - left;
    return timeValue(b.createdat) - timeValue(a.createdat);
  })[0];
}

function serializeCalibration(row) {
  const required = text(row.calibrationRequired) !== 'Not Required';
  return {
    calibrationRequired: required ? 'Required' : 'Not Required',
    idleCalibrationDuration: text(row.idleCalibrationDuration),
    idlePeriodFrom: parseDate(row.idlePeriodFrom),
    idlePeriodTo: parseDate(row.idlePeriodTo),
    calibratedby: text(row.calibratedby),
    calibrationdate: parseDate(row.calibrationdate),
    calibrationtodate: parseDate(row.calibrationtodate),
    calibrationpo: text(row.calibrationpo),
    calibfile: text(row.calibfile),
    calibcertificate: text(row.calibcertificate),
    createdby: text(row.createdby),
    createdat: parseDate(row.createdat),
    sourceId: text(row._id),
  };
}

function serializeCustody(row) {
  return {
    employeenumber: text(row.employeenumber),
    employeename: text(row.employeename),
    name: text(row.employeename),
    locationType: text(row.locationType),
    custodyCity: text(row.custodyCity),
    premisesId: text(row.premisesId),
    premisesLabel: text(row.premisesLabel),
    floorRoom: text(row.floorRoom),
    occupant: text(row.occupant),
    custodyRemark: text(row.custodyRemark),
    rackBinPallet: text(row.rackBinPallet),
    shedRoomNumber: text(row.shedRoomNumber),
    custodianDetail: text(row.custodianDetail),
    containerNumberRack: text(row.containerNumberRack),
    warehouseCity: text(row.warehouseCity),
    warehouseLocation: text(row.warehouseLocation),
    departmentLocation: text(row.departmentLocation),
    campOfficeLocation: text(row.campOfficeLocation),
    location: text(row.location),
    project: text(row.project),
    projectname: text(row.projectname),
    custodyfrom: parseDate(row.custodyfrom),
    custodyto: null,
    documentnumber: text(row.documentnumber),
    createdat: parseDate(row.createdat),
    createdby: text(row.createdby),
    employeeDepartment: text(row.employeeDepartment),
    projectDepartment: text(row.projectDepartment),
    actualUserIdNumber: text(row.actualUserIdNumber),
    actualUserName: text(row.actualUserName),
    actualUserNo: text(row.actualUserNo),
    actualUserType: text(row.actualUserType),
    sourceId: text(row._id),
  };
}

async function main() {
  loadEnvFile(path.join(__dirname, '..', '.env'));
  const uri = process.env.MONGODB_URI || '';
  const dbName = process.env.MONGODB_DB || '';
  if (!uri.includes('scanitsimple.efh2now.mongodb.net')) {
    throw new Error('Refusing to write: MongoDB URI is not the ScanItSimple cluster.');
  }
  if (dbName !== 'equipment') {
    throw new Error('Refusing to write: database is not equipment.');
  }

  const calibRows = parseCsv(CALIB_CSV);
  const custodyRows = parseCsv(CUSTODY_CSV);
  const calibByAsset = new Map();
  for (const row of calibRows) {
    const assetnumber = text(row.assetnumber);
    if (!assetnumber) continue;
    if (!calibByAsset.has(assetnumber)) calibByAsset.set(assetnumber, []);
    calibByAsset.get(assetnumber).push(row);
  }
  const custodyByAsset = new Map();
  for (const row of custodyRows) {
    const assetnumber = text(row.assetnumber);
    if (!assetnumber) continue;
    if (!custodyByAsset.has(assetnumber)) custodyByAsset.set(assetnumber, []);
    custodyByAsset.get(assetnumber).push(row);
  }

  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
  await client.connect();
  const db = client.db(dbName);
  const assets = db.collection('assets');
  const existing = new Set(await assets.distinct('assetnumber'));

  const ops = [];
  let calibMatched = 0;
  let calibMissing = 0;
  let custodyMatched = 0;
  let custodyMissing = 0;
  let custodySkippedClosed = 0;

  for (const [assetnumber, rows] of calibByAsset.entries()) {
    if (!existing.has(assetnumber)) {
      calibMissing += 1;
      continue;
    }
    const latest = serializeCalibration(latestCalibration(rows));
    ops.push({
      updateOne: {
        filter: { assetnumber },
        update: {
          $set: {
            currentCalibration: latest,
            'calibration.required': latest.calibrationRequired === 'Required',
            'calibration.idlePeriodFrom': latest.idlePeriodFrom,
            'calibration.idlePeriodTo': latest.idlePeriodTo,
            'calibration.idleCalibrationDuration': latest.idleCalibrationDuration,
            updatedAt: new Date(),
          },
        },
      },
    });
    calibMatched += 1;
  }

  for (const [assetnumber, rows] of custodyByAsset.entries()) {
    const current = latestOpenCustody(rows);
    if (!current) {
      custodySkippedClosed += 1;
      continue;
    }
    if (!existing.has(assetnumber)) {
      custodyMissing += 1;
      continue;
    }
    ops.push({
      updateOne: {
        filter: { assetnumber },
        update: {
          $set: {
            currentCustody: serializeCustody(current),
            updatedAt: new Date(),
          },
        },
      },
    });
    custodyMatched += 1;
  }

  let modified = 0;
  for (let i = 0; i < ops.length; i += 500) {
    const result = await assets.bulkWrite(ops.slice(i, i + 500), { ordered: false });
    modified += result.modifiedCount;
  }

  const withCalib = await assets.countDocuments({ currentCalibration: { $exists: true } });
  const withCustody = await assets.countDocuments({ currentCustody: { $exists: true } });
  const sample = await assets.findOne(
    { assetnumber: '504306' },
    { projection: { assetnumber: 1, currentCalibration: 1, currentCustody: 1, calibration: 1 } }
  );

  console.log(JSON.stringify({
    calibCsvRows: calibRows.length,
    custodyCsvRows: custodyRows.length,
    calibMatched,
    calibMissing,
    custodyMatched,
    custodyMissing,
    custodySkippedClosed,
    bulkOps: ops.length,
    modified,
    assetsWithCalibration: withCalib,
    assetsWithCustody: withCustody,
    sample504306: sample,
  }, null, 2));

  await client.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
