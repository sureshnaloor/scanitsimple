// Run: node --test scripts/test-asset-records.cjs
// In-memory fixtures only. Does not import connection configuration.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};
const { ObjectId } = require('mongodb');
const rules = require('../lib/asset-record-validation.ts');
const { AssetRecordError, getAssetRecordState, saveAssetRecord } = require('../lib/asset-records.ts');
const operational = require('../lib/asset-operational-status.ts');
const now = new Date('2026-12-19T12:00:00Z');

function clone(value) {
  if (value instanceof Date) return new Date(value);
  if (value instanceof ObjectId) return new ObjectId(value);
  if (Array.isArray(value)) return value.map(clone);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clone(v)]));
  return value;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function matches(doc, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$or') return value.some((entry) => matches(doc, entry));
    if (value && typeof value === 'object' && '$exists' in value) return (doc[key] !== undefined) === value.$exists;
    return same(doc[key], value);
  });
}
function fixture(initial) {
  let data = clone(initial);
  let failAssetWrite = false;
  const session = {
    async withTransaction(fn) {
      const before = clone(data);
      try { return await fn(); } catch (error) { data = before; throw error; }
    },
    async endSession() {},
  };
  const db = {
    collection(name) {
      return {
        async findOne(filter) { return clone((data[name] || []).find((row) => matches(row, filter)) || null); },
        find(filter) { return { async toArray() { return clone((data[name] || []).filter((row) => matches(row, filter))); } }; },
        async updateOne(filter, update, options) {
          if (failAssetWrite && name === 'assets') throw new Error('injected asset write failure');
          const rows = data[name] ||= [];
          let doc = rows.find((row) => matches(row, filter));
          if (!doc && options?.upsert) {
            doc = { ...clone(filter), ...clone(update.$setOnInsert) };
            rows.push(doc);
          } else if (!doc) return { matchedCount: 0 };
          for (const [key, value] of Object.entries(update.$set || {})) {
            const parts = key.split('.');
            let target = doc;
            for (const part of parts.slice(0, -1)) target = target[part] ||= {};
            target[parts.at(-1)] = clone(value);
          }
          return { matchedCount: 1 };
        },
      };
    },
  };
  return { db, client: { startSession: () => session }, data: () => data, failAssetWrite: () => { failAssetWrite = true; } };
}
const custody = (extra = {}) => ({
  employeenumber: '1001', employeename: 'Employee', locationType: 'project_site',
  actualUserNo: '1001', actualUserName: 'Employee',
  project: 'P1', location: 'Riyadh site', custodyfrom: '2026-12-01',
  custodyto: null, documentnumber: 'DOC1', ...extra,
});
const calibration = (extra = {}) => ({
  calibrationRequired: 'Required', calibratedby: 'Lab', calibrationdate: '2026-12-01',
  calibrationtodate: '2026-12-25', calibcertificate: 'CERT1', ...extra,
});
const setup = (asset = {}, extra = {}) => fixture({
  assets: [{ _id: 'asset1', assetnumber: 'A1', ...asset }],
  employees: [{ _id: 'employee1', empno: '1001', empname: 'Employee', active: 'Y' }],
  ...extra,
});
const state = (f, kind = 'custody', at = now) => getAssetRecordState(f.db, 'A1', kind, { now: at });
const save = (f, kind, method, input, extra = {}) => saveAssetRecord(f.db, f.client, 'A1', kind, { method, input, now, ...extra });
const conflict = (promise, status = 409) => assert.rejects(promise, (e) => e instanceof AssetRecordError && e.status === status);

test('custody alerts distinguish current records from absent or historical custody', () => {
  assert.equal(operational.hasCurrentCustody(null), false);
  assert.equal(operational.hasCurrentCustody({}), false);
  assert.equal(operational.hasCurrentCustody(custody()), true);
  assert.equal(operational.hasCurrentCustody(custody({ custodyto: '2026-12-10' })), false);
  assert.equal(operational.hasCurrentCustody(custody({ isHistory: true })), false);
});

