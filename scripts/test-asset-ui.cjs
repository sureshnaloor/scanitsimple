// Isolated browser fixtures: no database records are modified.
// PLAYWRIGHT_MODULE=/path/to/playwright node scripts/test-asset-ui.cjs
/* eslint-disable @typescript-eslint/no-require-imports -- standalone Node CommonJS regression runner */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const asset = (n = 'TEST-001') => ({
  assetnumber: n, assetdescription: `Test equipment ${n}`, assetstatus: 'Active',
  assetcategory: 'Equipment', categoryPath: [], categoryIds: [], attributes: {},
  isMme: true, isTool: false, acquiredvalue: 1000, calibration: { required: true },
  currentCalibration: null, currentCustody: null, spares: [], preventiveSchedule: [], maintenanceRecords: [],
});
const employees = [{ empno: '101', empname: 'Alice Warehouse' }, { empno: '102', empname: 'Bob Warehouse' }];
const closed = { employeenumber: '100', employeename: 'Previous', locationType: 'warehouse',
  custodyfrom: '2025-01-01', custodyto: '2025-02-01', documentnumber: 'OLD', isHistory: true };
const expired = { calibrationRequired: 'Required', calibratedby: 'Old lab', calibrationdate: '2020-01-01',
  calibrationtodate: '2020-02-01', calibcertificate: 'OLD-CERT', isHistory: true };

