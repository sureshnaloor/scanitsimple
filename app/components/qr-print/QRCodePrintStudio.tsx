'use client';

import {
  type CSSProperties,
  type FormEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ChevronLeft,
  ChevronRight,
  FileStack,
  Image as ImageIcon,
  Loader2,
  Printer,
  QrCode,
  RotateCcw,
  Settings2,
  Tags,
} from 'lucide-react';
import ThemedPageShell from '@/app/components/ThemedPageShell';
import { useThemeSurfaces } from '@/lib/themePageStyles';
import { cn } from '@/lib/utils';
import {
  buildPrintDocument,
  buildQrPayload,
  chunkItems,
  createCustomLayout,
  ENTITY_TYPES,
  LABEL_SIZES,
  MAX_LABELS,
  parseListInput,
  QR_COLORS,
  resolveLayout,
  validateRange,
  type CustomLayoutSettings,
  type EntityType,
  type InputMode,
  type LabelSize,
  type PrintableQrLabel,
  type QrColor,
  type QrLabel,
  type ResolvedQrLayout,
} from './qr-print-utils';
import { useQrLogo } from './useQrLogo';
import styles from './qr-print.module.css';

const SIZE_ORDER: LabelSize[] = ['extra-large', 'large', 'medium', 'small'];
const COLOR_ORDER: QrColor[] = ['black', 'blue', 'red', 'green'];
const ENTITY_ORDER: EntityType[] = ['asset', 'mme', 'material'];
const PAGE_WIDTH_PX = (210 / 25.4) * 96;
const PAGE_HEIGHT_PX = (297 / 25.4) * 96;
const CUSTOM_FIELDS: Array<{
  key: keyof CustomLayoutSettings;
  label: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: 'columns', label: 'Columns', min: 1, max: 6, step: 1 },
  { key: 'rows', label: 'Rows', min: 1, max: 8, step: 1 },
  { key: 'marginTop', label: 'Top margin (mm)', min: 5, max: 25, step: 1 },
  { key: 'marginRight', label: 'Right margin (mm)', min: 5, max: 25, step: 1 },
  { key: 'marginBottom', label: 'Bottom margin (mm)', min: 5, max: 25, step: 1 },
  { key: 'marginLeft', label: 'Left margin (mm)', min: 5, max: 25, step: 1 },
  { key: 'horizontalGap', label: 'Horizontal gap (mm)', min: 0, max: 12, step: 0.5 },
  { key: 'verticalGap', label: 'Vertical gap (mm)', min: 0, max: 12, step: 0.5 },
  { key: 'labelPadding', label: 'Label padding (mm)', min: 0.5, max: 5, step: 0.5 },
];

type SheetStyle = CSSProperties & Record<`--${string}`, string | number>;

function QrSheet({
  labels,
  entityType,
  layout,
  color,
  logoSrc,
  source = false,
}: {
  labels: QrLabel[];
  entityType: EntityType;
  layout: ResolvedQrLayout;
  color: QrColor;
  logoSrc: string;
  source?: boolean;
}) {
  const { settings } = layout;
  const sheetStyle: SheetStyle = {
    '--grid-columns': layout.columns,
    '--grid-rows': layout.rows,
    '--grid-gap': `${settings.verticalGap}mm ${settings.horizontalGap}mm`,
    '--page-padding': `${settings.marginTop}mm ${settings.marginRight}mm ${settings.marginBottom}mm ${settings.marginLeft}mm`,
    '--qr-size': `${layout.qrSize}mm`,
    '--label-font-size': layout.idFontSize,
    '--entity-font-size': layout.entityFontSize,
    '--label-padding': `${settings.labelPadding}mm`,
    '--qr-color': QR_COLORS[color].hex,
  };

  return (
    <section
      className={styles.sheet}
      style={sheetStyle}
      aria-label={`${layout.label} QR labels, ${labels.length} on this sheet`}
    >
      {labels.map((label, index) => (
        <div
          className={styles.label}
          key={`${label.id}-${index}`}
          data-qr-label={source ? '' : undefined}
        >
          <div className={styles.entityType}>{ENTITY_TYPES[entityType].label}</div>
          <QRCodeSVG
            className={styles.qrCode}
            value={label.payload}
            size={512}
            level="H"
            marginSize={4}
            bgColor="#ffffff"
            fgColor={QR_COLORS[color].hex}
            title={`${ENTITY_TYPES[entityType].label} QR code: ${label.id}`}
            imageSettings={logoSrc ? {
              src: logoSrc,
              height: 112,
              width: 112,
              excavate: true,
            } : undefined}
          />
          <div className={styles.labelId}>{label.id}</div>
        </div>
      ))}
    </section>
  );
}

