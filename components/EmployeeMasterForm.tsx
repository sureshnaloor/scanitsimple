'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  EMPLOYMENT_TYPES,
  IDENTITY_DOCUMENT_TYPES,
  type EmployeeFormValues,
} from '@/types/employee';
import {
  normalizeEmployeeLocationType,
  type EmployeeLocationOption,
} from '@/lib/employee-locations';
import { useFormFieldRules } from '@/lib/use-form-field-rules';
import { FormMandatoryFieldsButton } from '@/components/admin/FormMandatoryFieldsEditor';
import { useFormCustomElements } from '@/lib/use-form-custom-elements';
import { FormAdditionalElementsButton } from '@/components/admin/FormAdditionalElementsEditor';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import { DynamicSectionPanel } from '@/components/forms/DynamicSectionPanel';
import type { FormCustomSectionDef } from '@/lib/form-custom-elements';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';

interface LookupItem {
  _id: string;
  name: string;
  parentName?: string | null;
}

interface EmployeeMasterFormStyles {
  cardBg: string;
  cardTitle: string;
  inputBg: string;
  inputDisabled: string;
  buttonPrimary: string;
  buttonSecondary: string;
  selectBg: string;
  selectOption: string;
  labelText: string;
  tabsBg: string;
  tabsTrigger: string;
  searchInfo: string;
}

interface EmployeeMasterFormProps {
  formData: EmployeeFormValues;
  departments: LookupItem[];
  designations: LookupItem[];
  editing: boolean;
  styles: EmployeeMasterFormStyles;
  onChange: (next: EmployeeFormValues) => void;
  onSubmit: (event: React.FormEvent) => void;
  onCancel: () => void;
}

const FORM_SECTIONS = [
  { id: 'identity', label: 'Identity' },
  { id: 'personal', label: 'Personal' },
  { id: 'contact', label: 'Contact' },
  { id: 'employment', label: 'Employment' },
  { id: 'compliance', label: 'Compliance' },
] as const;

