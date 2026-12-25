'use client';
import { useState, useEffect, useCallback } from 'react';
import { PencilIcon, TrashIcon, PlusIcon, XMarkIcon, CheckIcon, MagnifyingGlassIcon, RectangleStackIcon, ArrowUpTrayIcon } from '@heroicons/react/24/outline';
import { adminPageStyles } from '@/lib/adminPageStyles';
import PageHeader from '@/app/components/PageHeader';
import SearchableEmployeeSelect from '@/components/SearchableEmployeeSelect';
import * as XLSX from 'xlsx';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';
import { FormField } from '@/components/ui/form-field';
import { useFormFieldRules } from '@/lib/use-form-field-rules';
import { FormMandatoryFieldsButton } from '@/components/admin/FormMandatoryFieldsEditor';
import { useFormCustomElements } from '@/lib/use-form-custom-elements';
import { FormAdditionalElementsButton } from '@/components/admin/FormAdditionalElementsEditor';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import { DynamicSectionPanel } from '@/components/forms/DynamicSectionPanel';
import { FormSectionTabs } from '@/components/forms/FormSectionTabs';
import type { CustomFieldsMap, CustomSectionsMap } from '@/lib/form-custom-elements';

interface Project {
  _id: string;
  projectname: string;
  wbs: string;
  status: string;
  description?: string;
  projectManagerEmpNo?: string;
  projectManagerName?: string;
  department?: string;
  locationCity?: string;
  startDate?: string | Date;
  endDate?: string | Date;
  customFields?: CustomFieldsMap;
  customSections?: CustomSectionsMap;
  createdAt?: string;
  updatedAt?: string;
}

interface DepartmentRow {
  _id: string;
  name: string;
}

interface BulkProjectRow {
  wbs: string;
  projectname: string;
  status?: string;
  description?: string;
  projectManagerEmpNo: string;
  department: string;
  locationCity: string;
  startDate?: string;
  endDate?: string;
  sourceRow?: number;
}

