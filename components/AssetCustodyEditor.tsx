'use client';

import { useEffect, useState } from 'react';
import { fap } from '@/lib/fixedAssetPageDesign';
import type { AssetCurrentCustody } from '@/types/unified-asset';
import AssetEmployeeLookup from '@/components/AssetEmployeeLookup';
import AssetRecordHistory, { CustodyRecordDisplay } from '@/components/AssetRecordHistory';
import { recordDate, useAssetRecords } from '@/lib/use-asset-records';
import { validateCustodyRecord } from '@/lib/asset-record-validation';
import { resolveEmployeeLocation, type EmployeeLocationOption } from '@/lib/employee-locations';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

type ProjectOption = { _id: string; wbs: string; projectname: string; locationCity?: string };

function toDateInput(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
  return date.toISOString().slice(0, 10);
}

const emptyCustody = (): AssetCurrentCustody => ({
  employeenumber: '',
  employeename: '',
  name: '',
  locationType: 'project_site',
  custodyCity: '',
  premisesId: '',
  premisesLabel: '',
  floorRoom: '',
  occupant: '',
  custodyRemark: '',
  rackBinPallet: '',
  shedRoomNumber: '',
  custodianDetail: '',
  containerNumberRack: '',
  warehouseCity: '',
  warehouseLocation: '',
  departmentLocation: '',
  campOfficeLocation: '',
  location: '',
  project: '',
  projectname: '',
  custodyfrom: '',
  custodyto: null,
  documentnumber: '',
  employeeDepartment: '',
  projectDepartment: '',
  actualUserIdNumber: '',
  actualUserName: '',
  actualUserNo: '',
  actualUserType: '',
});

