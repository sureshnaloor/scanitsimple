import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPrintDocument,
  buildQrPayload,
  chunkItems,
  expandRange,
  LABEL_SIZES,
  MAX_LABELS,
  parseListInput,
} from './qr-print-utils.ts';

test('comma and newline lists are trimmed and deduplicated in order', () => {
  assert.deepEqual(parseListInput(' AST-001, AST-002\nAST-001,,AST-003 '), {
    ids: ['AST-001', 'AST-002', 'AST-003'],
    duplicatesRemoved: 1,
  });
});

test('ranges preserve a shared prefix and leading zeroes', () => {
  assert.deepEqual(expandRange(' AST-008 ', 'AST-011'), [
    'AST-008',
    'AST-009',
    'AST-010',
    'AST-011',
  ]);
  assert.deepEqual(expandRange('7', '9'), ['7', '8', '9']);
});

test('invalid and excessive ranges fail with actionable errors', () => {
  assert.throws(() => expandRange('AST-002', 'AST-001'), /end ID/);
  assert.throws(() => expandRange('AST-001', 'MME-002'), /same prefix/);
  assert.throws(() => expandRange('AST-A', 'AST-010'), /end in numbers/);
  assert.throws(() => expandRange('1', String(MAX_LABELS + 1)), /at most/);
});

test('layout capacities match the requested A4 grids', () => {
  assert.deepEqual(
    Object.values(LABEL_SIZES).map(({ perPage, columns, rows }) => ({ perPage, columns, rows })),
    [
      { perPage: 1, columns: 1, rows: 1 },
      { perPage: 4, columns: 2, rows: 2 },
      { perPage: 9, columns: 3, rows: 3 },
      { perPage: 25, columns: 5, rows: 5 },
    ]
  );
});

test('page chunking handles full and partial final sheets', () => {
  assert.deepEqual(chunkItems(['1', '2', '3', '4', '5'], 4), [['1', '2', '3', '4'], ['5']]);
  assert.equal(chunkItems(Array.from({ length: 26 }, (_, i) => String(i)), 25).length, 2);
});

test('QR payloads follow each register route and escape IDs for URLs', () => {
  assert.equal(buildQrPayload('https://example.test', 'asset', 'FA 001'), 'https://example.test/fixedasset/FA%20001');
  assert.equal(buildQrPayload('https://example.test', 'mme', 'MME-001'), 'https://example.test/asset/MME-001');
  const materialPayload = JSON.parse(buildQrPayload('https://example.test', 'material', 'MAT 001'));
  assert.equal(materialPayload.materialCode, 'MAT 001');
  assert.equal(materialPayload.url, 'https://example.test/inventory/materials?code=MAT%20001');
});

test('print HTML paginates correctly, uses A4, and escapes label text', () => {
  const labels = Array.from({ length: 5 }, (_, index) => ({
    id: index === 4 ? 'AST-<005>&"' : `AST-00${index + 1}`,
    svg: '<svg><path /></svg>',
  }));
  const html = buildPrintDocument({ labels, entityType: 'asset', size: 'large', color: 'blue' });

  assert.equal((html.match(/<section class="qr-sheet">/g) || []).length, 2);
  assert.match(html, /@page \{ size: A4 portrait; margin: 0; \}/);
  assert.match(html, /grid-template-columns: repeat\(2,/);
  assert.match(html, /grid-template-rows: repeat\(2,/);
  assert.match(html, /#164E9B/);
  assert.match(html, /AST-&lt;005&gt;&amp;&quot;/);
  assert.doesNotMatch(html, /AST-<005>/);
  assert.match(html, /\.qr-sheet:last-child \{ break-after: auto; page-break-after: auto; \}/);
});