function toDateInputValue(d: unknown): string {
  if (d == null || d === '') return '';
  const date =
    typeof d === 'string' ? new Date(d) : d instanceof Date ? d : new Date(String(d));
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

const emptyForm = () => ({
  projectname: '',
  wbs: '',
  status: 'active',
  description: '',
  projectManagerEmpNo: '',
  projectManagerName: '',
  department: '',
  locationCity: '',
  startDate: '',
  endDate: '',
  customFields: {} as CustomFieldsMap,
  customSections: {} as CustomSectionsMap,
});

export default function ProjectsManagement() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [departments, setDepartments] = useState<DepartmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState(emptyForm);
  const [departmentCityNames, setDepartmentCityNames] = useState<string[]>([]);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkRows, setBulkRows] = useState<BulkProjectRow[]>([]);
  const [validatedRows, setValidatedRows] = useState<BulkProjectRow[]>([]);
  const [validationMessage, setValidationMessage] = useState('');
  const [validationSummary, setValidationSummary] = useState<{
    totalUploaded: number;
    validForInsert: number;
    skippedExisting: Array<{ wbs: string; sourceRow?: number }>;
  } | null>(null);
  const [bulkErrorModalOpen, setBulkErrorModalOpen] = useState(false);
  const [bulkErrorModalTitle, setBulkErrorModalTitle] = useState('');
  const [bulkErrorModalContent, setBulkErrorModalContent] = useState('');

  const styles = adminPageStyles;
  const { isRequired: isRuleRequired, getMissingFields } = useFormFieldRules('project');
  const {
    existingElements,
    sections: customSections,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('project');
  const [activeSection, setActiveSection] = useState<string>('main');
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const activeCustomSection = customSections.find((s) => s.sectionKey === activeSection);

  const isFieldRequired = (key: string): boolean => {
    if (key === 'projectname' || key === 'wbs' || key === 'status') return true;
    return !editingProject && isRuleRequired(key);
  };

  const ph = (key: string, optionalText: string, requiredText?: string): string => {
    if (!isFieldRequired(key)) return optionalText;
    if (requiredText) return requiredText;
    const lowered = optionalText.charAt(0).toLowerCase() + optionalText.slice(1);
    return `Required — ${lowered}`;
  };

  const selectPrompt = (key: string, label: string): string =>
    isFieldRequired(key) ? `Required — select ${label}...` : `Select ${label}...`;

  const fetchDepartments = useCallback(async () => {
    try {
      const response = await fetch('/api/departments');
      if (!response.ok) return;
      const json = await response.json();
      if (json.success && Array.isArray(json.data)) {
        setDepartments(json.data);
      }
    } catch {
      /* non-fatal */
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    fetchDepartments();
  }, [fetchDepartments]);

  useEffect(() => {
    fetch('/api/location-cities')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setDepartmentCityNames((data.department || []).map((x: { name: string }) => x.name));
      })
      .catch(() => {});
  }, []);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/projects');
      if (!response.ok) throw new Error('Failed to fetch projects');
      const data = await response.json();
      setProjects(data);
    } catch (err) {
      setError('Failed to load projects');
      console.error('Error fetching projects:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);

      if (!formData.projectname.trim() || !formData.wbs.trim()) {
        setError('Project name and WBS are required');
        return;
      }
      if (!formData.status?.trim()) {
        setError('Status is required');
        return;
      }
      if (!editingProject) {
        const missing = getMissingFields(formData as unknown as Record<string, unknown>);
        if (missing.length > 0) {
          setActiveSection('main');
          setError(
            `Please fill in all mandatory fields: ${missing.map((field) => field.label).join(', ')}`
          );
          return;
        }
      }
      setCustomFieldErrors({});
      setCustomSectionErrors({});
      const customCheck = validateCustomElements(formData.customFields, !editingProject);
      if (customCheck.error) {
        setActiveSection('main');
        setCustomFieldErrors(customCheck.fieldErrors);
        setError(customCheck.error);
        return;
      }
      const sectionsCheck = validateCustomSections(formData.customSections, !editingProject);
      if (sectionsCheck.error) {
        setCustomSectionErrors(sectionsCheck.sectionErrors);
        setError(sectionsCheck.error);
        const firstErrSec = Object.keys(sectionsCheck.sectionErrors)[0];
        if (firstErrSec) setActiveSection(firstErrSec);
        return;
      }

      const method = editingProject ? 'PUT' : 'POST';
      const body: Record<string, unknown> = editingProject
        ? {
            _id: editingProject._id,
            projectname: formData.projectname.trim(),
            wbs: formData.wbs.trim(),
            status: formData.status,
            description: formData.description,
            projectManagerEmpNo: formData.projectManagerEmpNo.trim(),
            department: formData.department.trim(),
            locationCity: formData.locationCity.trim(),
            startDate: formData.startDate ? formData.startDate : null,
            endDate: formData.endDate ? formData.endDate : null,
            customFields: customCheck.sanitized,
            customSections: sectionsCheck.sanitized,
          }
        : {
            projectname: formData.projectname.trim(),
            wbs: formData.wbs.trim(),
            status: formData.status,
            description: formData.description,
            projectManagerEmpNo: formData.projectManagerEmpNo.trim() || undefined,
            department: formData.department.trim() || undefined,
            locationCity: formData.locationCity.trim() || undefined,
            startDate: formData.startDate || undefined,
            endDate: formData.endDate || undefined,
            customFields: customCheck.sanitized,
            customSections: sectionsCheck.sanitized,
          };

      const response = await fetch('/api/projects', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save project');
      }

      setSuccess(editingProject ? 'Project updated successfully' : 'Project created successfully');
      fetchProjects();
      resetForm();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      setError(null);
      const response = await fetch(`/api/projects?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete project');

      setSuccess('Project deleted successfully');
      fetchProjects();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project');
    }
  };

  const handleEdit = (project: Project) => {
    setEditingProject(project);
    setFormData({
      projectname: project.projectname,
      wbs: project.wbs,
      status: project.status,
      description: project.description || '',
      projectManagerEmpNo: project.projectManagerEmpNo ?? '',
      projectManagerName: project.projectManagerName ?? '',
      department: project.department ?? '',
      locationCity: project.locationCity ?? '',
      startDate: toDateInputValue(project.startDate),
      endDate: toDateInputValue(project.endDate),
      customFields: project.customFields ?? {},
      customSections: project.customSections ?? {},
    });
    setActiveSection('main');
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData(emptyForm());
    setEditingProject(null);
    setActiveSection('main');
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    setShowForm(false);
  };

  const filteredProjects = projects.filter((project) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      (project.projectname && project.projectname.toLowerCase().includes(query)) ||
      (project.wbs && project.wbs.toLowerCase().includes(query)) ||
      (project.status && project.status.toLowerCase().includes(query)) ||
      (project.description && project.description.toLowerCase().includes(query)) ||
      (project.projectManagerName && project.projectManagerName.toLowerCase().includes(query)) ||
      (project.projectManagerEmpNo && project.projectManagerEmpNo.toLowerCase().includes(query)) ||
      (project.department && project.department.toLowerCase().includes(query)) ||
      (project.locationCity && project.locationCity.toLowerCase().includes(query))
    );
  });

  const formatDisplayDate = (d: unknown) => {
    const s = toDateInputValue(d);
    if (!s) return '—';
    try {
      return new Date(s + 'T12:00:00').toLocaleDateString();
    } catch {
      return s;
    }
  };

  const openBulkErrorModal = (title: string, content: string) => {
    setBulkErrorModalTitle(title);
    setBulkErrorModalContent(content);
    setBulkErrorModalOpen(true);
  };

  const resetBulkState = () => {
    setBulkFileName('');
    setBulkRows([]);
    setValidatedRows([]);
    setValidationMessage('');
    setValidationSummary(null);
  };

  const normalizeHeader = (header: unknown) => String(header ?? '').trim().toLowerCase();

  const parseBulkFile = async (file: File): Promise<BulkProjectRow[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(worksheet, {
      header: 1,
      defval: '',
      raw: false,
    });

    if (!rows || rows.length < 2) {
      throw new Error('File must include a header row and at least one data row.');
    }

    const headers = rows[0].map(normalizeHeader);
    const requiredHeaders = ['wbs', 'project name', 'status'];
    const missing = requiredHeaders.filter((h) => !headers.includes(h));
    if (missing.length > 0) {
      throw new Error(`Missing required header(s): ${missing.join(', ')}.`);
    }

    const getCell = (row: (string | number | null)[], names: string[]) => {
      const idx = headers.findIndex((h) => names.includes(h));
      if (idx === -1) return '';
      return String(row[idx] ?? '').trim();
    };

    const parsed: BulkProjectRow[] = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const wbs = getCell(row, ['wbs', 'work breakdown structure']);
      const projectname = getCell(row, ['project name', 'projectname']);
      const status = getCell(row, ['status']);
      const description = getCell(row, ['description']);
      const projectManagerEmpNo = getCell(row, [
        'project manager emp no',
        'project manager employee number',
        'manager emp no',
        'pm emp no',
      ]);
      const department = getCell(row, ['department']);
      const locationCity = getCell(row, ['location city', 'city']);
      const startDate = getCell(row, ['start date', 'startdate']);
      const endDate = getCell(row, ['end date', 'enddate']);

      const hasAny = [
        wbs,
        projectname,
        status,
        description,
        projectManagerEmpNo,
        department,
        locationCity,
        startDate,
        endDate,
      ].some((v) => v !== '');
      if (!hasAny) continue;

      parsed.push({
        wbs,
        projectname,
        status,
        description,
        projectManagerEmpNo,
        department,
        locationCity,
        startDate,
        endDate,
        sourceRow: i + 1,
      });
    }

    if (parsed.length === 0) {
      throw new Error('No data rows found in uploaded file.');
    }

    return parsed;
  };

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch('/api/projects/template');
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error || 'Failed to download template.');
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'projects_bulk_insert_template.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      openBulkErrorModal(
        'Template download error',
        err instanceof Error ? err.message : 'Failed to download template.'
      );
    }
  };

  const handleBulkFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const rows = await parseBulkFile(file);
      setBulkRows(rows);
      setBulkFileName(file.name);
      setValidatedRows([]);
      setValidationMessage('');
      setValidationSummary(null);
    } catch (err) {
      resetBulkState();
      openBulkErrorModal(
        'File parsing error',
        err instanceof Error ? err.message : 'Failed to parse uploaded file.'
      );
    }
  };

  const handleValidateBulk = async () => {
    if (!bulkRows.length) {
      openBulkErrorModal('Validation error', 'Upload a file first.');
      return;
    }
    try {
      setBulkLoading(true);
      const response = await fetch('/api/projects/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'validate', rows: bulkRows }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        const details = Array.isArray(result.errors) ? result.errors.join('\n') : result.error;
        throw new Error(details || 'Validation failed.');
      }
      const data = result.data;
      setValidatedRows(data.rowsToInsert || []);
      setValidationSummary({
        totalUploaded: data.totalUploaded || 0,
        validForInsert: data.validForInsert || 0,
        skippedExisting: data.skippedExisting || [],
      });
      setValidationMessage(result.message || 'Validation successful.');
    } catch (err) {
      setValidatedRows([]);
      setValidationSummary(null);
      setValidationMessage('');
      openBulkErrorModal('Validation error', err instanceof Error ? err.message : 'Validation failed.');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleInsertBulk = async () => {
    if (!validatedRows.length) {
      openBulkErrorModal('Insert error', 'No validated rows ready to insert.');
      return;
    }
    try {
      setBulkLoading(true);
      const response = await fetch('/api/projects/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'insert', rows: validatedRows }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.details || result.error || 'Insert failed.');
      }
      setSuccess(result.message || 'Projects inserted successfully.');
      setShowBulkModal(false);
      resetBulkState();
      fetchProjects();
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      openBulkErrorModal('Insert error', err instanceof Error ? err.message : 'Insert failed.');
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <div className={styles.bg}>
      <div className="app-page-container">
        <PageHeader
          eyebrow="Administration"
          title="Projects"
          description="Manage project identities, WBS codes, ownership, timelines, and operating status."
          icon={RectangleStackIcon}
          meta={<span className="app-badge">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</span>}
          actions={!showForm ? (
            <>
              <button
                type="button"
                onClick={() => {
                  resetBulkState();
                  setShowBulkModal(true);
                }}
                className="app-btn-secondary"
              >
                <ArrowUpTrayIcon className="h-4 w-4" />
                Bulk Insert
              </button>
              <button type="button" onClick={() => setShowForm(true)} className="app-btn-primary">
                <PlusIcon className="h-4 w-4" />
                New Project
              </button>
            </>
          ) : undefined}
        />

        {error && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-600/25 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="rounded-md p-1 text-red-700 hover:bg-red-500/10 dark:text-red-300" aria-label="Dismiss error">
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        )}

        {success && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-600/25 bg-emerald-600/10 p-4 text-sm text-emerald-700 dark:text-emerald-300" role="status">
            <span className="flex items-center gap-2">
              <CheckIcon className="h-5 w-5" />
              {success}
            </span>
            <button type="button" onClick={() => setSuccess(null)} className="rounded-md p-1 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300" aria-label="Dismiss success message">
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
        )}

        {showForm && (
          <div className={`${styles.card} p-6 rounded-lg mb-8`}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className={`${styles.text} text-2xl font-bold`}>
                {editingProject ? 'Edit Project' : 'Create New Project'}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <FormMandatoryFieldsButton formKey="project" />
                <FormAdditionalElementsButton formKey="project" />
              </div>
            </div>
            <form onSubmit={handleAddOrUpdate} noValidate={!editingProject} className="space-y-4">
              <FormSectionTabs
                mainLabel="Project Details"
                sections={customSections}
                activeTab={activeSection}
                onTabChange={setActiveSection}
                sectionValues={formData.customSections}
              />
              {activeCustomSection ? (
                <DynamicSectionPanel
                  section={activeCustomSection}
                  elements={getElementsForCustomSection(activeCustomSection.sectionKey)}
                  value={formData.customSections[activeCustomSection.sectionKey]}
                  onChange={(nextVal) => {
                    setCustomSectionErrors({});
                    setError(null);
                    setFormData({
                      ...formData,
                      customSections: {
                        ...formData.customSections,
                        [activeCustomSection.sectionKey]: nextVal,
                      },
                    });
                  }}
                  enforceRequired={!editingProject}
                  fieldErrors={customSectionErrors[activeCustomSection.sectionKey]}
                />
              ) : (
                <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Project Name" htmlFor="project-name" required>
                  <input
                    id="project-name"
                    type="text"
                    required
                    value={formData.projectname}
                    onChange={(e) => setFormData({ ...formData, projectname: e.target.value })}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                    placeholder="Required — enter project name"
                  />
                </FormField>
                <FormField label="WBS (Work Breakdown Structure)" htmlFor="project-wbs" required>
                  <input
                    id="project-wbs"
                    type="text"
                    required
                    value={formData.wbs}
                    onChange={(e) => setFormData({ ...formData, wbs: e.target.value })}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                    placeholder="Required — enter WBS code"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Status" htmlFor="project-status" required>
                  <select
                    id="project-status"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    data-empty={!formData.status ? 'true' : undefined}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                    required
                  >
                    <option value="">Required — select status...</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="completed">Completed</option>
                    <option value="pending">Pending</option>
                  </select>
                </FormField>
              </div>

              <FormField
                label="Project Manager"
                htmlFor="project-manager"
                required={isFieldRequired('projectManagerEmpNo')}
                hint={
                  isFieldRequired('projectManagerEmpNo')
                    ? 'Required. Must be an active employee.'
                    : 'Optional. If set, must be an active employee.'
                }
              >
                <SearchableEmployeeSelect
                  id="project-manager"
                  key={editingProject?._id ?? 'create'}
                  value={formData.projectManagerEmpNo}
                  initialEmpName={formData.projectManagerName}
                  required={isFieldRequired('projectManagerEmpNo')}
                  onChange={(empno, empname) =>
                    setFormData((prev) => ({
                      ...prev,
                      projectManagerEmpNo: empno,
                      projectManagerName: empname,
                    }))
                  }
                  placeholder={ph(
                    'projectManagerEmpNo',
                    'Search by employee number or name...',
                    'Required — search active employee by number or name...'
                  )}
                />
              </FormField>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Department" htmlFor="project-department" required={isFieldRequired('department')}>
                  <select
                    id="project-department"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    required={isFieldRequired('department')}
                    data-required={isFieldRequired('department') ? 'true' : undefined}
                    data-empty={!formData.department ? 'true' : undefined}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                  >
                    <option value="">{selectPrompt('department', 'department')}</option>
                    {departments.map((d) => (
                      <option key={String(d._id)} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Location City" htmlFor="project-city" required={isFieldRequired('locationCity')}>
                  <select
                    id="project-city"
                    value={formData.locationCity}
                    onChange={(e) => setFormData({ ...formData, locationCity: e.target.value })}
                    required={isFieldRequired('locationCity')}
                    data-required={isFieldRequired('locationCity') ? 'true' : undefined}
                    data-empty={!formData.locationCity ? 'true' : undefined}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                  >
                    <option value="">{selectPrompt('locationCity', 'location city')}</option>
                    {departmentCityNames.map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField label="Start Date" htmlFor="project-start-date" required={isFieldRequired('startDate')}>
                  <input
                    id="project-start-date"
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    required={isFieldRequired('startDate')}
                    data-required={isFieldRequired('startDate') ? 'true' : undefined}
                    data-empty={!formData.startDate ? 'true' : undefined}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                  />
                </FormField>
                <FormField label="End Date" htmlFor="project-end-date" required={isFieldRequired('endDate')}>
                  <input
                    id="project-end-date"
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    required={isFieldRequired('endDate')}
                    data-required={isFieldRequired('endDate') ? 'true' : undefined}
                    data-empty={!formData.endDate ? 'true' : undefined}
                    className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                  />
                </FormField>
              </div>

              <FormField label="Description" htmlFor="project-description" required={isFieldRequired('description')}>
                <textarea
                  id="project-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required={isFieldRequired('description')}
                  className={`w-full ${styles.input} px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none`}
                  placeholder={ph('description', 'Enter project description')}
                  rows={3}
                />
              </FormField>

              <DynamicFormElements
                elements={existingElements}
                values={formData.customFields}
                onChange={(next) => {
                  setCustomFieldErrors({});
                  setError(null);
                  setFormData({ ...formData, customFields: next });
                }}
                enforceRequired={!editingProject}
                fieldErrors={customFieldErrors}
              />
                </>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className={`${styles.button} px-6 py-2.5 rounded-lg font-medium transition-all duration-200`}
                >
                  {editingProject ? 'Update Project' : 'Create Project'}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className={`${styles.buttonSecondary} px-6 py-2.5 rounded-lg font-medium transition-all duration-200`}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {!showForm && !loading && projects.length > 0 && (
          <div className={`${styles.card} p-4 rounded-lg mb-6`}>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <MagnifyingGlassIcon className={`h-5 w-5 ${styles.textMuted}`} />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`w-full ${styles.input} pl-10 pr-4 py-2.5 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500`}
                placeholder="Search by name, WBS, manager, department, city, status..."
              />
            </div>
            {searchQuery && (
              <p className={`mt-2 text-sm ${styles.textMuted}`}>
                {filteredProjects.length} {filteredProjects.length === 1 ? 'project' : 'projects'} found
              </p>
            )}
          </div>
        )}

        <div className={`${styles.card} rounded-lg overflow-hidden`}>
          {loading ? (
            <div className={`p-8 text-center ${styles.textMuted}`}>
              <EpcoraSpinner size="lg" label="Loading projects…" />
            </div>
          ) : projects.length === 0 ? (
            <div className={`p-8 text-center ${styles.textMuted}`}>
              <p>No projects found. Create your first project!</p>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className={`p-8 text-center ${styles.textMuted}`}>
              <p>No projects match your search query.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className={`${styles.tableRow} border-b`}>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>Project</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>WBS</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>Manager</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>Dept</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>City</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>Start</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>End</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text}`}>Status</th>
                    <th className={`px-4 py-3 text-left font-semibold ${styles.text} max-w-[140px]`}>Notes</th>
                    <th className={`px-4 py-3 text-right font-semibold ${styles.text}`}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.map((project) => (
                    <tr key={project._id} className={`${styles.tableRow} border-b transition-colors duration-150`}>
                      <td className={`px-4 py-3 ${styles.text} font-medium`}>{project.projectname}</td>
                      <td className={`px-4 py-3 ${styles.textMuted}`}>{project.wbs}</td>
                      <td className={`px-4 py-3 ${styles.textMuted}`}>
                        {project.projectManagerName || project.projectManagerEmpNo ? (
                          <>
                            {project.projectManagerName || '—'}
                            {project.projectManagerEmpNo ? (
                              <span className="block text-xs opacity-80">{project.projectManagerEmpNo}</span>
                            ) : null}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={`px-4 py-3 ${styles.textMuted}`}>{project.department || '—'}</td>
                      <td className={`px-4 py-3 ${styles.textMuted}`}>{project.locationCity || '—'}</td>
                      <td className={`px-4 py-3 ${styles.textMuted}`}>{formatDisplayDate(project.startDate)}</td>
                      <td className={`px-4 py-3 ${styles.textMuted}`}>{formatDisplayDate(project.endDate)}</td>
                      <td className="px-4 py-3">
                        <span
                          className={project.status === 'active'
                            ? 'app-badge border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'
                            : project.status === 'completed'
                              ? 'app-badge border-sky-600/25 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                              : project.status === 'inactive'
                                ? 'app-badge'
                                : 'app-badge border-amber-600/25 bg-amber-500/10 text-amber-700 dark:text-amber-300'}
                        >
                          {project.status}
                        </span>
                      </td>
                      <td className={`px-4 py-3 ${styles.textMuted} max-w-[140px] truncate`} title={project.description}>
                        {project.description || '—'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(project)}
                            className={`${styles.buttonSecondary} p-2 rounded-lg transition-all duration-200 hover:scale-110`}
                            title="Edit"
                          >
                            <PencilIcon className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(project._id, project.projectname)}
                            className="app-btn-danger !min-h-9 !p-2"
                            title="Delete"
                          >
                            <TrashIcon className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showBulkModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className={`${styles.card} w-full max-w-4xl rounded-2xl p-6 shadow-xl max-h-[90vh] overflow-y-auto`}>
              <h3 className={`mb-2 text-2xl font-semibold ${styles.text}`}>Bulk insert projects</h3>
              <p className={`mb-4 text-sm ${styles.textMuted}`}>
                Required columns: <strong className={styles.text}>WBS</strong>,{' '}
                <strong className={styles.text}>Project Name</strong>, and{' '}
                <strong className={styles.text}>Status</strong> (active, inactive, completed, pending). All other
                columns are optional. WBS is the unique key—rows whose WBS already exists are skipped. If you fill
                project manager, department, or location city, they are validated against the database (same rules
                as single project create).
              </p>

              <div className="mb-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleDownloadTemplate}
                  className={`${styles.buttonSecondary} px-4 py-2 rounded-lg text-sm`}
                >
                  Download template
                </button>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleBulkFileSelect}
                  className={`text-sm ${styles.text}`}
                />
              </div>

              {bulkFileName && (
                <p className={`mb-3 text-sm ${styles.textMuted}`}>
                  Selected file: {bulkFileName} ({bulkRows.length} rows)
                </p>
              )}

              {validationSummary && (
                <div className={`mb-4 rounded-xl border p-4 ${styles.input}`}>
                  <p className={styles.text}>{validationMessage}</p>
                  <p className={`mt-2 text-sm ${styles.textMuted}`}>
                    Total uploaded: {validationSummary.totalUploaded} | New rows: {validationSummary.validForInsert}{' '}
                    | WBS skipped (already exist): {validationSummary.skippedExisting.length}
                  </p>
                  {validationSummary.skippedExisting.length > 0 && (
                    <div className={`mt-2 max-h-24 overflow-auto text-xs ${styles.textMuted}`}>
                      {validationSummary.skippedExisting.map((item, idx) => (
                        <div key={`${item.wbs}-${idx}`}>
                          Skipped WBS: {item.wbs}
                          {item.sourceRow ? ` (row ${item.sourceRow})` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {validatedRows.length > 0 && (
                <div className={`mb-4 rounded-xl border p-4 ${styles.input}`}>
                  <p className={`mb-3 text-sm font-medium ${styles.text}`}>
                    Ready to insert ({validatedRows.length})
                  </p>
                  <div className="max-h-56 overflow-auto rounded-lg border border-white/10">
                    <table className="min-w-full text-left text-xs">
                      <thead className="sticky top-0 bg-black/20">
                        <tr>
                          <th className={`px-3 py-2 ${styles.text}`}>WBS</th>
                          <th className={`px-3 py-2 ${styles.text}`}>Name</th>
                          <th className={`px-3 py-2 ${styles.text}`}>Status</th>
                          <th className={`px-3 py-2 ${styles.text}`}>PM Emp</th>
                          <th className={`px-3 py-2 ${styles.text}`}>Dept</th>
                          <th className={`px-3 py-2 ${styles.text}`}>City</th>
                        </tr>
                      </thead>
                      <tbody>
                        {validatedRows.map((row, idx) => (
                          <tr key={`${row.wbs}-${idx}`} className="border-t border-white/10">
                            <td className={`px-3 py-2 ${styles.textMuted}`}>{row.wbs}</td>
                            <td className={`px-3 py-2 ${styles.textMuted}`}>{row.projectname}</td>
                            <td className={`px-3 py-2 ${styles.textMuted}`}>{row.status}</td>
                            <td className={`px-3 py-2 ${styles.textMuted}`}>{row.projectManagerEmpNo || '—'}</td>
                            <td className={`px-3 py-2 ${styles.textMuted}`}>{row.department || '—'}</td>
                            <td className={`px-3 py-2 ${styles.textMuted}`}>{row.locationCity || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowBulkModal(false);
                    resetBulkState();
                  }}
                  className={`${styles.buttonSecondary} px-4 py-2 rounded-lg`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleValidateBulk}
                  disabled={bulkLoading || bulkRows.length === 0}
                  className={`${styles.buttonSecondary} px-4 py-2 rounded-lg disabled:opacity-50`}
                >
                  {bulkLoading ? 'Processing…' : 'Validate'}
                </button>
                <button
                  type="button"
                  onClick={handleInsertBulk}
                  disabled={bulkLoading || validatedRows.length === 0}
                  className={`${styles.button} px-4 py-2 rounded-lg disabled:opacity-50`}
                >
                  {bulkLoading ? 'Processing…' : 'Insert'}
                </button>
              </div>
            </div>
          </div>
        )}

        {bulkErrorModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className={`${styles.card} w-full max-w-2xl rounded-2xl p-6 shadow-xl`}>
              <h3 className={`mb-3 text-xl font-semibold ${styles.text}`}>{bulkErrorModalTitle}</h3>
              <div
                className={`max-h-80 overflow-auto whitespace-pre-wrap rounded-xl border p-4 text-sm ${styles.input}`}
              >
                {bulkErrorModalContent}
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setBulkErrorModalOpen(false)}
                  className={`${styles.buttonSecondary} px-4 py-2 rounded-lg`}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
