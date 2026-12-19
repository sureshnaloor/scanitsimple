'use client';

import { useEffect, useId, useState } from 'react';
import { fap } from '@/lib/fixedAssetPageDesign';

export type AssetEmployeeOption = { empno: string; empname: string };

export default function AssetEmployeeLookup({
  label, number, name, locationType, location, onSelect, required = true,
}: {
  label: string;
  number: string;
  name: string;
  locationType: string;
  location: string;
  onSelect: (employee: AssetEmployeeOption | null) => void;
  required?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<AssetEmployeeOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState('');
  const warehouse = locationType === 'warehouse';
  const disabled = warehouse && !location;

  useEffect(() => {
    setQuery('');
    setMatches([]);
    setMessage('');
  }, [locationType, location]);

  useEffect(() => {
    const term = query.trim();
    setMatches([]);
    setMessage('');
    if (disabled || !term) {
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({ search: term, limit: '15' });
        if (warehouse) {
          params.set('locationType', 'warehouse');
          params.set('location', location);
        }
        const response = await fetch(`/api/employees/search?${params}`, { signal: controller.signal, cache: 'no-store' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Employee search failed');
        const rows = Array.isArray(result?.data?.records) ? result.data.records : [];
        setMatches(rows);
        setMessage(rows.length ? '' : warehouse ? 'No employees assigned to this warehouse match. Update their location in Employee Management first.' : 'No matching employees.');
      } catch (error) {
        if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Employee search failed');
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 300);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [disabled, query, warehouse, location]);

  return (
    <div className="space-y-2">
      <label htmlFor={id} className={fap.label}>{label}{required ? ' *' : ''}</label>
      <input id={id} className={fap.input} value={query} disabled={disabled}
        placeholder={disabled ? 'Select a warehouse first' : 'Search by employee name or number'}
        autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
      {number && (
        <div className={`flex items-center justify-between gap-2 text-sm ${fap.textPrimary}`}>
          <span>{number} · {name}</span>
          <button type="button" className={fap.breadcrumbLink} onClick={() => onSelect(null)}>Clear</button>
        </div>
      )}
      {searching && <p role="status" className={`text-xs ${fap.textMuted}`}>Searching…</p>}
      {message && <p role="status" className={`text-xs ${fap.textMuted}`}>{message}</p>}
      {matches.length > 0 && (
        <ul className={`${fap.surfaceBorder} max-h-60 overflow-y-auto p-1`} aria-label={`${label} search results`}>
          {matches.map((employee) => (
            <li key={employee.empno}>
              <button type="button" className={`${fap.btnSecondary} my-1 w-full justify-start`}
                onClick={() => { onSelect(employee); setQuery(''); setMatches([]); }}>
                {employee.empno} · {employee.empname}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
