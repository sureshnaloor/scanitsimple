export type EntityType = 'asset' | 'mme' | 'material';
export type InputMode = 'range' | 'list';
export type LabelSize = 'extra-large' | 'large' | 'medium' | 'small';
export type QrColor = 'black' | 'blue' | 'red' | 'green';

export interface QrLabel {
  id: string;
  payload: string;
}

export interface PrintableQrLabel {
  id: string;
  svg: string;
}

export const MAX_LABELS = 500;

export const ENTITY_TYPES: Record<EntityType, { label: string; plural: string; path: string }> = {
  asset: { label: 'Asset', plural: 'Assets', path: '/fixedasset' },
  mme: { label: 'MME', plural: 'MME', path: '/asset' },
  material: { label: 'Material', plural: 'Materials', path: '/inventory/materials' },
};

export const LABEL_SIZES: Record<LabelSize, {
  label: string;
  shortLabel: string;
  perPage: number;
  columns: number;
  rows: number;
  gap: string;
  qrSize: string;
  idFontSize: string;
  entityFontSize: string;
  labelPadding: string;
}> = {
  'extra-large': {
    label: 'Extra-large',
    shortLabel: 'XL',
    perPage: 1,
    columns: 1,
    rows: 1,
    gap: '0mm',
    qrSize: '165mm',
    idFontSize: '24pt',
    entityFontSize: '10pt',
    labelPadding: '4mm',
  },
  large: {
    label: 'Large',
    shortLabel: 'L',
    perPage: 4,
    columns: 2,
    rows: 2,
    gap: '6mm',
    qrSize: '76mm',
    idFontSize: '15pt',
    entityFontSize: '8pt',
    labelPadding: '3mm',
  },
  medium: {
    label: 'Medium',
    shortLabel: 'M',
    perPage: 9,
    columns: 3,
    rows: 3,
    gap: '5mm',
    qrSize: '48mm',
    idFontSize: '10pt',
    entityFontSize: '6.5pt',
    labelPadding: '2mm',
  },
  small: {
    label: 'Small',
    shortLabel: 'S',
    perPage: 25,
    columns: 5,
    rows: 5,
    gap: '4mm',
    qrSize: '26mm',
    idFontSize: '7pt',
    entityFontSize: '5pt',
    labelPadding: '1.5mm',
  },
};

export const QR_COLORS: Record<QrColor, { label: string; hex: string }> = {
  black: { label: 'Black', hex: '#111827' },
  blue: { label: 'Blue', hex: '#164E9B' },
  red: { label: 'Red', hex: '#A32121' },
  green: { label: 'Green', hex: '#14663A' },
};

export function parseListInput(input: string): { ids: string[]; duplicatesRemoved: number } {
  const entries = input
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  const ids = Array.from(new Set(entries));
  return { ids, duplicatesRemoved: entries.length - ids.length };
}

export function expandRange(startValue: string, endValue: string, maximum = MAX_LABELS): string[] {
  const start = startValue.trim();
  const end = endValue.trim();

  if (!start || !end) {
    throw new Error('Enter both a start ID and an end ID.');
  }

  const startMatch = start.match(/^(.*?)(\d+)$/);
  const endMatch = end.match(/^(.*?)(\d+)$/);

  if (!startMatch || !endMatch) {
    throw new Error('Range IDs must end in numbers, for example AST-001 and AST-025.');
  }

  const [, startPrefix, startDigits] = startMatch;
  const [, endPrefix, endDigits] = endMatch;

  if (startPrefix !== endPrefix) {
    throw new Error('The start and end IDs must use the same prefix.');
  }

  const startNumber = Number(startDigits);
  const endNumber = Number(endDigits);

  if (!Number.isSafeInteger(startNumber) || !Number.isSafeInteger(endNumber)) {
    throw new Error('The numeric part of the range is too large.');
  }

  if (endNumber < startNumber) {
    throw new Error('The end ID must be greater than or equal to the start ID.');
  }

  const count = endNumber - startNumber + 1;
  if (count > maximum) {
    throw new Error(`A batch can contain at most ${maximum} labels. Split this range into smaller batches.`);
  }

  const width = Math.max(startDigits.length, endDigits.length);
  return Array.from({ length: count }, (_, index) =>
    `${startPrefix}${String(startNumber + index).padStart(width, '0')}`
  );
}

export function buildQrPayload(origin: string, entityType: EntityType, id: string): string {
  const entity = ENTITY_TYPES[entityType];
  const encodedId = encodeURIComponent(id);
  const url = entityType === 'material'
    ? `${origin}${entity.path}?code=${encodedId}`
    : `${origin}${entity.path}/${encodedId}`;

  if (entityType === 'material') {
    return JSON.stringify({ materialCode: id, app: 'ScanItSimple', url });
  }

  return url;
}

export function chunkItems<T>(items: T[], chunkSize: number): T[][] {
  if (!Number.isInteger(chunkSize) || chunkSize < 1) {
    throw new Error('Chunk size must be a positive integer.');
  }

  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return entities[character];
  });
}

export function buildPrintDocument({
  labels,
  entityType,
  size,
  color,
}: {
  labels: PrintableQrLabel[];
  entityType: EntityType;
  size: LabelSize;
  color: QrColor;
}): string {
  const layout = LABEL_SIZES[size];
  const pages = chunkItems(labels, layout.perPage);
  const entityLabel = ENTITY_TYPES[entityType].label;
  const qrColor = QR_COLORS[color].hex;

  const sheets = pages.map((page) => {
    const labelsHtml = page.map((label) => `
      <div class="qr-label">
        <div class="entity-type">${escapeHtml(entityLabel)}</div>
        ${label.svg}
        <div class="label-id">${escapeHtml(label.id)}</div>
      </div>`).join('');
    return `<section class="qr-sheet">${labelsHtml}</section>`;
  }).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(entityLabel)} QR labels — ${labels.length}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    body { font-family: Arial, Helvetica, sans-serif; }
    .qr-sheet {
      --qr-color: ${qrColor};
      width: 210mm;
      height: 297mm;
      padding: 8mm;
      display: grid;
      grid-template-columns: repeat(${layout.columns}, minmax(0, 1fr));
      grid-template-rows: repeat(${layout.rows}, minmax(0, 1fr));
      gap: ${layout.gap};
      overflow: hidden;
      break-after: page;
      page-break-after: always;
      background: #ffffff;
    }
    .qr-sheet:last-child { break-after: auto; page-break-after: auto; }
    .qr-label {
      min-width: 0;
      min-height: 0;
      padding: ${layout.labelPadding};
      border: 0.35mm solid #64748b;
      border-radius: 1.5mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.5mm;
      overflow: hidden;
      break-inside: avoid;
      page-break-inside: avoid;
      background: #ffffff;
    }
    .qr-label > svg {
      display: block;
      width: ${layout.qrSize};
      height: ${layout.qrSize};
      max-width: 100%;
      flex: 0 0 auto;
    }
    .entity-type {
      color: #475569;
      font-size: ${layout.entityFontSize};
      font-weight: 700;
      line-height: 1;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .label-id {
      max-width: 100%;
      color: ${qrColor};
      font-family: "Courier New", Courier, monospace;
      font-size: ${layout.idFontSize};
      font-weight: 700;
      line-height: 1.1;
      text-align: center;
      overflow-wrap: anywhere;
    }
    @media print {
      html, body { width: 210mm; margin: 0; padding: 0; }
    }
  </style>
</head>
<body>${sheets}</body>
</html>`;
}