test('calibration alert validity handles absent, expired, malformed and future records', () => {
  assert.equal(operational.hasCurrentCalibration(null, now), false);
  assert.equal(operational.hasCurrentCalibration(calibration({ calibrationtodate: '2026-12-18' }), now), false);
  assert.equal(operational.hasCurrentCalibration(calibration({ calibrationtodate: '2026-12-19' }), now), true);
  assert.equal(operational.hasCurrentCalibration(calibration({ calibrationtodate: null }), now), false);
  assert.equal(operational.hasCurrentCalibration(calibration({ isHistory: true }), now), false);
  assert.equal(operational.hasCurrentCalibration(calibration({ calibrationdate: '2026-12-20' }), now), false);
  assert.equal(operational.hasCurrentCalibration(calibration({ calibrationRequired: 'Not Required' }), now), false);
  assert.equal(operational.hasCurrentCalibration({ calibrationfromdate: '2026-12-01', calibrationtodate: '2026-12-25' }, now), true);
  assert.equal(operational.hasCurrentCalibration(calibration({ calibrationtodate: '2026-12-19' }), new Date('2026-12-19T21:00:00Z')), false);
});

test('only MME with the required checkbox checked receives calibration warnings', () => {
  const missing = { hasCurrentCustody: false, hasCurrentCalibration: false };
  assert.deepEqual(operational.assetAlertConditions({ isMme: true, calibration: { required: true } }, missing), { custody: true, calibration: true });
  assert.deepEqual(operational.assetAlertConditions({ isMme: false, calibration: { required: true } }, missing), { custody: true, calibration: false });
  assert.deepEqual(operational.assetAlertConditions({ isMme: true, calibration: { required: false } }, missing), { custody: true, calibration: false });
  assert.deepEqual(operational.assetAlertConditions({ isMme: true, calibration: { required: true } }, { hasCurrentCustody: true, hasCurrentCalibration: true }), { custody: false, calibration: false });
});

test('asset detail alert metadata uses lifecycle current records, not stale embedded history', async () => {
  const Module = require('node:module');
  const originalLoad = Module._load;
  const asset = {
    assetnumber: 'A1', isMme: true, calibration: { required: true },
    currentCustody: custody({ custodyto: '2026-12-10' }),
    currentCalibration: calibration({ calibrationtodate: '2026-12-18' }),
  };
  const states = {
    custody: { current: null, history: [asset.currentCustody] },
    calibration: { current: null, history: [asset.currentCalibration] },
  };
  const calls = [];
  Module._load = function (request, parent, isMain) {
    if (request === 'next-auth') return { getServerSession: async () => null };
    if (request.endsWith('/[...nextauth]/auth')) return { authOptions: {} };
    if (request === '@/lib/mongodb') return { connectToDatabase: async () => ({ db: {} }) };
    if (request === '@/lib/api-response') return {
      apiJson: (body, options) => new Response(JSON.stringify(body), options),
      apiGuestJson: (body, options) => new Response(JSON.stringify(body), options),
    };
    if (request === '@/lib/unified-assets') return { findAsset: async () => asset };
    if (request === '@/lib/asset-records') return {
      getAssetRecordState: async (_db, _number, kind) => { calls.push(kind); return states[kind]; },
    };
    if (request === '@/lib/asset-operational-status') return {
      ...operational, hasCurrentCalibration: (row) => operational.hasCurrentCalibration(row, now),
    };
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    const route = require('../app/api/unified-assets/[assetnumber]/route.ts');
    const get = async () => (await route.GET(new Request('http://localhost/api/unified-assets/A1'), { params: { assetnumber: 'A1' } })).json();
    assert.deepEqual((await get()).operationalStatus, { hasCurrentCustody: false, hasCurrentCalibration: false });
    states.custody.current = custody();
    states.calibration.current = calibration();
    assert.deepEqual((await get()).operationalStatus, { hasCurrentCustody: true, hasCurrentCalibration: true });
    asset.isMme = false;
    calls.length = 0;
    assert.equal((await get()).operationalStatus.hasCurrentCalibration, false);
    assert.deepEqual(calls, ['custody']);
  } finally {
    Module._load = originalLoad;
  }
});