export default function AssetCustodyEditor({
  assetnumber,
  value,
  canEdit,
  onSaved,
}: {
  assetnumber: string;
  value: AssetCurrentCustody | null;
  canEdit: boolean;
  onSaved: (next: AssetCurrentCustody | null) => void;
}) {
  const { current, history, loading, error: loadError, save: saveRecord } = useAssetRecords('custody', assetnumber, value, onSaved);
  const [form, setForm] = useState<AssetCurrentCustody>(emptyCustody());
  const [locations, setLocations] = useState<EmployeeLocationOption[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [lookupError, setLookupError] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setForm(current ? { ...emptyCustody(), ...current } : emptyCustody());
  }, [current]);

  useEffect(() => {
    if (!canEdit) return;
    const controller = new AbortController();
    Promise.all(['/api/employees/location-options', '/api/projects'].map(async (url) => {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Unable to load locations and projects. Please reload to retry.');
      return response.json();
    })).then(([locationRows, projectRows]) => {
      setLocations(Array.isArray(locationRows.data) ? locationRows.data : []);
      setProjects(Array.isArray(projectRows) ? projectRows : []);
    }).catch((cause) => { if (!controller.signal.aborted) setLookupError(cause.message); });
    return () => controller.abort();
  }, [canEdit]);

  const warehouse = form.locationType === 'warehouse';
  const projectSite = form.locationType === 'project_site' || form.locationType === 'department';
  const locationOptions = locations.filter((location) => location.locationType === (warehouse ? 'warehouse' : 'camp/office'));

  useEffect(() => {
    if (!current || !locations.length) return;
    const type = current.locationType;
    if (type !== 'warehouse' && type !== 'camp/office') return;
    const stored = current.premisesId || (type === 'warehouse' ? current.warehouseLocation : current.campOfficeLocation) ||
      current.premisesLabel || current.location || current.warehouseCity || current.custodyCity;
    const item = resolveEmployeeLocation(locations, stored, type);
    if (!item) return;
    setForm((previous) => ({
      ...previous, premisesLabel: item.label,
      warehouseLocation: type === 'warehouse' ? item.id : '',
      campOfficeLocation: type === 'camp/office' ? item.id : '',
      warehouseCity: type === 'warehouse' ? item.label : '',
    }));
  }, [current, locations]);

  const clearEmployees = { employeenumber: '', employeename: '', name: '', actualUserNo: '', actualUserName: '', actualUserIdNumber: '' };
  const changeType = (locationType: string) => setForm({
    ...form, ...clearEmployees, locationType, premisesId: '', premisesLabel: '', custodyCity: '', warehouseCity: '',
    warehouseLocation: '', campOfficeLocation: '', departmentLocation: '', project: '', projectname: '', location: '',
    floorRoom: '', occupant: '', rackBinPallet: '', shedRoomNumber: '', containerNumberRack: '', custodianDetail: '', custodyRemark: '',
  });

  const save = async () => {
    const validation = validateCustodyRecord({ ...form });
    if (validation) { setMessage(validation); return; }
    if (!form.employeenumber || !form.employeename) { setMessage('Select a custodian from employee search.'); return; }
    if (!form.actualUserNo || !form.actualUserName) { setMessage('Select the employee / actual user from employee search.'); return; }
    if (!form.custodyfrom || !form.documentnumber.trim()) { setMessage('Custody from and document number are required.'); return; }
    if (projectSite ? !form.project : !(warehouse ? form.warehouseLocation : form.campOfficeLocation)) { setMessage(projectSite ? 'Select a project.' : 'Select a location from the master list.'); return; }
    if (form.custodyto && recordDate(form.custodyto) < recordDate(form.custodyfrom)) { setMessage('Custody to cannot be before custody from.'); return; }
    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        ...form,
        name: form.employeename || form.name,
        employeename: form.employeename || form.name,
        custodyfrom: form.custodyfrom,
        custodyto: form.custodyto || null,
      };
      await saveRecord(payload);
      if (form.custodyto) setForm(emptyCustody());
      setMessage(form.custodyto ? 'Custody closed and moved to read-only history.' : 'Custody details saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to save custody');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {loadError && <p role="alert" className={fap.errorBox}>{loadError}</p>}
      {lookupError && <p role="alert" className={fap.errorBox}>{lookupError}</p>}
      {loading ? <EpcoraSpinner label="Loading custody…" /> : !canEdit ? (
        current ? <CustodyRecordDisplay value={current} /> : <p className={fap.textMuted}>No current custody.</p>
      ) : <form onSubmit={(event) => { event.preventDefault(); void save(); }} className="space-y-4">
      <p className={`text-xs ${fap.textMuted}`}>Fields marked * are required. Entering Custody to closes the record permanently and moves it to history.</p>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label>
          <span className={fap.label}>Location type *</span>
          <select
            className={fap.select}
            value={projectSite ? 'project_site' : form.locationType}
            onChange={(e) => changeType(e.target.value)}
          >
            <option value="warehouse">Warehouse</option>
            <option value="project_site">Project site</option>
            <option value="camp/office">Camp / office</option>
          </select>
        </label>
        {projectSite ? (
          <label>
            <span className={fap.label}>Project / site *</span>
            <select className={fap.select} required value={form.project}
              onChange={(event) => {
                const project = projects.find((item) => item.wbs === event.target.value);
                setForm({ ...form, project: project?.wbs || '', projectname: project?.projectname || '',
                  location: project ? project.locationCity || `${project.wbs} — ${project.projectname}` : '', custodyCity: project?.locationCity || '' });
              }}>
              <option value="">Select project</option>
              {form.project && !projects.some((item) => item.wbs === form.project) && <option value={form.project}>Current: {form.project}</option>}
              {projects.map((item) => <option key={item._id} value={item.wbs}>{item.wbs} · {item.projectname}{item.locationCity ? ` · ${item.locationCity}` : ''}</option>)}
            </select>
          </label>
        ) : (
          <label>
            <span className={fap.label}>{warehouse ? 'Warehouse' : 'Office / camp location'} *</span>
            <select className={fap.select} required value={warehouse ? form.warehouseLocation : form.campOfficeLocation}
              onChange={(event) => {
                const location = locationOptions.find((item) => item.id === event.target.value);
                setForm({ ...form, ...clearEmployees, premisesId: '', premisesLabel: location?.label || '', location: location?.label || '',
                  custodyCity: location?.label || '', warehouseCity: warehouse ? location?.label || '' : '',
                  warehouseLocation: warehouse ? location?.id || '' : '', campOfficeLocation: warehouse ? '' : location?.id || '' });
              }}>
              <option value="">Select {warehouse ? 'warehouse' : 'office / camp'}</option>
              {locationOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
        )}
        <AssetEmployeeLookup label="Custodian" number={form.employeenumber} name={form.employeename}
          locationType={form.locationType} location={form.warehouseLocation || form.premisesId}
          onSelect={(employee) => setForm({ ...form, employeenumber: employee?.empno || '', employeename: employee?.empname || '', name: employee?.empname || '' })} />
        <AssetEmployeeLookup label="Employee / actual user" number={form.actualUserNo} name={form.actualUserName}
          locationType={form.locationType} location={form.warehouseLocation || form.premisesId}
          onSelect={(employee) => setForm({ ...form, actualUserNo: employee?.empno || '', actualUserName: employee?.empname || '', actualUserType: 'employee' })} />
        <label>
          <span className={fap.label}>Custody from *</span>
          <input
            type="date"
            required
            className={fap.input}
            value={toDateInput(form.custodyfrom)}
            onChange={(e) => setForm({ ...form, custodyfrom: e.target.value })}
          />
        </label>
        <label>
          <span className={fap.label}>Custody to</span>
          <input
            type="date"
            className={fap.input}
            value={toDateInput(form.custodyto)}
            min={toDateInput(form.custodyfrom)}
            onChange={(e) => setForm({ ...form, custodyto: e.target.value || null })}
          />
        </label>
        {warehouse && <>
          <label><span className={fap.label}>Rack / bin / pallet</span><input className={fap.input} value={form.rackBinPallet} onChange={(e) => setForm({ ...form, rackBinPallet: e.target.value })} /></label>
          <label><span className={fap.label}>Shed / room number</span><input className={fap.input} value={form.shedRoomNumber} onChange={(e) => setForm({ ...form, shedRoomNumber: e.target.value })} /></label>
        </>}
        {!warehouse && !projectSite && <>
          <label><span className={fap.label}>Floor / room</span><input className={fap.input} value={form.floorRoom} onChange={(e) => setForm({ ...form, floorRoom: e.target.value })} /></label>
          <label><span className={fap.label}>Occupant</span><input className={fap.input} value={form.occupant} onChange={(e) => setForm({ ...form, occupant: e.target.value })} /></label>
        </>}
        {projectSite && <label><span className={fap.label}>Container number / rack</span><input className={fap.input} value={form.containerNumberRack} onChange={(e) => setForm({ ...form, containerNumberRack: e.target.value })} /></label>}
        <label className="md:col-span-2">
          <span className={fap.label}>Document number *</span>
          <input required className={fap.input} value={form.documentnumber} onChange={(e) => setForm({ ...form, documentnumber: e.target.value })} />
        </label>
        {!warehouse && <label className="md:col-span-2"><span className={fap.label}>Remarks</span><textarea className={fap.input} value={form.custodyRemark} onChange={(e) => setForm({ ...form, custodyRemark: e.target.value })} /></label>}
      </div>
      <button type="submit" className={fap.btnPrimary} disabled={saving || !!loadError}>
        {saving ? 'Saving...' : 'Save custody'}
      </button>
      {message ? <p role="status" className={`text-sm ${fap.textSecondary}`}>{message}</p> : null}
      </form>}
      <AssetRecordHistory title="Custody history" count={history.length}>
        {history.map((record, index) => <CustodyRecordDisplay key={`${String(record.custodyfrom)}-${index}`} value={record} />)}
      </AssetRecordHistory>
    </div>
  );
}
