'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

type FormSectionId = (typeof FORM_SECTIONS)[number]['id'];

function Field({
  label,
  children,
  styles,
}: {
  label: string;
  children: React.ReactNode;
  styles: EmployeeMasterFormStyles;
}) {
  return (
    <div>
      <label className={`block text-sm font-medium mb-1 ${styles.labelText}`}>{label}</label>
      {children}
    </div>
  );
}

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
  const [section, setSection] = useState<FormSectionId>('identity');
  const [locationOptions, setLocationOptions] = useState<EmployeeLocationOption[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(true);
  const [locationLoadError, setLocationLoadError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [locationChanged, setLocationChanged] = useState(false);
  const sectionIndex = FORM_SECTIONS.findIndex((item) => item.id === section);
  const locationType = normalizeEmployeeLocationType(formData.locationType);
  const availableLocations = locationOptions.filter((option) => option.locationType === locationType);

  useEffect(() => {
    setLocationChanged(false);
    setLocationError('');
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
    const nextSection = FORM_SECTIONS[nextIndex];
    if (nextSection) {
      setSection(nextSection.id);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    setLocationError('');
    if (!formData.empno.trim() || !formData.empname.trim()) {
      event.preventDefault();
      setSection('identity');
      return;
    }
    if ((!editing || locationChanged) && formData.locationType && !formData.location) {
      event.preventDefault();
      setLocationError('Select an existing location for the selected location type.');
      setSection('employment');
      return;
    }
    onSubmit(event);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {locationError && <p role="alert" className="text-sm text-red-500">{locationError}</p>}
      <Tabs value={section} onValueChange={(value) => setSection(value as FormSectionId)}>
        <TabsList className={`${styles.tabsBg} mb-4 flex h-auto w-full flex-wrap justify-start gap-1 rounded-xl p-1`}>
          {FORM_SECTIONS.map((item) => (
            <TabsTrigger key={item.id} value={item.id} className={`${styles.tabsTrigger} rounded-lg px-4 py-2`}>
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="identity" forceMount className={section === 'identity' ? 'block' : 'hidden'}>
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Identity</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>
              Employee number, legal name, and national ID documents. Rental employees use numbers starting with R.
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Employee Number *" styles={styles}>
                <Input
                  value={formData.empno}
                  onChange={(e) => setField('empno', e.target.value)}
                  required
                  disabled={editing}
                  className={`${inputClass} ${styles.inputDisabled}`}
                />
              </Field>
              <Field label="Employee Name *" styles={styles}>
                <Input
                  value={formData.empname}
                  onChange={(e) => setField('empname', e.target.value)}
                  required
                  className={inputClass}
                />
              </Field>
              <Field label="Arabic Name" styles={styles}>
                <Input value={formData.arabicName} onChange={(e) => setField('arabicName', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Nationality" styles={styles}>
                <Input value={formData.nationality} onChange={(e) => setField('nationality', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Identity Type" styles={styles}>
                <select value={formData.identityType} onChange={(e) => setField('identityType', e.target.value)} className={selectClass}>
                  <option value="" className={styles.selectOption}>Select identity type</option>
                  {IDENTITY_DOCUMENT_TYPES.filter((type) => type !== 'passport').map((type) => (
                    <option key={type} value={type} className={styles.selectOption}>
                      {type.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="National ID / Iqama / Aadhaar" styles={styles}>
                <Input value={formData.identityNumber} onChange={(e) => setField('identityNumber', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Identity Country" styles={styles}>
                <Input value={formData.identityCountry} onChange={(e) => setField('identityCountry', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Identity Expiry Date" styles={styles}>
                <Input type="date" value={formData.identityExpiryDate} onChange={(e) => setField('identityExpiryDate', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Passport Number" styles={styles}>
                <Input value={formData.passportNumber} onChange={(e) => setField('passportNumber', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Passport Expiry Date" styles={styles}>
                <Input type="date" value={formData.passportExpiryDate} onChange={(e) => setField('passportExpiryDate', e.target.value)} className={inputClass} />
              </Field>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="personal">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Personal</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>Date of birth, gender, and other personal details.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Date of Birth" styles={styles}>
                <Input type="date" value={formData.dob} onChange={(e) => setField('dob', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Gender" styles={styles}>
                <select value={formData.gender} onChange={(e) => setField('gender', e.target.value)} className={selectClass}>
                  <option value="" className={styles.selectOption}>Select gender</option>
                  <option value="M" className={styles.selectOption}>Male</option>
                  <option value="F" className={styles.selectOption}>Female</option>
                  <option value="O" className={styles.selectOption}>Other</option>
                </select>
              </Field>
              <Field label="Marital Status" styles={styles}>
                <Input value={formData.maritalStatus} onChange={(e) => setField('maritalStatus', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Blood Group" styles={styles}>
                <Input value={formData.bloodGroup} onChange={(e) => setField('bloodGroup', e.target.value)} className={inputClass} />
              </Field>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="contact">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Contact</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>Work contact, personal contact, and emergency details.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Email" styles={styles}>
                <Input type="email" value={formData.email} onChange={(e) => setField('email', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Phone" styles={styles}>
                <Input value={formData.phone} onChange={(e) => setField('phone', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Personal Email" styles={styles}>
                <Input type="email" value={formData.personalEmail} onChange={(e) => setField('personalEmail', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Emergency Contact Name" styles={styles}>
                <Input value={formData.emergencyContactName} onChange={(e) => setField('emergencyContactName', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Emergency Contact Relation" styles={styles}>
                <Input value={formData.emergencyContactRelation} onChange={(e) => setField('emergencyContactRelation', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Emergency Contact Phone" styles={styles}>
                <Input value={formData.emergencyContactPhone} onChange={(e) => setField('emergencyContactPhone', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Current Address" styles={styles}>
                <Input value={formData.currentAddress} onChange={(e) => setField('currentAddress', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Home Country Address" styles={styles}>
                <Input value={formData.homeCountryAddress} onChange={(e) => setField('homeCountryAddress', e.target.value)} className={inputClass} />
              </Field>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="employment">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Employment</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>Department, designation, reporting, and assignment details.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Department" styles={styles}>
                <select value={formData.department} onChange={(e) => setField('department', e.target.value)} className={selectClass}>
                  <option value="" className={styles.selectOption}>Select Department</option>
                  {departments.map((department) => (
                    <option key={department._id} value={department.name} className={styles.selectOption}>
                      {department.parentName ? `${department.parentName} / ${department.name}` : department.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Designation" styles={styles}>
                <select value={formData.designation} onChange={(e) => setField('designation', e.target.value)} className={selectClass}>
                  <option value="" className={styles.selectOption}>Select Designation</option>
                  {designations.map((designation) => (
                    <option key={designation._id} value={designation.name} className={styles.selectOption}>
                      {designation.parentName ? `${designation.parentName} / ${designation.name}` : designation.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Grade" styles={styles}>
                <Input value={formData.grade} onChange={(e) => setField('grade', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Trade" styles={styles}>
                <Input value={formData.trade} onChange={(e) => setField('trade', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Position" styles={styles}>
                <Input value={formData.position} onChange={(e) => setField('position', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Manager Employee Number" styles={styles}>
                <Input value={formData.managerEmpno} onChange={(e) => setField('managerEmpno', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Location Type" styles={styles}>
                <select
                  aria-label="Location Type"
                  value={locationType || formData.locationType}
                  onChange={(e) => {
                    setLocationError('');
                    setLocationChanged(true);
                    onChange({ ...formData, locationType: e.target.value, location: '' });
                  }}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>Select location type</option>
                  {formData.locationType && !locationType && (
                    <option value={formData.locationType} disabled>{formData.locationType} (existing legacy value)</option>
                  )}
                  <option value="warehouse" className={styles.selectOption}>Warehouse</option>
                  <option value="camp/office" className={styles.selectOption}>Camp / office</option>
                  <option value="project_site" className={styles.selectOption}>Project site</option>
                </select>
              </Field>
              <Field label="Location" styles={styles}>
                <select
                  aria-label="Location"
                  value={formData.location}
                  onChange={(e) => {
                    setLocationChanged(true);
                    setLocationError('');
                    setField('location', e.target.value);
                  }}
                  disabled={!locationType || locationsLoading || !!locationLoadError}
                  className={selectClass}
                >
                  <option value="" className={styles.selectOption}>
                    Select existing location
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
                {locationLoadError && <p role="alert" className="mt-1 text-sm text-red-500">{locationLoadError}</p>}
                {!locationsLoading && !locationLoadError && locationType && availableLocations.length === 0 && (
                  <p className={`mt-1 text-sm ${styles.searchInfo}`}>No existing locations for this type.</p>
                )}
                {editing && formData.location && !formData.locationType && (
                  <p className={`mt-1 text-sm ${styles.searchInfo}`}>Legacy assignment is preserved unless you select a new location type and location.</p>
                )}
              </Field>
              <Field label="Employment Type" styles={styles}>
                <select
                  value={/^R/i.test(formData.empno.trim()) ? 'rental' : formData.employmentType}
                  onChange={(e) => setField('employmentType', e.target.value)}
                  disabled={/^R/i.test(formData.empno.trim())}
                  className={selectClass}
                >
                  {EMPLOYMENT_TYPES.map((type) => (
                    <option key={type} value={type} className={styles.selectOption}>
                      {type}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Join Date" styles={styles}>
                <Input type="date" value={formData.joinDate} onChange={(e) => setField('joinDate', e.target.value)} className={inputClass} />
              </Field>
              {editing && (
                <Field label="Status" styles={styles}>
                  <select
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
                </Field>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="compliance">
          <div className={`${styles.cardBg} rounded-2xl p-5`}>
            <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>Compliance</h3>
            <p className={`mb-4 text-sm ${styles.searchInfo}`}>GOSI, Iqama profession, sponsor, and medical fitness.</p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="GOSI Number" styles={styles}>
                <Input value={formData.gosiNumber} onChange={(e) => setField('gosiNumber', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Iqama Profession" styles={styles}>
                <Input value={formData.iqamaProfession} onChange={(e) => setField('iqamaProfession', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Sponsor Name" styles={styles}>
                <Input value={formData.sponsorName} onChange={(e) => setField('sponsorName', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Medical Fitness Expiry" styles={styles}>
                <Input type="date" value={formData.medicalFitnessExpiry} onChange={(e) => setField('medicalFitnessExpiry', e.target.value)} className={inputClass} />
              </Field>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => goToSection(sectionIndex - 1)}
          disabled={sectionIndex === 0}
          className={styles.buttonSecondary}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => goToSection(sectionIndex + 1)}
          disabled={sectionIndex === FORM_SECTIONS.length - 1}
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