test('custody mandatory fields and type-specific locations share precise errors', () => {
  assert.equal(rules.validateCustodyRecord(custody()), null);
  for (const [field, expected] of [['employeenumber', 'employee'], ['actualUserNo', 'actualUser'], ['locationType', 'locationType'], ['custodyfrom', 'custodyFrom'], ['documentnumber', 'document'], ['project', 'project'], ['location', 'projectLocation']]) {
    assert.equal(rules.validateCustodyRecord(custody({ [field]: '' })), rules.ASSET_RECORD_ERRORS[expected]);
  }
  assert.equal(rules.validateCustodyRecord(custody({ locationType: 'warehouse' })), rules.ASSET_RECORD_ERRORS.warehouse);
  assert.equal(rules.validateCustodyRecord(custody({ locationType: 'camp/office' })), rules.ASSET_RECORD_ERRORS.office);
  assert.equal(rules.validateCustodyRecord(custody({ locationType: 'office', campOfficeLocation: 'Office' })), null);
});

test('strict dates reject rollovers, invalid end dates, and reversed ranges', () => {
  assert.equal(rules.parseRecordDate('2026-02-31'), null);
  assert.equal(rules.parseRecordDate('2026-02-29T12:00:00Z'), null);
  assert.equal(rules.parseRecordDate(12345), null);
  assert.match(rules.validateCustodyRecord(custody({ custodyto: 'not a date' })), /invalid/);
  assert.match(rules.validateCustodyRecord(custody({ custodyto: '2026-11-30' })), /on or after/);
  assert.equal(rules.validateCustodyRecord(custody({ custodyto: '2026-12-01' })), null);
  assert.equal(rules.validateCustodyRecord(custody({ custodyfrom: '2026-12-01T10:00:00Z', custodyto: '2026-12-01' })), null);
  assert.equal(rules.isCustodyClosed({ custodyto: 'invalid legacy closing date' }), true);
});

test('required calibration fields and Not Required exemption', () => {
  assert.equal(rules.validateCalibrationRecord(calibration()), null);
  for (const [field, expected] of [['calibratedby', 'calibratedBy'], ['calibrationdate', 'calibrationFrom'], ['calibrationtodate', 'calibrationTo'], ['calibcertificate', 'certificate']]) {
    assert.equal(rules.validateCalibrationRecord(calibration({ [field]: '' })), rules.ASSET_RECORD_ERRORS[expected]);
  }
  assert.equal(rules.validateCalibrationRecord({ calibrationRequired: 'Not Required' }), null);
  assert.equal(rules.isCalibrationExpired({ calibrationRequired: 'Not Required', calibrationtodate: '2020-01-01' }, now), false);
  assert.match(rules.validateCalibrationRecord(calibration({ calibrationtodate: '2026-11-30' })), /on or after/);
});

test('expiry is strict Riyadh calendar-day expiry, including midnight boundary', () => {
  assert.equal(rules.isCalibrationExpired(calibration({ calibrationtodate: '2026-12-19' }), now), false);
  assert.equal(rules.isCalibrationExpired(calibration({ calibrationtodate: '2026-12-18' }), now), true);
  assert.equal(rules.isCalibrationExpired(calibration({ calibrationtodate: '2026-12-19' }), new Date('2026-12-19T20:59:59Z')), false);
  assert.equal(rules.isCalibrationExpired(calibration({ calibrationtodate: '2026-12-19' }), new Date('2026-12-19T21:00:00Z')), true);
});

test('legacy aliases and closed/expired records surface without a migration', async () => {
  const f = setup({
    currentCustody: custody({ custodyto: '2026-12-18', name: 'Employee', employeename: '', sourceId: 'old' }),
    currentCalibration: { calibrationcompany: 'Old lab', calibrationfromdate: '2026-11-01', calibrationtodate: '2026-11-30', certificatenumber: 'OLD' },
  }, {
    equipmentcustody: [{ _id: 'older', assetnumber: 'A1', ...custody({ documentnumber: 'DOC0', custodyto: '2026-12-17' }) }],
    equipmentcalibcertificates: [{ _id: 'older-calibration', assetnumber: 'A1', ...calibration({ calibcertificate: 'OLDER', calibrationtodate: '2026-11-15' }) }],
  });
  const c = await state(f);
  assert.equal(c.current, null);
  assert.equal(c.history.length, 2);
  assert.equal(c.history[0].name, 'Employee');
  assert.ok(c.history.every((row) => row.isHistory));
  const cal = await state(f, 'calibration');
  assert.equal(cal.current, null);
  assert.equal(cal.history.length, 2);
  assert.equal(cal.history[0].calibratedby, 'Old lab');
  assert.equal(cal.history[0].calibcertificate, 'OLD');
});