function SizeDiagram({ size }: { size: LabelSize }) {
  const layout = LABEL_SIZES[size];
  return (
    <span
      className={styles.sizeGrid}
      style={{ '--mini-columns': layout.columns } as SheetStyle}
      aria-hidden="true"
    >
      {Array.from({ length: layout.perPage }, (_, index) => <span key={index} />)}
    </span>
  );
}

export default function QRCodePrintStudio() {
  const s = useThemeSurfaces();
  const { logoSrc, usesCompanyLogo } = useQrLogo();
  const [entityType, setEntityType] = useState<EntityType>('asset');
  const [inputMode, setInputMode] = useState<InputMode>('range');
  const [startId, setStartId] = useState('');
  const [endId, setEndId] = useState('');
  const [listInput, setListInput] = useState('');
  const [size, setSize] = useState<LabelSize>('medium');
  const [color, setColor] = useState<QrColor>('black');
  const [customLayoutEnabled, setCustomLayoutEnabled] = useState(false);
  const [customSettings, setCustomSettings] = useState<CustomLayoutSettings>(() => createCustomLayout('medium'));
  const [ids, setIds] = useState<string[]>([]);
  const [origin, setOrigin] = useState('');
  const [pageIndex, setPageIndex] = useState(0);
  const [previewWidth, setPreviewWidth] = useState(0);
  const [error, setError] = useState('');
  const [duplicatesRemoved, setDuplicatesRemoved] = useState(0);
  const [generating, setGenerating] = useState(false);
  const printSourceRef = useRef<HTMLDivElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    const container = previewContainerRef.current;
    if (!container) return;

    const updateWidth = () => setPreviewWidth(container.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, [ids.length]);

  const resolvedLayout = useMemo(
    () => resolveLayout(size, customLayoutEnabled ? customSettings : undefined),
    [size, customLayoutEnabled, customSettings]
  );
  const labels = useMemo<QrLabel[]>(
    () => ids.map((id) => ({ id, payload: buildQrPayload(origin, entityType, id) })),
    [ids, entityType, origin]
  );
  const pages = useMemo(
    () => chunkItems(labels, resolvedLayout.perPage),
    [labels, resolvedLayout.perPage]
  );
  const listStats = useMemo(() => parseListInput(listInput), [listInput]);
  const previewScale = previewWidth > 0 ? Math.min(previewWidth / PAGE_WIDTH_PX, 1) : 0.65;
  const currentPage = pages[pageIndex] || [];

  useEffect(() => {
    setPageIndex((current) => Math.min(current, Math.max(pages.length - 1, 0)));
  }, [pages.length]);

  const invalidatePreview = () => {
    setIds([]);
    setDuplicatesRemoved(0);
    setPageIndex(0);
  };

  const handleEntityChange = (entity: EntityType) => {
    if (entity === entityType) return;
    setEntityType(entity);
    if (entity === 'material') setInputMode('list');
    setError('');
    invalidatePreview();
  };

  const handleModeChange = (mode: InputMode) => {
    if (entityType === 'material' && mode === 'range') return;
    setInputMode(mode);
    setError('');
    invalidatePreview();
  };

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setGenerating(true);

    try {
      let nextIds: string[];
      let nextDuplicatesRemoved = 0;

      if (inputMode === 'range') {
        if (entityType === 'material') {
          throw new Error('Materials support comma-separated material codes only.');
        }
        validateRange(startId, endId);
        const params = new URLSearchParams({
          entityType,
          startId: startId.trim(),
          endId: endId.trim(),
        });
        const response = await fetch(`/api/qr-code-print/range?${params.toString()}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Failed to validate the register range.');
        if (data.truncated) {
          throw new Error(`This range contains more than ${MAX_LABELS} register records. Split it into smaller batches.`);
        }
        nextIds = Array.isArray(data.ids) ? data.ids.map(String) : [];
        if (nextIds.length === 0) {
          throw new Error(`No ${ENTITY_TYPES[entityType].plural} were found in that ID range.`);
        }
      } else {
        const parsed = parseListInput(listInput);
        nextIds = parsed.ids;
        nextDuplicatesRemoved = parsed.duplicatesRemoved;
        if (nextIds.length === 0) {
          throw new Error('Enter at least one ID. Separate multiple IDs with commas.');
        }
        if (nextIds.length > MAX_LABELS) {
          throw new Error(`A batch can contain at most ${MAX_LABELS} labels. Split this list into smaller batches.`);
        }
      }

      setIds(nextIds);
      setDuplicatesRemoved(nextDuplicatesRemoved);
      setPageIndex(0);
    } catch (caughtError) {
      setIds([]);
      setDuplicatesRemoved(0);
      setError(caughtError instanceof Error ? caughtError.message : 'Unable to generate QR labels.');
    } finally {
      setGenerating(false);
    }
  };

  const handleClear = () => {
    setEntityType('asset');
    setInputMode('range');
    setStartId('');
    setEndId('');
    setListInput('');
    setSize('medium');
    setColor('black');
    setCustomLayoutEnabled(false);
    setCustomSettings(createCustomLayout('medium'));
    setIds([]);
    setPageIndex(0);
    setError('');
    setDuplicatesRemoved(0);
    setGenerating(false);
  };

  const handleSizeChange = (nextSize: LabelSize) => {
    setSize(nextSize);
    setCustomLayoutEnabled(false);
    setCustomSettings(createCustomLayout(nextSize));
  };

  const updateCustomSetting = (key: keyof CustomLayoutSettings, rawValue: number) => {
    const field = CUSTOM_FIELDS.find((item) => item.key === key)!;
    const value = Number.isFinite(rawValue)
      ? Math.min(Math.max(rawValue, field.min), field.max)
      : field.min;
    setCustomSettings((current) => ({ ...current, [key]: value }));
  };

  const handlePrint = () => {
    setError('');
    if (labels.length === 0 || !printSourceRef.current || !logoSrc) return;

    const sourceLabels = Array.from(
      printSourceRef.current.querySelectorAll<HTMLElement>('[data-qr-label]')
    );
    const printableLabels: PrintableQrLabel[] = labels.map((label, index) => ({
      id: label.id,
      svg: sourceLabels[index]?.querySelector('svg')?.outerHTML || '',
    }));

    if (printableLabels.some((label) => !label.svg)) {
      setError('The QR artwork is not ready yet. Generate the preview again before printing.');
      return;
    }

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setError('Your browser blocked the print window. Allow pop-ups for this site, then try again.');
      return;
    }

    printWindow.opener = null;
    printWindow.document.open();
    printWindow.document.write(buildPrintDocument({
      labels: printableLabels,
      entityType,
      size,
      color,
      customLayout: customLayoutEnabled ? customSettings : undefined,
    }));
    printWindow.document.close();

    const startPrint = () => {
      printWindow.focus();
      window.setTimeout(() => printWindow.print(), 400);
    };

    if (printWindow.document.readyState === 'complete') {
      startPrint();
    } else {
      printWindow.addEventListener('load', startPrint, { once: true });
    }
  };

  const choiceClass = (selected: boolean) => cn(
    'flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
    selected
      ? 'border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300'
      : s.isLight
        ? 'border-slate-300 bg-white text-slate-600 hover:border-cyan-500 hover:text-cyan-700'
        : 'border-white/20 bg-white/5 text-white/75 hover:border-cyan-400/60 hover:text-white'
  );

  return (
    <ThemedPageShell className="p-4 md:p-6" maxWidth="max-w-[1480px]">
      <div className="space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className={cn('mb-2 flex items-center gap-2 text-sm font-semibold', s.isLight ? 'text-cyan-700' : 'text-teal-300')}>
              <QrCode className="h-5 w-5" aria-hidden="true" />
              Batch label studio
            </div>
            <h1 className={s.heroTitle}>Print QR labels</h1>
            <p className={cn('mt-2 max-w-2xl text-base leading-7', s.textSecondary)}>
              Generate scannable, logo-branded labels for assets, MME, and materials with print-ready A4 spacing.
            </p>
          </div>
          <div className={cn('inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold', s.isLight ? 'border-slate-300 bg-white text-slate-600' : 'border-white/20 bg-white/5 text-white/75')}>
            <FileStack className="h-4 w-4" aria-hidden="true" />
            A4 · Portrait · 210 × 297 mm
          </div>
        </header>

        <div className="grid items-start gap-6 xl:grid-cols-[390px_minmax(0,1fr)]">
          <form onSubmit={handleGenerate} className={cn(s.card, 'space-y-6 p-5')}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className={cn('text-lg font-semibold', s.textPrimary)}>Label setup</h2>
                <p className={cn('mt-1 text-sm', s.textMuted)}>Up to {MAX_LABELS} labels per batch</p>
              </div>
              <button
                type="button"
                onClick={handleClear}
                className={cn(s.btnSecondary, 'min-h-[44px] cursor-pointer px-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500')}
                title="Reset all label settings"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reset
              </button>
            </div>

            <fieldset>
              <legend className={cn('mb-2 text-sm font-semibold', s.textPrimary)}>1. Record type</legend>
              <div className="grid grid-cols-3 gap-2">
                {ENTITY_ORDER.map((entity) => (
                  <button
                    key={entity}
                    type="button"
                    aria-pressed={entityType === entity}
                    onClick={() => handleEntityChange(entity)}
                    disabled={generating}
                    className={choiceClass(entityType === entity)}
                  >
                    {ENTITY_TYPES[entity].label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className={cn('mb-2 text-sm font-semibold', s.textPrimary)}>2. Enter IDs</legend>
              <div className="mb-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={inputMode === 'range'}
                  onClick={() => handleModeChange('range')}
                  disabled={generating || entityType === 'material'}
                  title={entityType === 'material' ? 'Materials use comma-separated material codes' : undefined}
                  className={choiceClass(inputMode === 'range')}
                >
                  Numeric range
                </button>
                <button
                  type="button"
                  aria-pressed={inputMode === 'list'}
                  onClick={() => handleModeChange('list')}
                  disabled={generating}
                  className={choiceClass(inputMode === 'list')}
                >
                  ID list
                </button>
              </div>

              {inputMode === 'range' ? (
                <div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="start-id" className={s.label}>Start ID</label>
                      <input
                        id="start-id"
                        value={startId}
                        onChange={(event) => { setStartId(event.target.value); invalidatePreview(); }}
                        placeholder="AST-001"
                        autoComplete="off"
                        disabled={generating}
                        className={cn(s.input, 'min-h-[44px] font-mono')}
                      />
                    </div>
                    <div>
                      <label htmlFor="end-id" className={s.label}>End ID</label>
                      <input
                        id="end-id"
                        value={endId}
                        onChange={(event) => { setEndId(event.target.value); invalidatePreview(); }}
                        placeholder="AST-025"
                        autoComplete="off"
                        disabled={generating}
                        className={cn(s.input, 'min-h-[44px] font-mono')}
                      />
                    </div>
                  </div>
                  <p className={cn('mt-2 text-xs leading-5', s.textMuted)}>
                    Only existing {ENTITY_TYPES[entityType].plural} in this register range are included. Missing numbers are skipped.
                  </p>
                </div>
              ) : (
                <div>
                  <label htmlFor="id-list" className={s.label}>
                    {entityType === 'material' ? 'Comma-separated material codes' : 'Comma-separated IDs'}
                  </label>
                  <textarea
                    id="id-list"
                    value={listInput}
                    onChange={(event) => { setListInput(event.target.value); invalidatePreview(); }}
                    placeholder={entityType === 'material' ? 'MAT-100, MAT-105, MAT-110' : 'AST-001, AST-004, AST-009'}
                    rows={4}
                    disabled={generating}
                    className={cn(s.input, 'resize-y font-mono leading-6')}
                  />
                  <p className={cn('mt-2 text-xs leading-5', s.textMuted)}>
                    {entityType === 'material' && <span className="mb-1 block font-semibold">Material mode uses an ID list only; numeric ranges are disabled.</span>}
                    Commas or new lines are accepted. Duplicate IDs are printed once.
                    {listInput.trim() && <span className="ml-1 font-semibold">{listStats.ids.length} unique.</span>}
                  </p>
                </div>
              )}
            </fieldset>

            <fieldset>
              <legend className={cn('mb-2 text-sm font-semibold', s.textPrimary)}>3. Label size</legend>
              <div className="grid grid-cols-2 gap-2">
                {SIZE_ORDER.map((option) => {
                  const layout = LABEL_SIZES[option];
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={size === option && !customLayoutEnabled}
                      onClick={() => handleSizeChange(option)}
                      className={cn(choiceClass(size === option && !customLayoutEnabled), 'justify-start text-left')}
                    >
                      <SizeDiagram size={option} />
                      <span>
                        <span className="block">{layout.label}</span>
                        <span className={cn('mt-0.5 block text-xs font-normal', size === option && !customLayoutEnabled ? 'opacity-80' : s.textMuted)}>
                          {layout.perPage} per sheet · {layout.columns} × {layout.rows}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!customLayoutEnabled) setCustomSettings(createCustomLayout(size));
                  setCustomLayoutEnabled((current) => !current);
                }}
                aria-expanded={customLayoutEnabled}
                className={cn(choiceClass(customLayoutEnabled), 'mt-3 w-full justify-start')}
              >
                <Settings2 className="h-4 w-4" aria-hidden="true" />
                Custom A4 layout
                <span className="ml-auto text-xs">{customLayoutEnabled ? 'Enabled' : 'Margins, gaps & grid'}</span>
              </button>

              {customLayoutEnabled && (
                <div className={cn('mt-3 rounded-xl border p-3', s.isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/5')}>
                  <div className="grid grid-cols-2 gap-3">
                    {CUSTOM_FIELDS.map((field) => (
                      <div key={field.key}>
                        <label htmlFor={`custom-${field.key}`} className={s.label}>{field.label}</label>
                        <input
                          id={`custom-${field.key}`}
                          type="number"
                          min={field.min}
                          max={field.max}
                          step={field.step}
                          value={customSettings[field.key]}
                          onChange={(event) => updateCustomSetting(field.key, event.target.valueAsNumber)}
                          className={cn(s.input, 'min-h-[44px] px-2')}
                        />
                      </div>
                    ))}
                  </div>
                  <p className={cn('mt-3 text-xs leading-5', s.textMuted)}>
                    {resolvedLayout.perPage} QR labels per sheet · calculated QR size {resolvedLayout.qrSize} mm.
                    Default preset margins are 12 mm top/bottom and 10 mm left/right.
                  </p>
                </div>
              )}
            </fieldset>

            <fieldset>
              <legend className={cn('mb-2 text-sm font-semibold', s.textPrimary)}>4. QR color</legend>
              <div className="grid grid-cols-4 gap-2">
                {COLOR_ORDER.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={color === option}
                    onClick={() => setColor(option)}
                    className={cn(choiceClass(color === option), 'flex-col px-2 py-2.5 text-xs')}
                  >
                    <span
                      className="block h-5 w-5 rounded-full border border-black/10 shadow-sm"
                      style={{ backgroundColor: QR_COLORS[option].hex }}
                      aria-hidden="true"
                    />
                    {QR_COLORS[option].label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className={cn('flex items-center gap-3 rounded-xl border p-3', s.isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/5')}>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                {logoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoSrc} alt="QR center logo" className="max-h-full max-w-full object-contain" />
                ) : (
                  <ImageIcon className="h-5 w-5 text-slate-400" aria-hidden="true" />
                )}
              </div>
              <div>
                <p className={cn('text-sm font-semibold', s.textPrimary)}>
                  {logoSrc ? (usesCompanyLogo ? 'Company logo embedded' : 'ScanItSimple logo embedded') : 'Preparing center logo…'}
                </p>
                <p className={cn('mt-0.5 text-xs leading-5', s.textMuted)}>
                  Centered in every QR with a white quiet zone and original aspect ratio.
                </p>
              </div>
            </div>

            {error && (
              <div role="alert" className={cn(s.errorBox, 'text-sm leading-6')}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={generating}
              className={cn(s.btnPrimary, 'min-h-[48px] w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed')}
            >
              {generating ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Tags className="h-5 w-5" aria-hidden="true" />}
              {generating ? (inputMode === 'range' ? 'Validating register…' : 'Generating…') : 'Generate preview'}
            </button>
          </form>

          <section className={cn(s.card, 'min-w-0 overflow-hidden')}>
            <div className="flex flex-col gap-4 border-b border-slate-200 p-4 dark:border-white/10 md:flex-row md:items-center md:justify-between md:p-5">
              <div>
                <h2 className={cn('text-lg font-semibold', s.textPrimary)}>A4 sheet preview</h2>
                <p className={cn('mt-1 text-sm', s.textMuted)} aria-live="polite">
                  {labels.length > 0
                    ? `${labels.length} ${labels.length === 1 ? 'label' : 'labels'} · ${pages.length} ${pages.length === 1 ? 'sheet' : 'sheets'} · ${resolvedLayout.label} ${resolvedLayout.columns} × ${resolvedLayout.rows} · ${QR_COLORS[color].label}`
                    : 'Configure labels and generate a preview'}
                </p>
                {duplicatesRemoved > 0 && ids.length > 0 && (
                  <p className={cn('mt-1 text-xs', s.textMuted)}>
                    {duplicatesRemoved} duplicate {duplicatesRemoved === 1 ? 'entry' : 'entries'} removed.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handlePrint}
                disabled={labels.length === 0 || !logoSrc}
                className={cn(s.btnSecondary, 'min-h-[44px] cursor-pointer px-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 disabled:cursor-not-allowed')}
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print labels
              </button>
            </div>

            {labels.length === 0 ? (
              <div className="flex min-h-[520px] flex-col items-center justify-center px-6 py-16 text-center">
                <div className={cn('mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border', s.isLight ? 'border-slate-200 bg-slate-50 text-slate-400' : 'border-white/10 bg-white/5 text-white/40')}>
                  <QrCode className="h-10 w-10" aria-hidden="true" />
                </div>
                <h3 className={cn('text-lg font-semibold', s.textPrimary)}>Your first sheet starts here</h3>
                <p className={cn('mt-2 max-w-md text-sm leading-6', s.textMuted)}>
                  Choose a record type, enter a validated range or list, select a layout and color, then generate the preview.
                </p>
              </div>
            ) : (
              <>
                <div className="p-3 md:p-6">
                  <div
                    ref={previewContainerRef}
                    className={styles.previewClip}
                    style={{ height: `${PAGE_HEIGHT_PX * previewScale}px` }}
                  >
                    <div
                      className={styles.previewSheet}
                      style={{ transform: `scale(${previewScale})` }}
                    >
                      <QrSheet
                        labels={currentPage}
                        entityType={entityType}
                        layout={resolvedLayout}
                        color={color}
                        logoSrc={logoSrc}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
                  <p className={cn('text-xs leading-5', s.textMuted)}>
                    For exact sizing, use A4, portrait, 100% scale, and no additional printer margins.
                  </p>
                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setPageIndex((current) => Math.max(current - 1, 0))}
                      disabled={pageIndex === 0}
                      className={cn(s.btnSecondary, 'min-h-[44px] cursor-pointer px-3 disabled:cursor-not-allowed')}
                      aria-label="Previous sheet"
                    >
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <span className={cn('min-w-[110px] text-center text-sm font-medium', s.textSecondary)} aria-live="polite">
                      Sheet {pageIndex + 1} of {pages.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPageIndex((current) => Math.min(current + 1, pages.length - 1))}
                      disabled={pageIndex >= pages.length - 1}
                      className={cn(s.btnSecondary, 'min-h-[44px] cursor-pointer px-3 disabled:cursor-not-allowed')}
                      aria-label="Next sheet"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {labels.length > 0 && (
        <div ref={printSourceRef} className={styles.printSource} aria-hidden="true">
          {pages.map((page, index) => (
            <QrSheet
              key={`${resolvedLayout.label}-${index}`}
              labels={page}
              entityType={entityType}
              layout={resolvedLayout}
              color={color}
              logoSrc={logoSrc}
              source
            />
          ))}
        </div>
      )}
    </ThemedPageShell>
  );
}
