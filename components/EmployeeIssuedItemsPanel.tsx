'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  ISSUED_ITEM_KINDS,
  type EmployeeIssuedItem,
  type IssuedItemKind,
} from '@/types/employee';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface PanelStyles {
  cardTitle: string;
  inputBg: string;
  buttonPrimary: string;
  buttonSecondary: string;
  selectBg: string;
  selectOption: string;
  labelText: string;
  searchInfo: string;
}

const KIND_LABELS: Record<IssuedItemKind, string> = {
  identity_card: 'Identity card',
  parking_card: 'Parking card',
  loyalty_card: 'Loyalty card',
  discount_card: 'Discount card',
  sim: 'Phone SIM',
  esim: 'e-SIM',
  ssd: 'SSD',
  usb: 'USB',
  software: 'Software / license',
  other: 'Other kit or document',
};

const emptyForm = {
  kind: 'identity_card' as IssuedItemKind,
  name: '',
  identifier: '',
  serialNumber: '',
  startDate: '',
  endDate: '',
  notes: '',
};

export function EmployeeIssuedItemsPanel({
  empno,
  empname,
  isAdmin,
  styles,
}: {
  empno: string;
  empname: string;
  isAdmin: boolean;
  styles: PanelStyles;
}) {
  const [items, setItems] = useState<EmployeeIssuedItem[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/employees/${encodeURIComponent(empno)}/issued-items`);
      const result = await response.json();
      setItems(Array.isArray(result.data) ? result.data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empno]);

  const addItem = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch(`/api/employees/${encodeURIComponent(empno)}/issued-items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!result.success) {
        alert(result.error || 'Failed to add issued item');
        return;
      }
      setForm(emptyForm);
      await load();
    } finally {
      setSaving(false);
    }
  };

  const returnItem = async (item: EmployeeIssuedItem) => {
    const endDate = new Date().toISOString().slice(0, 10);
    const response = await fetch(`/api/employees/${encodeURIComponent(empno)}/issued-items`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...item, endDate, status: 'returned' }),
    });
    const result = await response.json();
    if (!result.success) {
      alert(result.error || 'Failed to return issued item');
      return;
    }
    await load();
  };

  const inputClass = `${styles.inputBg} rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all`;
  const selectClass = `w-full px-4 py-2 ${styles.selectBg} rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all`;

  return (
    <div>
      <h2 className={`text-2xl font-semibold ${styles.cardTitle} mb-2`}>
        Issued items - {empname} ({empno})
      </h2>
      <p className={`mb-6 text-sm ${styles.searchInfo}`}>
        Cards, SIMs, USB, SSD, software, and other kits issued to this employee. Tools and equipment stay in custody.
      </p>

      {isAdmin && (
        <form onSubmit={addItem} className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
          <select
            className={selectClass}
            value={form.kind}
            onChange={(e) => setForm({ ...form, kind: e.target.value as IssuedItemKind })}
          >
            {ISSUED_ITEM_KINDS.map((kind) => (
              <option key={kind} value={kind} className={styles.selectOption}>
                {KIND_LABELS[kind]}
              </option>
            ))}
          </select>
          <Input className={inputClass} required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input className={inputClass} placeholder="Card / SIM / license number" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
          <Input className={inputClass} placeholder="Serial number" value={form.serialNumber} onChange={(e) => setForm({ ...form, serialNumber: e.target.value })} />
          <Input className={inputClass} required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          <Input className={inputClass} type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          <Input className={inputClass} placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <Button type="submit" disabled={saving} className={styles.buttonPrimary}>
            {saving ? 'Saving...' : 'Issue item'}
          </Button>
        </form>
      )}

      {loading ? (
        <EpcoraSpinner label="Loading issued items…" />
      ) : items.length === 0 ? (
        <p className={styles.searchInfo}>No cards, SIMs, or kits issued to this employee yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-white/10 px-4 py-3">
              <div className={`font-medium ${styles.cardTitle}`}>
                {KIND_LABELS[item.kind]} · {item.name}
              </div>
              <div className={`text-sm ${styles.searchInfo}`}>
                {item.identifier ? `${item.identifier} · ` : ''}
                {item.serialNumber ? `S/N ${item.serialNumber} · ` : ''}
                Start {item.startDate}
                {item.endDate ? ` · End ${item.endDate}` : ' · Currently issued'}
              </div>
              {isAdmin && item.status !== 'returned' && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={`mt-2 ${styles.buttonSecondary}`}
                  onClick={() => returnItem(item)}
                >
                  Mark returned
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