test('legacy current first and newest five history, stable identity and versions', async () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({
    _id: new ObjectId(), assetnumber: 'A1', ...custody({
      custodyfrom: `2026-12-${String(i + 1).padStart(2, '0')}`,
      custodyto: `2026-12-${String(i + 2).padStart(2, '0')}`, documentnumber: `DOC${i}`,
    }),
  }));
  rows.push({ _id: new ObjectId(), assetnumber: 'A1', ...custody({ documentnumber: 'ACTIVE' }) });
  const f = setup({}, { equipmentcustody: rows });
  const result = await state(f);
  assert.equal(result.current.documentnumber, 'ACTIVE');
  assert.equal(result.history.length, 5);
  assert.equal(result.history[0].documentnumber, 'DOC7');
  assert.deepEqual(result, await state(f));
});

test('sourceId deduplicates legacy copies without collapsing distinct historical IDs', async () => {
  const old = custody({ custodyto: '2026-12-18' });
  const f = setup({ currentCustody: { ...old, sourceId: 'old' } }, {
    equipmentcustody: [{ _id: 'old', assetnumber: 'A1', ...old }, { _id: 'different', assetnumber: 'A1', ...old }],
  });
  assert.equal((await state(f)).history.length, 2);
});

test('POST blocks active custody and calibration instead of overwriting', async () => {
  const f = setup({ currentCustody: custody(), currentCalibration: calibration() });
  await conflict(save(f, 'custody', 'POST', custody({ documentnumber: 'REPLACE' })));
  await conflict(save(f, 'calibration', 'POST', calibration({ calibcertificate: 'REPLACE' })));
  assert.equal(f.data().assets[0].currentCustody.documentnumber, 'DOC1');
});

test('new custody atomically archives closed embedded data including unknown legacy fields', async () => {
  const f = setup({ currentCustody: custody({ custodyto: '2026-12-10', legacyNote: 'must survive' }) });
  const result = await save(f, 'custody', 'POST', custody({ documentnumber: 'NEW' }));
  assert.equal(result.isHistory, false);
  const current = await state(f);
  assert.equal(current.current.documentnumber, 'NEW');
  assert.equal(current.history.length, 1);
  assert.equal(current.history[0].legacyNote, 'must survive');
});

test('transaction rollback prevents history/current split after archive succeeds and update fails', async () => {
  const f = setup({ currentCustody: custody({ custodyto: '2026-12-10', legacyNote: 'keep' }) });
  const before = clone(f.data());
  f.failAssetWrite();
  await assert.rejects(save(f, 'custody', 'POST', custody({ documentnumber: 'NEW' })), /injected/);
  assert.deepEqual(f.data(), before);
});

test('POST retries are idempotent and reused keys reject different payloads', async () => {
  const f = setup({ currentCustody: custody({ custodyto: '2026-12-10' }) });
  const first = await save(f, 'custody', 'POST', custody({ documentnumber: 'NEW' }), { idempotencyKey: 'create-1' });
  const retry = await save(f, 'custody', 'POST', custody({ documentnumber: 'NEW' }), { idempotencyKey: 'create-1' });
  assert.deepEqual(retry, first);
  assert.equal(f.data().equipmentcustody.length, 1);
  await conflict(save(f, 'custody', 'POST', custody({ documentnumber: 'DIFFERENT' }), { idempotencyKey: 'create-1' }));
});

test('PUT needs version, rejects stale edits, closes custody irreversibly without resurrecting legacy rows', async () => {
  const f = setup({}, {
    equipmentcustody: [{ _id: 'legacy-active', assetnumber: 'A1', ...custody() }],
  });
  const initial = (await state(f)).current;
  await conflict(save(f, 'custody', 'PUT', custody()), 428);
  const edited = await save(f, 'custody', 'PUT', { ...initial, documentnumber: 'EDIT' });
  assert.equal(edited.isHistory, false);
  await conflict(save(f, 'custody', 'PUT', { ...initial, documentnumber: 'STALE' }));
  const closed = await save(f, 'custody', 'PUT', { ...edited, custodyto: '2026-12-19' });
  assert.equal(closed.isHistory, true);
  const final = await state(f);
  assert.equal(final.current, null);
  assert.equal(final.history.length, 1);
  assert.equal(final.history[0].documentnumber, 'EDIT');
  await conflict(save(f, 'custody', 'PUT', { ...closed, isHistory: false, custodyto: null }));
  await conflict(save(f, 'custody', 'DELETE', { _id: closed._id, _version: closed._version }));
});

