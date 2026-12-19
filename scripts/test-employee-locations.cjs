// Run with: node --test scripts/test-employee-locations.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');
const { createRequire } = require('node:module');

const root = path.resolve(__dirname, '..');
function loadTs(relative, mocks = {}, cache = new Map()) {
  const filename = path.join(root, relative);
  if (cache.has(filename)) return cache.get(filename).exports;
  const module = { exports: {} };
  cache.set(filename, module);
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const nativeRequire = createRequire(filename);
  new Function('require', 'module', 'exports', output)((name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith('@/')) return loadTs(`${name.slice(2)}.ts`, mocks, cache);
    return nativeRequire(name);
  }, module, module.exports);
  return module.exports;
}

const locations = loadTs('lib/employee-locations.ts');
const schema = loadTs('lib/employee-schema.ts');
const repository = loadTs('lib/employee-repository.ts');

test('employee spreadsheet parser carries Location Type into validation payloads', async () => {
  const XLSX = require('xlsx');
  const filename = path.join(root, 'app/employee-management/page.tsx');
  const source = ts.createSourceFile(filename, fs.readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const declarations = {};
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ['normalizeHeader', 'parseBulkFile'].includes(node.name.getText(source))) {
      declarations[node.name.getText(source)] = node.initializer.getText(source);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  const output = ts.transpileModule(
    `const normalizeHeader = ${declarations.normalizeHeader}; const parseBulkFile = ${declarations.parseBulkFile}; module.exports = parseBulkFile;`,
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }
  ).outputText;
  const module = { exports: {} };
  new Function('XLSX', 'module', output)(XLSX, module);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
    ['Employee Number', 'Employee Name', 'Location Type', 'Location'],
    ['101', 'Warehouse employee', 'warehouse', 'Dammam'],
    ['102', 'Site employee', 'project_site', 'P1'],
  ]), 'Employees');
  const bytes = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  const rows = await module.exports({ arrayBuffer: async () => bytes });
  assert.equal(rows[0].locationType, 'warehouse');
  assert.equal(rows[0].location, 'Dammam');
  assert.equal(rows[1].locationType, 'project_site');
});

const options = locations.buildEmployeeLocationOptions([
  { _id: 'wd', kind: 'warehouse', name: 'Dammam' },
  { _id: 'wj', kind: 'warehouse', name: 'Jubail' },
  { _id: 'wr', kind: 'warehouse', name: 'Riyadh' },
  { _id: 'cd', kind: 'department', name: 'Dammam' },
], [
  { _id: 'wh', premisesKind: 'warehouse', locationName: 'Dammam Warehouse', townCity: 'Dammam' },
  { _id: 'office', premisesKind: 'department', locationName: 'Head Office', buildingTower: 'A', townCity: 'Dammam' },
], [{ _id: 'project', wbs: 'P1', projectname: 'Existing Site' }]);

function matches(document, query) {
  return Object.entries(query).every(([field, condition]) => {
    if (field === '$and') return condition.every((clause) => matches(document, clause));
    if (field === '$or') return condition.some((clause) => matches(document, clause));
    const value = field.split('.').reduce((record, key) => record?.[key], document);
    if (condition && typeof condition === 'object') {
      if ('$regex' in condition) return typeof value === 'string' &&
        new RegExp(condition.$regex, condition.$options).test(value);
      if ('$in' in condition) return condition.$in.some((item) => item === value || (item === null && value == null));
      if ('$nin' in condition) return !condition.$nin.includes(value);
      if ('$ne' in condition) return value !== condition.$ne;
    }
    return condition === value;
  });
}

test('only existing Dammam/Jubail warehouse values; other types use their masters', () => {
  assert.deepEqual(options.filter((row) => row.locationType === 'warehouse').map((row) => row.label), ['Dammam', 'Jubail']);
  assert(options.some((row) => row.label === 'Head Office — A — Dammam'));
  assert(options.some((row) => row.label === 'P1 — Existing Site'));
  assert.equal(locations.buildEmployeeLocationOptions([], [], []).length, 0);
});

test('canonical warehouse label, city ID, premises ID and name resolve identically', () => {
  for (const value of ['dammam', 'wd', 'wh', 'Dammam Warehouse']) {
    assert.equal(locations.resolveEmployeeLocation(options, value, 'warehouse').label, 'Dammam');
  }
  assert.equal(locations.resolveEmployeeLocation(options, 'Dammam'), null);
  assert.equal(locations.resolveEmployeeLocation(options, 'Riyadh', 'warehouse'), null);
  assert.equal(locations.resolveEmployeeLocation(options, 'office', 'camp/office').label, 'Head Office — A — Dammam');
  assert.equal(locations.resolveEmployeeLocation(options, 'P1', 'project').label, 'P1 — Existing Site');
});

test('warehouse filtering ANDs assignment type and exact location; modern assignment wins', () => {
  const filter = locations.employeeLocationFilter(locations.resolveEmployeeLocation(options, 'Dammam', 'warehouse'));
  assert(matches({ employment: { locationType: 'warehouse', location: 'Dammam' } }, filter));
  assert(matches({ locationType: 'warehouse', location: 'Dammam Warehouse' }, filter));
  assert(!matches({ employment: { locationType: 'warehouse', location: 'Jubail' } }, filter));
  assert(!matches({ employment: { locationType: 'camp/office', location: 'Dammam' } }, filter));
  assert(!matches({ locationType: 'warehouse', location: 'Dammam',
    employment: { locationType: 'camp/office', location: 'Head Office' } }, filter));
  assert(!matches({ locationType: 'warehouse', location: 'Dammam',
    employment: { locationType: '', location: '' } }, filter));
  assert(!matches({ location: 'Dammam' }, filter)); // Ambiguous legacy data is not guessed.
});