export function EmployeeMasterForm({
  formData,
  departments,
  designations,
  editing,
  styles,
  onChange,
  onSubmit,
  onCancel,
}: EmployeeMasterFormProps) {
  const [section, setSection] = useState<string>('identity');
  const [locationOptions, setLocationOptions] = useState<EmployeeLocationOption[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationLoadError, setLocationLoadError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [validationError, setValidationError] = useState('');
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [locationChanged, setLocationChanged] = useState(false);
  const { isRequired: isRuleRequired, getMissingFields } = useFormFieldRules('employee');
  const {
    sections: customSections,
    getElementsForBuiltInSection,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('employee');

  const allSections = useMemo(
    () => [
      ...FORM_SECTIONS.map((item) => ({
        id: item.id as string,
        label: item.label,
        custom: null as FormCustomSectionDef | null,
      })),
      ...customSections.map((sec) => ({
        id: sec.sectionKey,
        label: sec.label,
        custom: sec,
      })),
    ],
    [customSections]
  );

  // Admin-configured mandatory fields apply on Create only so legacy edits are never blocked.
  const isFieldRequired = (key: keyof EmployeeFormValues): boolean => {
    if (key === 'empno' || key === 'empname') return true;
    return !editing && isRuleRequired(key);
  };

  const ph = (key: keyof EmployeeFormValues, optionalText: string, requiredText?: string): string => {
    if (!isFieldRequired(key)) return optionalText;
    if (requiredText) return requiredText;
    const lowered = optionalText.charAt(0).toLowerCase() + optionalText.slice(1);
    return `Required — ${lowered}`;
  };

  const selectPrompt = (key: keyof EmployeeFormValues, label: string): string =>
    isFieldRequired(key) ? `Required — select ${label}...` : `Select ${label}...`;

  const sectionIndex = allSections.findIndex((item) => item.id === section);
  const locationType = normalizeEmployeeLocationType(formData.locationType);
  const availableLocations = locationOptions.filter((option) => option.locationType === locationType);
  const isLocationRequired =
    Boolean((!editing || locationChanged) && locationType) || isFieldRequired('location');

  const missingCountBySection = useMemo(() => {
    const counts = new Map<string, number>();
    if (editing) return counts;
    const missing = getMissingFields(formData as unknown as Record<string, unknown>);
    for (const field of missing) {
      if (field.sectionId) {
        counts.set(field.sectionId, (counts.get(field.sectionId) ?? 0) + 1);
      }
    }
    // Count unfilled required custom elements attached to built-in sections
    for (const builtIn of FORM_SECTIONS) {
      const attached = getElementsForBuiltInSection(builtIn.id);
      for (const el of attached) {
        if (!el.validation?.required) continue;
        const val = formData.customFields?.[el.key];
        const filled =
          el.type === 'toggle'
            ? val === true
            : val !== undefined && val !== null && String(val).trim().length > 0;
        if (!filled) {
          counts.set(builtIn.id, (counts.get(builtIn.id) ?? 0) + 1);
        }
      }
    }
    // Count unfilled required fields in single-mode custom sections
    for (const sec of customSections) {
      if (sec.mode !== 'single') continue;
      const secEls = getElementsForCustomSection(sec.sectionKey);
      const secVal = formData.customSections?.[sec.sectionKey];
      const map = secVal && !Array.isArray(secVal) ? secVal : {};
      for (const el of secEls) {
        if (!el.validation?.required) continue;
        const val = map[el.key];
        const filled =
          el.type === 'toggle'
            ? val === true
            : val !== undefined && val !== null && String(val).trim().length > 0;
        if (!filled) {
          counts.set(sec.sectionKey, (counts.get(sec.sectionKey) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [
    editing,
    formData,
    getMissingFields,
    getElementsForBuiltInSection,
    getElementsForCustomSection,
    customSections,
  ]);

  useEffect(() => {
    setLocationChanged(false);
    setLocationError('');
    setValidationError('');
    setCustomFieldErrors({});
    setCustomSectionErrors({});
  }, [editing, formData.empno]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch('/api/employees/location-options', { signal: controller.signal });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.data)) {
          throw new Error(result.error || 'Failed to load employee locations');
        }
        setLocationOptions(result.data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setLocationLoadError(error instanceof Error ? error.message : 'Failed to load employee locations');
        }
      } finally {
        if (!controller.signal.aborted) setLocationsLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  const setField = (key: keyof EmployeeFormValues, value: string) => {
    if (validationError) setValidationError('');
    if (key === 'empno') {
      const rental = /^R/i.test(value.trim());
      onChange({
        ...formData,
        empno: value,
        employmentType: rental ? 'rental' : formData.employmentType === 'rental' ? 'own' : formData.employmentType,
      });
      return;
    }
    onChange({ ...formData, [key]: value });
  };

  const inputClass = `${styles.inputBg} rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all`;
  const selectClass = `w-full px-4 py-2 ${styles.selectBg} rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all`;

  const goToSection = (nextIndex: number) => {
    const nextSection = allSections[nextIndex];
    if (nextSection) {
      setSection(nextSection.id);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    setLocationError('');
    setValidationError('');
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    if (!formData.empno.trim() || !formData.empname.trim()) {
      event.preventDefault();
      setValidationError('Please fill in the required fields: Employee Number, Employee Name.');
      setSection('identity');
      return;
    }
    if (!editing) {
      const missing = getMissingFields(formData as unknown as Record<string, unknown>);
      if (missing.length > 0) {
        event.preventDefault();
        const details = missing
          .map((field) => `${field.label} (${field.section})`)
          .join(', ');
        setValidationError(`Please fill in all mandatory fields: ${details}`);
        const firstSectionId = missing[0].sectionId;
        if (firstSectionId) {
          setSection(firstSectionId);
        }
        return;
      }
    }
    if ((!editing || locationChanged) && formData.locationType && !formData.location) {
      event.preventDefault();
      setLocationError('Select an existing location for the selected location type.');
      setSection('employment');
      return;
    }
    const customCheck = validateCustomElements(formData.customFields, !editing);
    if (customCheck.error) {
      event.preventDefault();
      setCustomFieldErrors(customCheck.fieldErrors);
      setValidationError(customCheck.error);
      const firstErrorKey = Object.keys(customCheck.fieldErrors)[0];
      for (const builtIn of FORM_SECTIONS) {
        if (getElementsForBuiltInSection(builtIn.id).some((el) => el.key === firstErrorKey)) {
          setSection(builtIn.id);
          break;
        }
      }
      return;
    }
    const sectionsCheck = validateCustomSections(formData.customSections, !editing);
    if (sectionsCheck.error) {
      event.preventDefault();
      setCustomSectionErrors(sectionsCheck.sectionErrors);
      setValidationError(sectionsCheck.error);
      const firstBadSection = Object.keys(sectionsCheck.sectionErrors)[0];
      if (firstBadSection) {
        setSection(firstBadSection);
      }
      return;
    }
    onSubmit(event);
  };

  const handleAttachedCustomChange = (next: NonNullable<EmployeeFormValues['customFields']>) => {
    setCustomFieldErrors({});
    if (validationError) setValidationError('');
    onChange({ ...formData, customFields: next });
  };

  return (
    <form onSubmit={handleSubmit} noValidate={!editing} className="space-y-6">
      {(validationError || locationError) && (
        <div
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
        >
          {validationError || locationError}
        </div>
      )}
      <Tabs value={section} onValueChange={(value) => setSection(value)}>
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
          <FormMandatoryFieldsButton formKey="employee" />
          <FormAdditionalElementsButton formKey="employee" />
        </div>
        <TabsList className={`${styles.tabsBg} mb-4 flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl p-1`}>
          {allSections.map((item) => {
            const missingCount = missingCountBySection.get(item.id) ?? 0;
            const secVal = item.custom ? formData.customSections?.[item.id] : undefined;
            const entryCount = Array.isArray(secVal) ? secVal.length : 0;
            return (
              <TabsTrigger
                key={item.id}
                value={item.id}
                className={`${styles.tabsTrigger} inline-flex items-center gap-1.5 rounded-lg px-4 py-2`}
              >
                <span>{item.label}</span>
                {!editing && missingCount > 0 && (
                  <span
                    className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500/15 px-1 text-[10px] font-bold text-red-600 dark:text-red-300"
                    title={`${missingCount} mandatory field${missingCount === 1 ? '' : 's'} remaining`}
                  >
                    {missingCount}
                  </span>
                )}
                {item.custom?.mode === 'repeatable' && entryCount > 0 && (
                  <span
                    className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-teal/15 px-1 text-[10px] font-bold text-accent-teal"
                    title={`${entryCount} entr${entryCount === 1 ? 'y' : 'ies'}`}
                  >
                    {entryCount}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="identity" forceMount className={section === 'identity' ? 'block' : 'hidden'}>
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Identity</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>
              Employee number, legal name, and national ID documents. Rental employees use numbers starting with R.
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Employee Number" htmlFor="emp-empno" required>
                <Input
                  id="emp-empno"
                  value={formData.empno}
                  onChange={(e) => setField('empno', e.target.value)}
                  required
                  disabled={editing}
                  placeholder="Required — enter employee number (e.g. 1042 or R1042)"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className={`${inputClass} ${styles.inputDisabled}`}
                />
              </FormField>
              <FormField label="Employee Name" htmlFor="emp-empname" required>
                <Input
                  id="emp-empname"
                  value={formData.empname}
                  onChange={(e) => setField('empname', e.target.value)}
                  required
                  placeholder="Required — enter full legal name"
                  autoComplete="name"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Arabic Name" htmlFor="emp-arabic-name" required={isFieldRequired('arabicName')}>
                <Input
                  id="emp-arabic-name"
                  value={formData.arabicName}
                  onChange={(e) => setField('arabicName', e.target.value)}
                  required={isFieldRequired('arabicName')}
                  placeholder={ph('arabicName', 'Enter full name in Arabic')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Nationality" htmlFor="emp-nationality" required={isFieldRequired('nationality')}>
                <Input
                  id="emp-nationality"
                  value={formData.nationality}
                  onChange={(e) => setField('nationality', e.target.value)}
                  required={isFieldRequired('nationality')}
                  placeholder={ph('nationality', 'e.g. Saudi, Indian, Filipino', 'Required — enter nationality')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Identity Type" htmlFor="emp-identity-type" required={isFieldRequired('identityType')}>
                <select
                  id="emp-identity-type"
                  value={formData.identityType}
                  onChange={(e) => setField('identityType', e.target.value)}
                  required={isFieldRequired('identityType')}
                  data-required={isFieldRequired('identityType') ? 'true' : undefined}
                  data-empty={!formData.identityType ? 'true' : undefined}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>{selectPrompt('identityType', 'identity type')}</option>
                  {IDENTITY_DOCUMENT_TYPES.filter((type) => type !== 'passport').map((type) => (
                    <option key={type} value={type} className={styles.selectOption}>
                      {type.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="National ID / Iqama / Aadhaar" htmlFor="emp-identity-number" required={isFieldRequired('identityNumber')}>
                <Input
                  id="emp-identity-number"
                  value={formData.identityNumber}
                  onChange={(e) => setField('identityNumber', e.target.value)}
                  required={isFieldRequired('identityNumber')}
                  placeholder={ph('identityNumber', 'Enter ID or Iqama number')}
                  autoCorrect="off"
                  spellCheck={false}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Identity Country" htmlFor="emp-identity-country" required={isFieldRequired('identityCountry')}>
                <Input
                  id="emp-identity-country"
                  value={formData.identityCountry}
                  onChange={(e) => setField('identityCountry', e.target.value)}
                  required={isFieldRequired('identityCountry')}
                  placeholder={ph('identityCountry', 'e.g. Saudi Arabia', 'Required — enter identity country')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Identity Expiry Date" htmlFor="emp-identity-expiry" required={isFieldRequired('identityExpiryDate')}>
                <Input
                  id="emp-identity-expiry"
                  type="date"
                  value={formData.identityExpiryDate}
                  onChange={(e) => setField('identityExpiryDate', e.target.value)}
                  required={isFieldRequired('identityExpiryDate')}
                  data-required={isFieldRequired('identityExpiryDate') ? 'true' : undefined}
                  data-empty={!formData.identityExpiryDate ? 'true' : undefined}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Passport Number" htmlFor="emp-passport-number" required={isFieldRequired('passportNumber')}>
                <Input
                  id="emp-passport-number"
                  value={formData.passportNumber}
                  onChange={(e) => setField('passportNumber', e.target.value)}
                  required={isFieldRequired('passportNumber')}
                  placeholder={ph('passportNumber', 'Enter passport number')}
                  autoCorrect="off"
                  spellCheck={false}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Passport Expiry Date" htmlFor="emp-passport-expiry" required={isFieldRequired('passportExpiryDate')}>
                <Input
                  id="emp-passport-expiry"
                  type="date"
                  value={formData.passportExpiryDate}
                  onChange={(e) => setField('passportExpiryDate', e.target.value)}
                  required={isFieldRequired('passportExpiryDate')}
                  data-required={isFieldRequired('passportExpiryDate') ? 'true' : undefined}
                  data-empty={!formData.passportExpiryDate ? 'true' : undefined}
                  className={inputClass}
                />
              </FormField>
            </div>
            <DynamicFormElements
              elements={getElementsForBuiltInSection('identity')}
              values={formData.customFields ?? {}}
              onChange={handleAttachedCustomChange}
              enforceRequired={!editing}
              fieldErrors={customFieldErrors}
              bare
              className="mt-4 border-t border-primary-light pt-4"
            />
          </div>
        </TabsContent>

        <TabsContent value="personal">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Personal</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>Date of birth, gender, and other personal details.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Date of Birth" htmlFor="emp-dob" required={isFieldRequired('dob')}>
                <Input
                  id="emp-dob"
                  type="date"
                  value={formData.dob}
                  onChange={(e) => setField('dob', e.target.value)}
                  required={isFieldRequired('dob')}
                  data-required={isFieldRequired('dob') ? 'true' : undefined}
                  data-empty={!formData.dob ? 'true' : undefined}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Gender" htmlFor="emp-gender" required={isFieldRequired('gender')}>
                <select
                  id="emp-gender"
                  value={formData.gender}
                  onChange={(e) => setField('gender', e.target.value)}
                  required={isFieldRequired('gender')}
                  data-required={isFieldRequired('gender') ? 'true' : undefined}
                  data-empty={!formData.gender ? 'true' : undefined}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>{selectPrompt('gender', 'gender')}</option>
                  <option value="M" className={styles.selectOption}>Male</option>
                  <option value="F" className={styles.selectOption}>Female</option>
                  <option value="O" className={styles.selectOption}>Other</option>
                </select>
              </FormField>
              <FormField label="Marital Status" htmlFor="emp-marital-status" required={isFieldRequired('maritalStatus')}>
                <Input
                  id="emp-marital-status"
                  value={formData.maritalStatus}
                  onChange={(e) => setField('maritalStatus', e.target.value)}
                  required={isFieldRequired('maritalStatus')}
                  placeholder={ph('maritalStatus', 'e.g. Single, Married', 'Required — enter marital status')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Blood Group" htmlFor="emp-blood-group" required={isFieldRequired('bloodGroup')}>
                <Input
                  id="emp-blood-group"
                  value={formData.bloodGroup}
                  onChange={(e) => setField('bloodGroup', e.target.value)}
                  required={isFieldRequired('bloodGroup')}
                  placeholder={ph('bloodGroup', 'e.g. O+, A+, B-', 'Required — enter blood group')}
                  className={inputClass}
                />
              </FormField>
            </div>
            <DynamicFormElements
              elements={getElementsForBuiltInSection('personal')}
              values={formData.customFields ?? {}}
              onChange={handleAttachedCustomChange}
              enforceRequired={!editing}
              fieldErrors={customFieldErrors}
              bare
              className="mt-4 border-t border-primary-light pt-4"
            />
          </div>
        </TabsContent>

        <TabsContent value="contact">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Contact</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>Work contact, personal contact, and emergency details.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Email" htmlFor="emp-email" required={isFieldRequired('email')}>
                <Input
                  id="emp-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setField('email', e.target.value)}
                  required={isFieldRequired('email')}
                  placeholder={ph('email', 'e.g. name@company.com', 'Required — enter work email')}
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Phone" htmlFor="emp-phone" required={isFieldRequired('phone')}>
                <Input
                  id="emp-phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  required={isFieldRequired('phone')}
                  placeholder={ph('phone', 'e.g. +966 5X XXX XXXX', 'Required — enter phone number')}
                  autoComplete="tel"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Personal Email" htmlFor="emp-personal-email" required={isFieldRequired('personalEmail')}>
                <Input
                  id="emp-personal-email"
                  type="email"
                  value={formData.personalEmail}
                  onChange={(e) => setField('personalEmail', e.target.value)}
                  required={isFieldRequired('personalEmail')}
                  placeholder={ph('personalEmail', 'e.g. personal@example.com', 'Required — enter personal email')}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Emergency Contact Name" htmlFor="emp-emergency-name" required={isFieldRequired('emergencyContactName')}>
                <Input
                  id="emp-emergency-name"
                  value={formData.emergencyContactName}
                  onChange={(e) => setField('emergencyContactName', e.target.value)}
                  required={isFieldRequired('emergencyContactName')}
                  placeholder={ph('emergencyContactName', 'Enter emergency contact name')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Emergency Contact Relation" htmlFor="emp-emergency-relation" required={isFieldRequired('emergencyContactRelation')}>
                <Input
                  id="emp-emergency-relation"
                  value={formData.emergencyContactRelation}
                  onChange={(e) => setField('emergencyContactRelation', e.target.value)}
                  required={isFieldRequired('emergencyContactRelation')}
                  placeholder={ph('emergencyContactRelation', 'e.g. Spouse, Parent, Sibling', 'Required — enter relation')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Emergency Contact Phone" htmlFor="emp-emergency-phone" required={isFieldRequired('emergencyContactPhone')}>
                <Input
                  id="emp-emergency-phone"
                  type="tel"
                  value={formData.emergencyContactPhone}
                  onChange={(e) => setField('emergencyContactPhone', e.target.value)}
                  required={isFieldRequired('emergencyContactPhone')}
                  placeholder={ph('emergencyContactPhone', 'e.g. +966 5X XXX XXXX', 'Required — enter emergency phone')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Current Address" htmlFor="emp-current-address" required={isFieldRequired('currentAddress')}>
                <Input
                  id="emp-current-address"
                  value={formData.currentAddress}
                  onChange={(e) => setField('currentAddress', e.target.value)}
                  required={isFieldRequired('currentAddress')}
                  placeholder={ph('currentAddress', 'Enter current residential address')}
                  autoComplete="street-address"
                  className={inputClass}
                />
              </FormField>
              <FormField label="Home Country Address" htmlFor="emp-home-address" required={isFieldRequired('homeCountryAddress')}>
                <Input
                  id="emp-home-address"
                  value={formData.homeCountryAddress}
                  onChange={(e) => setField('homeCountryAddress', e.target.value)}
                  required={isFieldRequired('homeCountryAddress')}
                  placeholder={ph('homeCountryAddress', 'Enter home country address')}
                  className={inputClass}
                />
              </FormField>
            </div>
            <DynamicFormElements
              elements={getElementsForBuiltInSection('contact')}
              values={formData.customFields ?? {}}
              onChange={handleAttachedCustomChange}
              enforceRequired={!editing}
              fieldErrors={customFieldErrors}
              bare
              className="mt-4 border-t border-primary-light pt-4"
            />
          </div>
        </TabsContent>

        <TabsContent value="employment">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Employment</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>Department, designation, reporting, and assignment details.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="Department" htmlFor="emp-department" required={isFieldRequired('department')}>
                <select
                  id="emp-department"
                  value={formData.department}
                  onChange={(e) => setField('department', e.target.value)}
                  required={isFieldRequired('department')}
                  data-required={isFieldRequired('department') ? 'true' : undefined}
                  data-empty={!formData.department ? 'true' : undefined}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>{selectPrompt('department', 'department')}</option>
                  {departments.map((department) => (
                    <option key={department._id} value={department.name} className={styles.selectOption}>
                      {department.parentName ? `${department.parentName} / ${department.name}` : department.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Designation" htmlFor="emp-designation" required={isFieldRequired('designation')}>
                <select
                  id="emp-designation"
                  value={formData.designation}
                  onChange={(e) => setField('designation', e.target.value)}
                  required={isFieldRequired('designation')}
                  data-required={isFieldRequired('designation') ? 'true' : undefined}
                  data-empty={!formData.designation ? 'true' : undefined}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>{selectPrompt('designation', 'designation')}</option>
                  {designations.map((designation) => (
                    <option key={designation._id} value={designation.name} className={styles.selectOption}>
                      {designation.parentName ? `${designation.parentName} / ${designation.name}` : designation.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Grade" htmlFor="emp-grade" required={isFieldRequired('grade')}>
                <Input
                  id="emp-grade"
                  value={formData.grade}
                  onChange={(e) => setField('grade', e.target.value)}
                  required={isFieldRequired('grade')}
                  placeholder={ph('grade', 'e.g. G5, Senior', 'Required — enter grade')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Trade" htmlFor="emp-trade" required={isFieldRequired('trade')}>
                <Input
                  id="emp-trade"
                  value={formData.trade}
                  onChange={(e) => setField('trade', e.target.value)}
                  required={isFieldRequired('trade')}
                  placeholder={ph('trade', 'e.g. Electrician, Welder', 'Required — enter trade')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Position" htmlFor="emp-position" required={isFieldRequired('position')}>
                <Input
                  id="emp-position"
                  value={formData.position}
                  onChange={(e) => setField('position', e.target.value)}
                  required={isFieldRequired('position')}
                  placeholder={ph('position', 'e.g. Site Supervisor', 'Required — enter position')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Manager Employee Number" htmlFor="emp-manager" required={isFieldRequired('managerEmpno')}>
                <Input
                  id="emp-manager"
                  value={formData.managerEmpno}
                  onChange={(e) => setField('managerEmpno', e.target.value)}
                  required={isFieldRequired('managerEmpno')}
                  placeholder={ph('managerEmpno', 'e.g. 1001', 'Required — enter manager employee number')}
                  autoCorrect="off"
                  spellCheck={false}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Location Type" htmlFor="emp-location-type" required={isFieldRequired('locationType') || isFieldRequired('location')}>
                <select
                  id="emp-location-type"
                  value={locationType || formData.locationType}
                  onChange={(e) => {
                    setLocationError('');
                    setValidationError('');
                    setLocationChanged(true);
                    onChange({ ...formData, locationType: e.target.value, location: '' });
                  }}
                  required={isFieldRequired('locationType') || isFieldRequired('location')}
                  data-required={isFieldRequired('locationType') || isFieldRequired('location') ? 'true' : undefined}
                  data-empty={!(locationType || formData.locationType) ? 'true' : undefined}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>
                    {isFieldRequired('locationType') || isFieldRequired('location')
                      ? 'Required — select location type...'
                      : 'Select location type...'}
                  </option>
                  {formData.locationType && !locationType && (
                    <option value={formData.locationType} disabled>{formData.locationType} (existing legacy value)</option>
                  )}
                  <option value="warehouse" className={styles.selectOption}>Warehouse</option>
                  <option value="camp/office" className={styles.selectOption}>Camp / office</option>
                  <option value="project_site" className={styles.selectOption}>Project site</option>
                </select>
              </FormField>
              <FormField label="Location" htmlFor="emp-location" required={isLocationRequired}>
                <select
                  id="emp-location"
                  value={formData.location}
                  onChange={(e) => {
                    setLocationChanged(true);
                    setLocationError('');
                    setField('location', e.target.value);
                  }}
                  required={isLocationRequired}
                  data-required={isLocationRequired ? 'true' : undefined}
                  data-empty={!formData.location ? 'true' : undefined}
                  disabled={!locationType || locationsLoading || !!locationLoadError}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>
                    {isLocationRequired ? 'Required — select existing location...' : 'Select existing location...'}
                  </option>
                  {formData.location && !availableLocations.some((option) => option.label === formData.location) && (
                    <option value={formData.location} disabled>{formData.location} (existing value — unchanged)</option>
                  )}
                  {availableLocations.map((option) => (
                    <option key={`${option.locationType}:${option.id}`} value={option.label} className={styles.selectOption}>
                      {option.label}
                    </option>
                  ))}
                </select>
                {locationsLoading && <div className="mt-2 flex justify-end"><EpcoraSpinner size="sm" label="Loading locations…" /></div>}
                {locationLoadError && <p role="alert" className="app-form-error">{locationLoadError}</p>}
                {!locationsLoading && !locationLoadError && isFieldRequired('location') && !locationType && (
                  <p className="app-form-hint">Choose a Location Type first to pick an existing location.</p>
                )}
                {!locationsLoading && !locationLoadError && locationType && availableLocations.length === 0 && (
                  <p className="app-form-hint">No existing locations for this type.</p>
                )}
                {editing && formData.location && !formData.locationType && (
                  <p className="app-form-hint">Legacy assignment is preserved unless you select a new location type and location.</p>
                )}
              </FormField>
              <FormField label="Employment Type" htmlFor="emp-employment-type" required={isFieldRequired('employmentType')}>
                <select
                  id="emp-employment-type"
                  value={/^R/i.test(formData.empno.trim()) ? 'rental' : formData.employmentType}
                  onChange={(e) => setField('employmentType', e.target.value)}
                  required={isFieldRequired('employmentType')}
                  disabled={/^R/i.test(formData.empno.trim())}
                  className={selectClass}
                >
                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type} value={type} className={styles.selectOption}>
                      {type}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Join Date" htmlFor="emp-join-date" required={isFieldRequired('joinDate')}>
                <Input
                  id="emp-join-date"
                  type="date"
                  value={formData.joinDate}
                  onChange={(e) => setField('joinDate', e.target.value)}
                  required={isFieldRequired('joinDate')}
                  data-required={isFieldRequired('joinDate') ? 'true' : undefined}
                  data-empty={!formData.joinDate ? 'true' : undefined}
                  className={inputClass}
                />
              </FormField>
              {editing && (
                <FormField label="Status" htmlFor="emp-status">
                  <select
                    id="emp-status"
                    value={formData.status}
                    onChange={(e) =>
                      onChange({
                        ...formData,
                        status: e.target.value as EmployeeFormValues['status'],
                        active: e.target.value === 'inactive' || e.target.value === 'terminated' ? 'N' : 'Y',
                      })
                    }
                    className={selectClass}
                  >
                    <option value="active" className={styles.selectOption}>Active</option>
                    <option value="on_leave" className={styles.selectOption}>On Leave</option>
                    <option value="inactive" className={styles.selectOption}>Inactive</option>
                    <option value="terminated" className={styles.selectOption}>Terminated</option>
                  </select>
                </FormField>
              )}
            </div>
            <DynamicFormElements
              elements={getElementsForBuiltInSection('employment')}
              values={formData.customFields ?? {}}
              onChange={handleAttachedCustomChange}
              enforceRequired={!editing}
              fieldErrors={customFieldErrors}
              bare
              className="mt-4 border-t border-primary-light pt-4"
            />
          </div>
        </TabsContent>

        <TabsContent value="compliance">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Compliance</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>GOSI, Iqama profession, sponsor, and medical fitness.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField label="GOSI Number" htmlFor="emp-gosi" required={isFieldRequired('gosiNumber')}>
                <Input
                  id="emp-gosi"
                  value={formData.gosiNumber}
                  onChange={(e) => setField('gosiNumber', e.target.value)}
                  required={isFieldRequired('gosiNumber')}
                  placeholder={ph('gosiNumber', 'Enter GOSI number')}
                  autoCorrect="off"
                  spellCheck={false}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Iqama Profession" htmlFor="emp-iqama-profession" required={isFieldRequired('iqamaProfession')}>
                <Input
                  id="emp-iqama-profession"
                  value={formData.iqamaProfession}
                  onChange={(e) => setField('iqamaProfession', e.target.value)}
                  required={isFieldRequired('iqamaProfession')}
                  placeholder={ph('iqamaProfession', 'Enter profession as printed on Iqama')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Sponsor Name" htmlFor="emp-sponsor-name" required={isFieldRequired('sponsorName')}>
                <Input
                  id="emp-sponsor-name"
                  value={formData.sponsorName}
                  onChange={(e) => setField('sponsorName', e.target.value)}
                  required={isFieldRequired('sponsorName')}
                  placeholder={ph('sponsorName', 'Enter sponsor or company name')}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Medical Fitness Expiry" htmlFor="emp-medical-expiry" required={isFieldRequired('medicalFitnessExpiry')}>
                <Input
                  id="emp-medical-expiry"
                  type="date"
                  value={formData.medicalFitnessExpiry}
                  onChange={(e) => setField('medicalFitnessExpiry', e.target.value)}
                  required={isFieldRequired('medicalFitnessExpiry')}
                  data-required={isFieldRequired('medicalFitnessExpiry') ? 'true' : undefined}
                  data-empty={!formData.medicalFitnessExpiry ? 'true' : undefined}
                  className={inputClass}
                />
              </FormField>
            </div>
            <DynamicFormElements
              elements={getElementsForBuiltInSection('compliance')}
              values={formData.customFields ?? {}}
              onChange={handleAttachedCustomChange}
              enforceRequired={!editing}
              fieldErrors={customFieldErrors}
              bare
              className="mt-4 border-t border-primary-light pt-4"
            />
          </div>
        </TabsContent>

        {customSections.map((sec) => (
          <TabsContent key={sec._id} value={sec.sectionKey}>
            <DynamicSectionPanel
              section={sec}
              elements={getElementsForCustomSection(sec.sectionKey)}
              value={formData.customSections?.[sec.sectionKey]}
              onChange={(nextVal) => {
                setCustomSectionErrors((prev) => {
                  const copy = { ...prev };
                  delete copy[sec.sectionKey];
                  return copy;
                });
                if (validationError) setValidationError('');
                onChange({
                  ...formData,
                  customSections: {
                    ...(formData.customSections ?? {}),
                    [sec.sectionKey]: nextVal,
                  },
                });
              }}
              enforceRequired={!editing}
              fieldErrors={customSectionErrors[sec.sectionKey]}
            />
          </TabsContent>
        ))}
      </Tabs>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => goToSection(sectionIndex - 1)}
          disabled={sectionIndex <= 0}
          className={styles.buttonSecondary}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => goToSection(sectionIndex + 1)}
          disabled={sectionIndex === allSections.length - 1}
          className={styles.buttonSecondary}
        >
          Next
        </Button>
        <Button type="submit" className={styles.buttonPrimary}>
          {editing ? 'Update Employee' : 'Create Employee'}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} className={styles.buttonSecondary}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
