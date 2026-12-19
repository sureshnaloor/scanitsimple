'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isCalibrationExpired, isCustodyClosed } from '@/lib/asset-record-validation';

export type OperationalRecord = {
  isHistory?: boolean;
  custodyto?: unknown;
  calibrationtodate?: unknown;
};

export function recordDate(value: unknown): string {
  if (!value) return '';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

export function isHistoricalRecord(kind: 'custody' | 'calibrations', row: OperationalRecord): boolean {
  if (row.isHistory) return true;
  return kind === 'custody' ? isCustodyClosed({ ...row }) : isCalibrationExpired({ ...row });
}

/** Both public and edit pages use the same current/history endpoint and save flow. */
export function useAssetRecords<T extends OperationalRecord>(
  kind: 'custody' | 'calibrations',
  assetnumber: string,
  initial: T | null,
  onSaved: (next: T | null) => void,
) {
  const [current, setCurrent] = useState<T | null>(initial && !isHistoricalRecord(kind, initial) ? initial : null);
  const [history, setHistory] = useState<T[]>(initial && isHistoricalRecord(kind, initial) ? [initial] : []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const callback = useRef(onSaved);
  callback.current = onSaved;
  const endpoint = `/api/${kind}/${encodeURIComponent(assetnumber)}`;

  const load = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(endpoint, { cache: 'no-store', signal });
    const json = await response.json();
    if (!response.ok && response.status !== 404) throw new Error(json.error || 'Unable to load records');
    const rows: T[] = Array.isArray(json) ? json : [];
    const active = rows.find((row) => !isHistoricalRecord(kind, row)) ?? null;
    setCurrent(active);
    setHistory(rows.filter((row) => isHistoricalRecord(kind, row)).slice(0, 5));
    return active;
  }, [endpoint, kind]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    load(controller.signal)
      .catch((cause) => { if (!controller.signal.aborted) setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [load]);

  const save = async (payload: T) => {
    const response = await fetch(endpoint, {
      method: current ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Unable to save record');
    // Saving a closing record must immediately clear the editable form.
    const active = isHistoricalRecord(kind, result) ? null : result as T;
    setCurrent(active);
    callback.current(active);
    try {
      await load();
    } catch {
      setError('Saved successfully, but history could not be refreshed. Reload the page to retry.');
    }
  };

  return { current, history, loading, error, save };
}