test('lookup handles name fragments, reordered names, employee numbers, and literal regex characters', () => {
  assert(matches({ legalName: { full: 'Mohammed Ali Ahmed' } }, schema.employeeLookupSearchFilter(' Ahmed  Moha ')));
  assert(matches({ empno: 'R0012' }, schema.employeeLookupSearchFilter('r00')));
  assert(matches({ empno: 123 }, schema.employeeLookupSearchFilter('123')));
  assert(matches({ empname: 'Li' }, schema.employeeLookupSearchFilter('Li')));
  assert(!matches({ empname: 'Anyone' }, schema.employeeLookupSearchFilter('.*')));
  assert(!matches({ department: 'Ali' }, schema.employeeLookupSearchFilter('Ali')));
});

test('unrelated updates round-trip legacy location fields without forced migration', async () => {
  const existing = { empno: '100', empname: 'Old Name', location: 'Legacy free text',
    locationType: 'old-type', employment: { status: 'active' } };
  const { employee } = schema.buildEmployeeDocument({ empname: 'New Name' }, { existing });
  assert.equal(employee.employment.location, 'Legacy free text');
  assert.equal(employee.employment.locationType, 'old-type');
  assert.equal(await repository.validateEmployeeLocation(null, employee, existing, options), null);
  const form = schema.employeeToFormValues(schema.serializeEmployee(existing));
  assert.equal(form.location, 'Legacy free text');
  assert.equal(form.locationType, 'old-type');
});

test('server validates new/changed assignments, canonicalizes IDs, and permits clearing', async () => {
  const build = (assignment) => schema.buildEmployeeDocument({ empno: '100', empname: 'Name', ...assignment }).employee;
  const employee = build({ locationType: 'warehouse', location: 'wh' });
  assert.equal(await repository.validateEmployeeLocation(null, employee, null, options), null);
  assert.equal(employee.employment.location, 'Dammam');
  assert.equal(employee.employment.locationType, 'warehouse');
  for (const assignment of [
    { locationType: 'warehouse', location: 'Riyadh' },
    { locationType: 'warehouse', location: 'Invented' },
    { locationType: 'warehouse', location: '' },
    { locationType: '', location: 'Dammam' },
    { locationType: 'invented', location: 'Dammam' },
  ]) assert(await repository.validateEmployeeLocation(null, build(assignment), null, options));
  const existing = { empno: '100', empname: 'Name', location: 'Legacy', locationType: 'legacy' };
  const cleared = schema.buildEmployeeDocument({ location: '', locationType: '' }, { existing }).employee;
  assert.equal(cleared.employment.location, '');
  assert.equal(await repository.validateEmployeeLocation(null, cleared, existing, options), null);
  const reloaded = schema.serializeEmployee({ ...existing, ...repository.toEmployeeWriteDoc(cleared) });
  assert.equal(reloaded.employment.location, undefined);
  assert.equal(reloaded.employment.locationType, undefined);
});

test('search endpoint preserves response and fails closed on invalid filters and limits', async () => {
  const docs = [
    { empno: '100', empname: 'Ali Ahmed', employment: { locationType: 'warehouse', location: 'Dammam' } },
    { empno: 'R12', empname: 'Ali Rental', employment: { locationType: 'warehouse', location: 'Dammam' } },
    { empno: '200', empname: 'Ali Office', employment: { locationType: 'camp/office', location: 'Dammam' } },
    { empno: '300', empname: 'Ali Jubail', employment: { locationType: 'warehouse', location: 'Jubail' } },
    { empno: '400', empname: 'Ali Inactive', employment: { status: 'inactive', locationType: 'warehouse', location: 'Dammam' } },
  ];
  let actualLimit;
  const route = loadTs('app/api/employees/search/route.ts', {
    'next-auth': { getServerSession: async () => ({ user: { email: 'test@example.invalid' } }) },
    '@/app/api/auth/[...nextauth]/auth': { authOptions: {} },
    '@/lib/api-response': { apiJson: (body, init) => ({ body, status: init?.status ?? 200 }) },
    '@/lib/employee-repository': { loadEmployeeLocationOptions: async () => options },
    '@/lib/mongodb': { connectToDatabase: async () => ({ db: { collection: () => ({
      find(query) {
        return { sort() { return this; }, limit(limit) { actualLimit = limit; return this; },
          async toArray() { return docs.filter((doc) => matches(doc, query)).slice(0, actualLimit); } };
      },
    }) } }) },
  });
  const get = (params) => route.GET({ url: `https://example.invalid/api/employees/search?${params}` });
  const response = await get('q=Ali&locationType=warehouse&location=wh');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.records.map((row) => row.empno), ['100', 'R12']);
  assert.equal(response.body.data.total, 2);
  assert.equal((await get('q=r12&locationType=warehouse&location=Dammam')).body.data.records[0].empno, 'R12');
  assert.equal((await get('locationType=warehouse&location=Dammam')).body.data.total, 2);
  for (const params of ['q=Ali&limit=0', 'q=Ali&limit=nope', 'q=Ali&limit=2.5',
    'q=Ali&location=Dammam', 'q=Ali&locationType=bad', 'q=Ali&locationType=warehouse&location=Riyadh']) {
    assert.equal((await get(params)).status, 400, params);
  }
  await get('q=Ali&limit=99999');
  assert.equal(actualLimit, 100);
});