test('history ID cannot target current even with the current version', async () => {
  const f = setup({ currentCustody: custody({ sourceId: 'active' }) }, {
    equipmentcustody: [{ _id: 'history-id', assetnumber: 'A1', ...custody({ custodyto: '2026-12-10' }) }],
  });
  const current = (await state(f)).current;
  await conflict(save(f, 'custody', 'PUT', { ...current, _id: 'history-id', recordId: 'history-id' }));
  await conflict(save(f, 'custody', 'DELETE', { _id: 'history-id', _version: current._version }));
});

test('warehouse employee/custodian must match the canonical assignment aliases', async () => {
  const warehouseId = new ObjectId();
  const f = setup({}, {
    employees: [
      { empno: '1001', empname: 'Employee', active: 'Y', employment: { locationType: 'warehouse', location: 'Dammam' } },
      { empno: '1002', empname: 'Other', active: 'Y', employment: { locationType: 'warehouse', location: 'Jubail' } },
    ],
    locationcities: [{ _id: 'dammam', kind: 'warehouse', name: 'Dammam' }, { _id: 'jubail', kind: 'warehouse', name: 'Jubail' }],
    locations: [{ _id: warehouseId, premisesKind: 'warehouse', locationName: 'Warehouse A', townCity: 'Dammam' }],
  });
  const input = custody({ locationType: 'warehouse', warehouseLocation: warehouseId.toHexString() });
  await conflict(save(f, 'custody', 'POST', { ...input, employeenumber: '1002' }), 400);
  await conflict(save(f, 'custody', 'POST', { ...input, actualUserNo: '1002' }), 400);
  await conflict(save(f, 'custody', 'POST', { ...input, custodianEmpno: '1002' }), 400);
  const saved = await save(f, 'custody', 'POST', input);
  assert.equal(saved.isHistory, false);
  assert.equal(saved.name, 'Employee');
});

test('calibration renewal preserves expired data and Not Required clears obsolete dates', async () => {
  const f = setup({ currentCalibration: calibration({ calibrationtodate: '2026-12-18', extraLegacy: 'preserve' }) });
  const historical = (await state(f, 'calibration')).history[0];
  await conflict(save(f, 'calibration', 'PUT', { ...historical, isHistory: false }));
  await conflict(save(f, 'calibration', 'DELETE', historical));
  const renewed = await save(f, 'calibration', 'POST', calibration({ calibcertificate: 'RENEWAL' }));
  assert.equal(renewed.isHistory, false);
  assert.equal((await state(f, 'calibration')).history[0].extraLegacy, 'preserve');
  const exempt = await save(f, 'calibration', 'PUT', { ...renewed, calibrationRequired: 'Not Required' });
  assert.equal(exempt.calibrationdate, null);
  assert.equal(exempt.calibrationtodate, null);
  assert.equal(f.data().assets[0].calibration.required, false);
});

test('numeric legacy employee numbers work for both selected roles', async () => {
  const f = setup({}, { employees: [{ empno: 1001, empname: 'Numeric employee', active: 'Y' }] });
  const saved = await save(f, 'custody', 'POST', custody());
  assert.equal(saved.employeename, 'Numeric employee');
  assert.equal(saved.actualUserNo, '1001');
  assert.equal(saved.actualUserName, 'Numeric employee');
});

test('canonical warehouse city works without physical premises records', async () => {
  const f = setup({}, {
    employees: [{ empno: '1001', empname: 'Warehouse employee', active: 'Y',
      employment: { locationType: 'warehouse', location: 'Dammam' } }],
    locationcities: [{ _id: 'dammam-city', kind: 'warehouse', name: 'Dammam' }],
    locations: [],
  });
  const saved = await save(f, 'custody', 'POST', custody({
    locationType: 'warehouse', warehouseLocation: 'dammam-city', premisesId: '',
    premisesLabel: 'Dammam', warehouseCity: 'Dammam',
  }));
  assert.equal(saved.isHistory, false);
  assert.equal(saved.actualUserName, 'Warehouse employee');
});

