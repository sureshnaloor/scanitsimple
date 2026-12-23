'use client';

import { useState, useEffect } from 'react';
import { useToast } from '@/components/ui/toaster';
import PageHeader from '@/app/components/PageHeader';
import { BuildingOfficeIcon, PhotoIcon, TrashIcon, CloudArrowUpIcon, CheckIcon } from '@heroicons/react/24/outline';

export default function CompanySettingsPage() {
  const { show } = useToast();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [logo, setLogo] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch('/api/company-settings');
        if (res.ok) {
          const data = await res.json();
          setName(data.name || '');
          setAddress(data.address || '');
          setCity(data.city || '');
          setCountry(data.country || '');
          setLogo(data.logo || '');
        }
      } catch (err) {
        show({ title: 'Error', description: 'Failed to load company settings', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.match(/image\/(png|jpeg|jpg)/)) {
      show({ title: 'Invalid File', description: 'Please upload only PNG or JPEG images', variant: 'destructive' });
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      show({ title: 'File Too Large', description: 'Logo size must be less than 1.5MB', variant: 'destructive' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setLogo(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      show({ title: 'Required', description: 'Company Name is required', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/company-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, address, city, country, logo }),
      });
      if (res.ok) {
        show({ title: 'Saved', description: 'Company settings updated successfully. Reload to apply changes.', variant: 'success' });
      } else {
        const err = await res.json();
        show({ title: 'Error', description: err.error || 'Failed to update company settings', variant: 'destructive' });
      }
    } catch {
      show({ title: 'Error', description: 'Failed to update company settings', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleClearLogo = () => {
    setLogo('');
    show({ title: 'Cleared', description: 'Logo cleared. Default app logo will be used.', variant: 'success' });
  };

  const inputClass = 'app-control w-full px-3.5 py-2.5 text-sm placeholder:text-text-muted';
  const labelClass = 'mb-1.5 block text-xs font-medium text-text-secondary';

  return (
    <div className="app-page">
      <div className="app-page-container max-w-5xl">
        <PageHeader
          eyebrow="Administration"
          title="Company Settings"
          description="Manage the identity and address details used on E-Pass documents and generated PDFs."
          icon={BuildingOfficeIcon}
          actions={!loading ? (
            <button type="button" onClick={handleSave} disabled={saving} className="app-btn-primary">
              <CheckIcon className="h-4 w-4" />
              {saving ? 'Saving…' : 'Save Settings'}
            </button>
          ) : undefined}
        />

        <section className="app-surface p-5 md:p-7" aria-label="Company details and logo">
          {loading ? (
            <div className="flex min-h-56 items-center justify-center gap-3 text-sm text-text-secondary">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent-teal border-t-transparent" />
              <span className="sr-only">Loading settings…</span>
            </div>
          ) : (
            <div className="space-y-8">
              <div>
                <div className="mb-5">
                  <h2 className="text-lg font-semibold text-text-primary">Company details</h2>
                  <p className="mt-1 text-sm text-text-muted">These details appear on formal asset and employee documents.</p>
                </div>
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label htmlFor="company-name" className={labelClass}>Company Full Name</label>
                    <input id="company-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. GCC LABS COMPANY" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="company-address" className={labelClass}>Street Address / Division</label>
                    <input id="company-address" type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. Industrial Area" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="company-city" className={labelClass}>City</label>
                    <input id="company-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Dammam" className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="company-country" className={labelClass}>Country</label>
                    <input id="company-country" type="text" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Saudi Arabia" className={inputClass} />
                  </div>
                </div>
              </div>

              <div className="border-t border-primary-light pt-7">
                <div className="mb-5 flex items-center gap-2">
                  <PhotoIcon className="h-5 w-5 text-accent-teal" aria-hidden />
                  <div>
                    <h2 className="text-sm font-semibold text-text-primary">Company logo</h2>
                    <p className="mt-1 text-xs text-text-muted">PNG or JPEG, up to 1.5 MB.</p>
                  </div>
                </div>
                <div className="grid gap-6 rounded-xl border border-primary-light bg-primary-slate p-5 md:grid-cols-[220px_1fr] md:items-center">
                  <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg border border-dashed border-primary-light bg-primary-navy p-3">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={logo} alt="Company logo preview" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <span className="text-center text-xs leading-relaxed text-text-muted">No custom logo<br />Default app logo will be used</span>
                    )}
                  </div>
                  <div className="flex flex-col items-start gap-3">
                    <div className="flex flex-wrap gap-2">
                      <label className="app-btn-primary cursor-pointer">
                        <CloudArrowUpIcon className="h-4 w-4" /> Upload Logo
                        <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={handleLogoUpload} className="sr-only" />
                      </label>
                      {logo && (
                        <button type="button" onClick={handleClearLogo} className="app-btn-danger">
                          <TrashIcon className="h-4 w-4" /> Clear Logo
                        </button>
                      )}
                    </div>
                    <p className="max-w-md text-xs leading-relaxed text-text-muted">
                      A transparent landscape image works best. Recommended size: 400 × 120 pixels.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end border-t border-primary-light pt-5">
                <button type="button" onClick={handleSave} disabled={saving} className="app-btn-primary w-full sm:w-auto">
                  <CheckIcon className="h-4 w-4" />
                  {saving ? 'Saving…' : 'Save Settings'}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