(async () => {
  const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
  try {
    const page = await browser.newPage({ baseURL: process.env.TEST_BASE_URL || 'http://localhost:3000' });
    const errors = [], searches = [], pages = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let signedIn = true, admin = false, custody = [], calibrations = [expired], saves = 0, assetFlags = {};
    const custodyAlert = page.getByRole('alert').filter({ hasText: 'No current custody records maintained.' });
    const calibrationAlert = page.getByRole('alert').filter({ hasText: 'DO NOT USE UNLESS TESTED AND CALIBRATED' });
    await page.route('**/api/**', async (route) => {
      const request = route.request(), url = new URL(request.url()), path = url.pathname;
      let body = [];
      if (path === '/api/auth/session') body = signedIn ? {
        user: { name: 'Test', email: 'workflow-test@example.invalid', isApproved: true, isAdmin: admin },
        expires: '2099-01-01T00:00:00Z',
      } : {};
      else if (path === '/api/asset-categories') body = { success: true, data: [] };
      else if (path === '/api/locations') body = [];
      else if (path === '/api/projects') body = [{ _id: 'project', wbs: 'P-1', projectname: 'Test Project', locationCity: 'Jubail' }];
      else if (path === '/api/employees') body = { success: true, data: { records: [], total: 0 } };
      else if (path === '/api/employees/location-options') body = { success: true, data: [
        { id: 'dammam', locationType: 'warehouse', label: 'Dammam', aliases: ['Dammam'] },
        { id: 'jubail', locationType: 'warehouse', label: 'Jubail', aliases: ['Jubail'] },
        { id: 'office', locationType: 'camp/office', label: 'Main office', aliases: ['Main office'] },
        { id: 'project', locationType: 'project_site', label: 'P-1 — Test Project', aliases: ['P-1'] },
      ] };
      else if (path === '/api/employees/search') {
        searches.push(Object.fromEntries(url.searchParams));
        body = { success: true, data: { records: employees } };
      } else if (path === '/api/unified-assets') {
        const offset = Number(url.searchParams.get('offset') || 0);
        pages.push(Object.fromEntries(url.searchParams));
        body = { success: true, data: Array.from({ length: offset ? 20 : 100 }, (_, i) => asset(`TEST-${offset + i + 1}`)),
          pagination: { hasMore: !offset, nextOffset: offset ? null : 100 } };
      } else if (/\/api\/unified-assets\/[^/]+\/maintenance$/.test(path)) body = { success: true, data: [] };
      else if (/\/api\/unified-assets\/[^/]+$/.test(path)) body = {
        success: true, data: { ...asset(), ...assetFlags },
        operationalStatus: {
          hasCurrentCustody: custody.some((row) => !row.isHistory && !row.custodyto),
          hasCurrentCalibration: calibrations.some((row) => !row.isHistory && row.calibrationtodate && new Date(row.calibrationtodate).getTime() >= Date.now()),
        },
      };
      else if (path.includes('/api/custody/') || path.includes('/api/calibrations/')) {
        const isCustody = path.includes('/custody/');
        if (request.method() === 'GET') body = isCustody ? custody : calibrations;
        else {
          saves++;
          body = { ...request.postDataJSON(), _id: `saved-${saves}`, _version: `v${saves}`,
            isHistory: isCustody ? !!request.postDataJSON().custodyto : false };
          if (isCustody) custody = [body, ...custody.filter((row) => row.isHistory)];
          else calibrations = [body, ...calibrations.filter((row) => row.isHistory)];
        }
      }
      await route.fulfill({ json: body });
    });
    await page.goto('/assets');
    await page.getByRole('button', { name: 'More', exact: true }).waitFor();
    assert.equal(pages[0].limit, '100');
    assert.equal(await page.locator('tbody tr').count(), 100);
    await page.getByRole('button', { name: 'More', exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll('tbody tr').length === 120);
    assert.equal(pages.at(-1).offset, '100');
    console.log('PASS initial 100 assets, More appends next batch');

    await page.goto('/assets/TEST-001');
    await page.getByRole('button', { name: 'Save custody', exact: true }).waitFor();
    assert.equal(await custodyAlert.count(), 1);
    assert.equal(await calibrationAlert.count(), 1);
    const custodyForm = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save custody', exact: true }) });
    await custodyForm.getByRole('combobox').first().selectOption('warehouse');
    await custodyForm.getByRole('combobox').nth(1).selectOption('dammam');
    assert.equal(await custodyForm.getByText('Project / site *', { exact: true }).count(), 0);
    assert.equal(await custodyForm.getByText('Floor / room', { exact: true }).count(), 0);
    await custodyForm.getByLabel('Custodian *', { exact: true }).fill('Alice');
    await page.getByRole('button', { name: '101 · Alice Warehouse', exact: true }).click();
    await custodyForm.getByLabel('Employee / actual user *', { exact: true }).fill('102');
    await page.getByRole('button', { name: '102 · Bob Warehouse', exact: true }).click();
    assert.equal(searches.at(-1).locationType, 'warehouse');
    assert.equal(searches.at(-1).location, 'dammam');
    await custodyForm.getByRole('button', { name: 'Save custody', exact: true }).click();
    assert.equal(saves, 0);
    await custodyForm.getByLabel('Custody from *', { exact: true }).fill('2026-01-01');
    await custodyForm.getByLabel('Document number *', { exact: true }).fill('DOC-1');
    await custodyForm.getByRole('button', { name: 'Save custody', exact: true }).click();
    await page.getByText('Custody details saved.', { exact: true }).waitFor();
    assert.equal(await custodyAlert.count(), 0);
    await custodyForm.getByLabel('Custody to', { exact: true }).fill('2026-02-01');
    await custodyForm.getByRole('button', { name: 'Save custody', exact: true }).click();
    await page.getByText('Custody closed and moved to read-only history.', { exact: true }).waitFor();
    assert.equal(await custodyAlert.count(), 1);
    const history = page.getByRole('region', { name: 'Custody history', exact: true });
    await history.getByText('DOC-1', { exact: true }).waitFor();
    assert.equal(await history.locator('input,button,select').count(), 0);
    assert.equal(await custodyForm.getByLabel('Custody from *', { exact: true }).inputValue(), '');
    console.log('PASS scoped name/number search, mandatory custody fields, read-only closed history');

    const calibForm = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save calibration', exact: true }) });
    await page.getByRole('region', { name: 'Calibration history', exact: true }).getByText('OLD-CERT', { exact: true }).waitFor();
    assert.equal(await calibForm.getByLabel('Certificate number *', { exact: true }).inputValue(), '');
    await calibForm.getByRole('button', { name: 'Save calibration', exact: true }).click();
    assert.equal(saves, 2);
    await calibForm.getByLabel('Calibrated by *', { exact: true }).fill('New lab');
    await calibForm.getByLabel('Calibration from *', { exact: true }).fill('2026-01-01');
    await calibForm.getByLabel('Calibration to *', { exact: true }).fill('2027-12-31');
    await calibForm.getByLabel('Certificate number *', { exact: true }).fill('CERT-NEW');
    await calibForm.getByRole('button', { name: 'Save calibration', exact: true }).click();
    await page.getByText('Calibration details saved.', { exact: true }).waitFor();
    assert.equal(saves, 3);
    assert.equal(await calibrationAlert.count(), 0);
    console.log('PASS expired calibration history and mandatory new certificate fields');

    custody = Array.from({ length: 7 }, (_, index) => ({ ...closed, documentnumber: `HISTORY-${index}` }));
    await page.goto('/assets/TEST-001/edit');
    await page.getByRole('button', { name: 'Save custody', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Save calibration', exact: true }).count(), 1);
    assert.equal(await page.getByRole('region', { name: 'Custody history', exact: true }).locator('dl').count(), 5);
    assert.equal(await page.getByRole('button', { name: 'Save Asset', exact: true }).count(), 0);
    assert.equal(await custodyAlert.count(), 1);
    assert.equal(await calibrationAlert.count(), 0);
    console.log('PASS signed-in edit page, five-record history cap, asset fields remain admin-only');
    const editCustody = page.locator('form').filter({ has: page.getByRole('button', { name: 'Save custody', exact: true }) });
    await editCustody.getByRole('combobox').first().selectOption('camp/office');
    await editCustody.getByText('Floor / room', { exact: true }).waitFor();
    assert.equal(await editCustody.getByText('Rack / bin / pallet', { exact: true }).count(), 0);
    await editCustody.getByRole('combobox').first().selectOption('project_site');
    await editCustody.getByText('Project / site *', { exact: true }).waitFor();
    assert.equal(await editCustody.getByText('Floor / room', { exact: true }).count(), 0);
    console.log('PASS office/camp and project fields are conditional');
    admin = true;
    await page.goto('/assets/TEST-001/edit');
    await page.getByRole('button', { name: 'Save Asset', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Save calibration', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Save custody', exact: true }).waitFor();
    console.log('PASS admin edit page retains all edit actions');
    await page.goto('/employee-management');
    await page.getByRole('tab', { name: 'Add New Employee', exact: true }).click();
    await page.getByRole('tab', { name: 'Employment', exact: true }).click();
    const locationTypeField = page.getByLabel('Location Type', { exact: true });
    const locationField = page.getByLabel('Location', { exact: true });
    await locationTypeField.selectOption('warehouse');
    await locationField.selectOption('Dammam');
    assert.deepEqual((await locationField.locator('option').allTextContents()).map((text) => text.trim()), ['Select existing location', 'Dammam', 'Jubail']);
    await locationTypeField.selectOption('project_site');
    assert.deepEqual((await locationField.locator('option').allTextContents()).map((text) => text.trim()), ['Select existing location', 'P-1 — Test Project']);
    console.log('PASS employee location constrained to type-specific existing values');
    calibrations = [];
    assetFlags = { calibration: { required: false } };
    await page.goto('/assets/TEST-001');
    await page.getByRole('heading', { name: 'Test equipment TEST-001', exact: true }).waitFor();
    assert.equal(await calibrationAlert.count(), 0);
    assetFlags = { isMme: false, calibration: { required: true } };
    await page.goto('/assets/TEST-001');
    await page.getByRole('heading', { name: 'Test equipment TEST-001', exact: true }).waitFor();
    assert.equal(await custodyAlert.count(), 1);
    assert.equal(await calibrationAlert.count(), 0);
    assetFlags = {};
    signedIn = false;
    await page.goto('/assets/TEST-001');
    await page.getByRole('heading', { name: 'Test equipment TEST-001', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Save custody|Save calibration/ }).count(), 0);
    assert.equal(await page.getByText('OLD-CERT', { exact: true }).count(), 0);
    assert.ok(await page.getByText('***', { exact: true }).count());
    assert.equal(await custodyAlert.count(), 1);
    assert.equal(await calibrationAlert.count(), 1);
    await page.getByRole('button', { name: 'Acknowledge', exact: true }).click();
    assert.equal(await calibrationAlert.count(), 0);
    console.log('PASS missing/history-only custody alerts and required-MME-only calibration alerts, including guests');
    console.log('PASS guests retain masked read-only operational sections');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