test('DELETE of active record preserves its full snapshot and cannot erase history', async () => {
  const f = setup({ currentCustody: custody({ legacyDetail: 'keep me' }) });
  const current = (await state(f)).current;
  const removed = await save(f, 'custody', 'DELETE', current);
  assert.equal(removed.isHistory, true);
  const result = await state(f);
  assert.equal(result.current, null);
  assert.equal(result.history[0].legacyDetail, 'keep me');
  assert.equal(result.history[0].documentnumber, 'DOC1');
  await conflict(save(f, 'custody', 'DELETE', result.history[0]));
});

test('new historical submissions stay historical and retry without duplication', async () => {
  const f = setup();
  const closed = custody({ custodyto: '2026-12-10' });
  const first = await save(f, 'custody', 'POST', closed);
  const retry = await save(f, 'custody', 'POST', closed);
  assert.equal(first.isHistory, true);
  assert.deepEqual(retry, first);
  assert.equal((await state(f)).current, null);
  assert.equal(f.data().equipmentcustody.length, 1);
  const expired = await save(f, 'calibration', 'POST', calibration({ calibrationtodate: '2026-12-18' }));
  assert.equal(expired.isHistory, true);
  assert.equal((await state(f, 'calibration')).current, null);
});

test('expired raw and duplicate embedded/legacy copies remain visible only once after renewal', async () => {
  const legacy = { _id: new ObjectId(), assetnumber: 'A1', ...calibration({ calibrationtodate: '2026-12-18' }) };
  const { _id, ...embedded } = legacy;
  const f = setup({ currentCalibration: { ...embedded, sourceId: _id.toHexString() } }, {
    equipmentcalibcertificates: [legacy],
  });
  await save(f, 'calibration', 'POST', calibration({ calibcertificate: 'NEW' }));
  assert.equal((await state(f, 'calibration')).history.length, 1);
  assert.equal(f.data().equipmentcalibcertificates.length, 2);
  assert.equal(f.data().equipmentcalibcertificates[0].calibrationtodate, '2026-12-18');
});

test('route auth, JSON shape, array GET and historical query-ID protection', async () => {
  const Module = require('node:module');
  const originalLoad = Module._load;
  let signedIn = false;
  let connectionCalls = 0;
  const f = setup({ currentCustody: custody({ sourceId: 'active' }) }, {
    equipmentcustody: [{ _id: 'closed-id', assetnumber: 'A1', ...custody({ custodyto: '2026-12-10' }) }],
  });
  const json = (data, options) => new Response(JSON.stringify(data), options);
  Module._load = function (request, parent, isMain) {
    if (request === '@/lib/mongodb') return { connectToDatabase: async () => { connectionCalls++; return f; } };
    if (request === '@/lib/access-control') return { getAccessContext: async () => ({ isSignedIn: signedIn, session: { user: { email: 'fixture@example.com' } } }) };
    if (request === '@/lib/api-response') return { apiJson: json, apiGuestJson: json };
    if (request === '@/lib/asset-records') return { AssetRecordError, getAssetRecordState, saveAssetRecord };
    return originalLoad.call(this, request, parent, isMain);
  };
  let routes;
  try {
    routes = [
      require('../app/api/custody/[assetnumber]/route.ts'),
      require('../app/api/calibrations/[assetnumber]/route.ts'),
    ];
  } finally { Module._load = originalLoad; }
  const context = { params: { assetnumber: 'A1' } };
  for (const route of routes) {
    for (const method of ['POST', 'PUT', 'DELETE']) {
      const response = await route[method](new Request('http://fixture/api/A1', { method, body: '{}' }), context);
      assert.equal(response.status, 401);
    }
  }
  assert.equal(connectionCalls, 0);
  signedIn = true;
  for (const route of routes) {
    for (const body of ['{', 'null', '[]', '"not an object"']) {
      const invalid = await route.POST(new Request('http://fixture/api/A1', { method: 'POST', body }), context);
      assert.equal(invalid.status, 400);
    }
  }
  const response = await routes[0].GET(new Request('http://fixture/api/A1'), context);
  const rows = await response.json();
  assert.ok(Array.isArray(rows));
  assert.equal(rows[0].isHistory, false);
  assert.equal(rows[1].isHistory, true);
  const forbidden = await routes[0].DELETE(new Request('http://fixture/api/A1?id=closed-id', {
    method: 'DELETE', headers: { 'If-Match': rows[0]._version },
  }), context);
  assert.equal(forbidden.status, 409);
  assert.equal((await state(f)).current._id, 'active');
});
