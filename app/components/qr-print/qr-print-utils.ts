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

export interface CustomLayoutSettings {
  columns: number;
  rows: number;
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  horizontalGap: number;
  verticalGap: number;
  labelPadding: number;
}

export interface ResolvedQrLayout {
  label: string;
  perPage: number;
  columns: number;
  rows: number;
  qrSize: number;
  idFontSize: string;
  entityFontSize: string;
  custom: boolean;
  settings: CustomLayoutSettings;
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
  gap: number;
  qrSize: number;
  idFontSize: string;
  entityFontSize: string;
  labelPadding: number;
}> = {
  'extra-large': {
    label: 'Extra-large',
    shortLabel: 'XL',
    perPage: 1,
    columns: 1,
    rows: 1,
    gap: 0,
    qrSize: 165,
    idFontSize: '24pt',
    entityFontSize: '10pt',
    labelPadding: 4,
  },
  large: {
    label: 'Large',
    shortLabel: 'L',
    perPage: 4,
    columns: 2,
    rows: 2,
    gap: 6,
    qrSize: 76,
    idFontSize: '15pt',
    entityFontSize: '8pt',
    labelPadding: 3,
  },
  medium: {
    label: 'Medium',
    shortLabel: 'M',
    perPage: 9,
    columns: 3,
    rows: 3,
    gap: 5,
    qrSize: 48,
    idFontSize: '10pt',
    entityFontSize: '6.5pt',
    labelPadding: 2,
  },
  small: {
    label: 'Small',
    shortLabel: 'S',
    perPage: 25,
    columns: 5,
    rows: 5,
    gap: 4,
    qrSize: 26,
    idFontSize: '7pt',
    entityFontSize: '5pt',
    labelPadding: 1.5,
  },
};

export const QR_COLORS: Record<QrColor, { label: string; hex: string }> = {
  black: { label: 'Black', hex: '#111827' },
  blue: { label: 'Blue', hex: '#164E9B' },
  red: { label: 'Red', hex: '#A32121' },
  green: { label: 'Green', hex: '#14663A' },
};

const PAGE_MARGINS = {
  marginTop: 12,
  marginRight: 10,
  marginBottom: 12,
  marginLeft: 10,
} as const;

function clamp(value: number, minimum: number, maximum: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, minimum), maximum) : minimum;
}

function clampInteger(value: number, minimum: number, maximum: number): number {
  return Math.round(clamp(value, minimum, maximum));
}

function rounded(value: number): number {
  return Math.round(value * 10) / 10;
}

function typographyForDensity(perPage: number): LabelSize {
  if (perPage === 1) return 'extra-large';
  if (perPage <= 4) return 'large';
  if (perPage <= 9) return 'medium';
  return 'small';
}

export function createCustomLayout(size: LabelSize): CustomLayoutSettings {
  const preset = LABEL_SIZES[size];
  return {
    ...PAGE_MARGINS,
    columns: preset.columns,
    rows: preset.rows,
    horizontalGap: preset.gap,
    verticalGap: preset.gap,
    labelPadding: preset.labelPadding,
  };
}

export function resolveLayout(size: LabelSize, customLayout?: CustomLayoutSettings): ResolvedQrLayout {
  const preset = LABEL_SIZES[size];
  const custom = Boolean(customLayout);
  const settings: CustomLayoutSettings = customLayout ? {
    columns: clampInteger(customLayout.columns, 1, 6),
    rows: clampInteger(customLayout.rows, 1, 8),
    marginTop: clamp(customLayout.marginTop, 5, 25),
    marginRight: clamp(customLayout.marginRight, 5, 25),
    marginBottom: clamp(customLayout.marginBottom, 5, 25),
    marginLeft: clamp(customLayout.marginLeft, 5, 25),
    horizontalGap: clamp(customLayout.horizontalGap, 0, 12),
    verticalGap: clamp(customLayout.verticalGap, 0, 12),
    labelPadding: clamp(customLayout.labelPadding, 0.5, 5),
  } : createCustomLayout(size);

  const perPage = settings.columns * settings.rows;
  const typography = LABEL_SIZES[custom ? typographyForDensity(perPage) : size];
  const cellWidth = (
    210 - settings.marginLeft - settings.marginRight
    - settings.horizontalGap * (settings.columns - 1)
  ) / settings.columns;
  const cellHeight = (
    297 - settings.marginTop - settings.marginBottom
    - settings.verticalGap * (settings.rows - 1)
  ) / settings.rows;
  const idHeight = parseFloat(typography.idFontSize) * 0.352778 * 1.25;
  const entityHeight = parseFloat(typography.entityFontSize) * 0.352778 * 1.2;
  const maximumQrSize = custom ? 165 : preset.qrSize;
  const qrSize = rounded(Math.max(8, Math.min(
    maximumQrSize,
    cellWidth - settings.labelPadding * 2,
    cellHeight - settings.labelPadding * 2 - idHeight - entityHeight - 3
  )));

  return {
    label: custom ? 'Custom' : preset.label,
    perPage,
    columns: settings.columns,
    rows: settings.rows,
    qrSize,
    idFontSize: typography.idFontSize,
    entityFontSize: typography.entityFontSize,
    custom,
    settings,
  };
}

export function parseListInput(input: string): { ids: string[]; duplicatesRemoved: number } {
  const entries = input
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  const ids = Array.from(new Set(entries));
  return { ids, duplicatesRemoved: entries.length - ids.length };
}

export function validateRange(startValue: string, endValue: string, maximum = MAX_LABELS): void {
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

  if (endNumber - startNumber + 1 > maximum) {
    throw new Error(`A batch can contain at most ${maximum} labels. Split this range into smaller batches.`);
  }
}

export function expandRange(startValue: string, endValue: string, maximum = MAX_LABELS): string[] {
  validateRange(startValue, endValue, maximum);
  const [, startPrefix, startDigits] = startValue.trim().match(/^(.*?)(\d+)$/)!;
  const [, , endDigits] = endValue.trim().match(/^(.*?)(\d+)$/)!;
  const startNumber = Number(startDigits);
  const endNumber = Number(endDigits);
  const width = Math.max(startDigits.length, endDigits.length);

  return Array.from({ length: endNumber - startNumber + 1 }, (_, index) =>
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
  customLayout,
}: {
  labels: PrintableQrLabel[];
  entityType: EntityType;
  size: LabelSize;
  color: QrColor;
  customLayout?: CustomLayoutSettings;
}): string {
  const layout = resolveLayout(size, customLayout);
  const { settings } = layout;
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
      padding: ${settings.marginTop}mm ${settings.marginRight}mm ${settings.marginBottom}mm ${settings.marginLeft}mm;
      display: grid;
      grid-template-columns: repeat(${layout.columns}, minmax(0, 1fr));
      grid-template-rows: repeat(${layout.rows}, minmax(0, 1fr));
      gap: ${settings.verticalGap}mm ${settings.horizontalGap}mm;
      overflow: hidden;
      break-after: page;
      page-break-after: always;
      background: #ffffff;
    }
    .qr-sheet:last-child { break-after: auto; page-break-after: auto; }
    .qr-label {
      min-width: 0;
      min-height: 0;
      padding: ${settings.labelPadding}mm;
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
      width: ${layout.qrSize}mm;
      height: ${layout.qrSize}mm;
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
