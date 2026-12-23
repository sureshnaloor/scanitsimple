'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Pencil, UserX, Users, Plus, Upload } from 'lucide-react';
import { Employee } from '@/types/ppe';
import { EmployeeFormValues } from '@/types/employee';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ResponsiveTable from '@/components/ui/responsive-table';
import PPEIssuesByEmployee from '@/components/PPEIssuesByEmployee';
import { EmployeeMasterForm } from '@/components/EmployeeMasterForm';
import { EmployeeIssuedItemsPanel } from '@/components/EmployeeIssuedItemsPanel';
import { OrgHierarchyPanel } from '@/components/OrgHierarchyPanel';
import type { OrgMasterNode } from '@/types/org-master';
import { useAppTheme } from '@/app/contexts/ThemeContext';
import { useAccess } from '@/lib/use-access';
import PageHeader from '@/app/components/PageHeader';
import EpcoraSpinner from '@/app/components/EpcoraSpinner';
import {
  employeeToFormValues,
  emptyEmployeeFormValues,
  maskIdentityNumber,
  primaryIdentityNumber,
} from '@/lib/employee-schema';
import * as XLSX from 'xlsx';

interface BulkEmployeeRow {
  empno: string;
  empname: string;
  arabicName?: string;
  identityType?: string;
  identityNumber?: string;
  identityCountry?: string;
  identityIssueDate?: string;
  identityExpiryDate?: string;
  passportNumber?: string;
  passportCountry?: string;
  passportExpiryDate?: string;
  dob?: string;
  gender?: string;
  nationality?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  department?: string;
  designation?: string;
  grade?: string;
  trade?: string;
  position?: string;
  managerEmpno?: string;
  locationType?: string;
  location?: string;
  employmentType?: string;
  joinDate?: string;
  email?: string;
  phone?: string;
  personalEmail?: string;
  emergencyContactName?: string;
  emergencyContactRelation?: string;
  emergencyContactPhone?: string;
  gosiNumber?: string;
  iqamaProfession?: string;
  active?: 'Y' | 'N';
  sourceRow?: number;
}

interface MasterLookupItem extends OrgMasterNode {}

const NAME_SEARCH_MIN_LENGTH = 3;
const NAME_SEARCH_DEBOUNCE_MS = 700;
const EMPNO_SEARCH_DEBOUNCE_MS = 400;
const EMPLOYEE_PAGE_SIZE = 100;

function EmployeeManagementContent() {
  const urlSearchParams = useSearchParams();
  const workforceQuery = urlSearchParams?.get('workforce') || '';
  const { theme } = useAppTheme();
  const { isAdmin } = useAccess();
  const hasLoadedEmployeesRef = useRef(false);
  const employeesRequestIdRef = useRef(0);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searching, setSearching] = useState(false);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: EMPLOYEE_PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearchTerm, setAppliedSearchTerm] = useState('');
  const [empNumberSearch, setEmpNumberSearch] = useState('');
  const [appliedEmpNumberSearch, setAppliedEmpNumberSearch] = useState('');
  const [workforceFilter, setWorkforceFilter] = useState(
    workforceQuery === 'own' || workforceQuery === 'rental' ? workforceQuery : ''
  );

  useEffect(() => {
    const nextWorkforce = workforceQuery === 'own' || workforceQuery === 'rental' ? workforceQuery : '';
    hasLoadedEmployeesRef.current = false;
    setEmployees([]);
    setPagination({ page: 1, limit: EMPLOYEE_PAGE_SIZE, total: 0, totalPages: 0 });
    setSearchTerm('');
    setEmpNumberSearch('');
    setAppliedSearchTerm('');
    setAppliedEmpNumberSearch('');
    setLoading(true);
    setWorkforceFilter(nextWorkforce);
  }, [workforceQuery]);
  const [activeTab, setActiveTab] = useState('list');
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState<EmployeeFormValues>(emptyEmployeeFormValues());
  const [showBulkInsertModal, setShowBulkInsertModal] = useState(false);
  const [bulkInsertLoading, setBulkInsertLoading] = useState(false);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkRows, setBulkRows] = useState<BulkEmployeeRow[]>([]);
  const [validatedRows, setValidatedRows] = useState<BulkEmployeeRow[]>([]);
  const [validationMessage, setValidationMessage] = useState('');
  const [validationSummary, setValidationSummary] = useState<{
    totalUploaded: number;
    validForInsert: number;
    skippedExisting: Array<{ empno: string; sourceRow?: number }>;
  } | null>(null);
  const [errorModalOpen, setErrorModalOpen] = useState(false);
  const [errorModalTitle, setErrorModalTitle] = useState('Bulk Insert Error');
  const [errorModalContent, setErrorModalContent] = useState('');
  const [departments, setDepartments] = useState<MasterLookupItem[]>([]);
  const [designations, setDesignations] = useState<MasterLookupItem[]>([]);
  const [departmentFormName, setDepartmentFormName] = useState('');
  const [designationFormName, setDesignationFormName] = useState('');
  const [departmentParentId, setDepartmentParentId] = useState('');
  const [designationParentId, setDesignationParentId] = useState('');
  const [editingDepartmentId, setEditingDepartmentId] = useState<string | null>(null);
  const [editingDesignationId, setEditingDesignationId] = useState<string | null>(null);

  const applyNameSearch = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      setAppliedSearchTerm('');
      setAppliedEmpNumberSearch('');
      return;
    }
    if (trimmed.length < NAME_SEARCH_MIN_LENGTH) {
      return;
    }
    setAppliedEmpNumberSearch('');
    setAppliedSearchTerm(trimmed);
  };

  useEffect(() => {
    const trimmedEmpno = empNumberSearch.trim();
    const trimmedName = searchTerm.trim();

    if (trimmedEmpno) {
      const timer = window.setTimeout(() => {
        setAppliedSearchTerm('');
        setAppliedEmpNumberSearch(trimmedEmpno);
      }, EMPNO_SEARCH_DEBOUNCE_MS);
      return () => window.clearTimeout(timer);
    }

    if (!trimmedName) {
      setAppliedSearchTerm('');
      setAppliedEmpNumberSearch('');
      return;
    }

    if (trimmedName.length < NAME_SEARCH_MIN_LENGTH) {
      const timer = window.setTimeout(() => {
        setAppliedSearchTerm('');
        setAppliedEmpNumberSearch('');
      }, NAME_SEARCH_DEBOUNCE_MS);
      return () => window.clearTimeout(timer);
    }

    const timer = window.setTimeout(() => {
      setAppliedEmpNumberSearch('');
      setAppliedSearchTerm(trimmedName);
    }, NAME_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchTerm, empNumberSearch]);

  const fetchEmployees = async (signal?: AbortSignal, page = 1, append = false) => {
    const requestId = ++employeesRequestIdRef.current;
    try {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoadingMore(false);
        if (!hasLoadedEmployeesRef.current) {
          setLoading(true);
        } else {
          setSearching(true);
        }
      }

      const params = new URLSearchParams();
      params.append('limit', String(EMPLOYEE_PAGE_SIZE));
      params.append('page', String(page));
      if (workforceFilter) {
        params.append('workforce', workforceFilter);
      }

      if (appliedEmpNumberSearch) {
        params.append('search', appliedEmpNumberSearch);
        params.append('empno_only', 'true');
      } else if (appliedSearchTerm) {
        params.append('search', appliedSearchTerm);
        params.append('name_only', 'true');
      }

      const response = await fetch(`/api/employees?${params.toString()}`, { signal });
      const result = await response.json();

      if (requestId !== employeesRequestIdRef.current || signal?.aborted) return;

      if (result.success) {
        const nextRecords = result.data.records as Employee[];
        setEmployees((previous) => append ? [...previous, ...nextRecords] : nextRecords);
        setPagination(result.data.pagination ?? {
          page,
          limit: EMPLOYEE_PAGE_SIZE,
          total: nextRecords.length,
          totalPages: 1,
        });
        hasLoadedEmployeesRef.current = true;
      } else {
        console.error('Failed to fetch employees:', result.error);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }
      console.error('Error fetching employees:', error);
    } finally {
      if (requestId === employeesRequestIdRef.current && !signal?.aborted) {
        if (append) {
          setLoadingMore(false);
        } else {
          setLoading(false);
          setSearching(false);
        }
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchEmployees(controller.signal);
    return () => controller.abort();
    // fetchEmployees closes over the applied search values listed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedSearchTerm, appliedEmpNumberSearch, workforceFilter]);

  const fetchMasterData = async () => {
    try {
      const [departmentResponse, designationResponse] = await Promise.all([
        fetch('/api/departments'),
        fetch('/api/designations')
      ]);
      const [departmentResult, designationResult] = await Promise.all([
        departmentResponse.json(),
        designationResponse.json()
      ]);

      if (departmentResult.success) {
        setDepartments(
          (departmentResult.data || []).map((department: MasterLookupItem) => ({
            ...department,
            _id: String(department._id),
            parentId: department.parentId ? String(department.parentId) : null,
            parentName: department.parentName ?? null,
            ancestors: department.ancestors ?? [],
            level: department.level ?? 0,
          }))
        );
      }
      if (designationResult.success) {
        setDesignations(
          (designationResult.data || []).map((designation: MasterLookupItem) => ({
            ...designation,
            _id: String(designation._id),
            parentId: designation.parentId ? String(designation.parentId) : null,
            parentName: designation.parentName ?? null,
            ancestors: designation.ancestors ?? [],
            level: designation.level ?? 0,
          }))
        );
      }
    } catch (error) {
      console.error('Error fetching department/designation master data:', error);
    }
  };

  useEffect(() => {
    fetchMasterData();
  }, []);

  const backgroundStyles = {
    container: 'app-page',
    headerBg: 'app-surface',
    headerTitle: 'app-page-title',
    headerSubtitle: 'app-page-subtitle',
    tabsBg: 'app-surface flex h-auto flex-wrap gap-1 p-1.5',
    tabsTrigger: 'min-h-10 rounded-lg px-3.5 py-2 text-xs font-medium text-text-secondary data-[state=active]:bg-primary-slate data-[state=active]:text-text-primary data-[state=active]:shadow-sm',
    cardBg: 'app-surface',
    cardTitle: 'text-text-primary',
    inputBg: 'app-control',
    inputDisabled: 'disabled:cursor-not-allowed disabled:opacity-60',
    buttonPrimary: 'app-btn-primary',
    buttonSecondary: 'app-btn-secondary',
    buttonDestructive: 'app-btn-danger !min-h-9 !p-2',
    selectBg: 'app-control',
    selectOption: 'bg-primary-navy text-text-primary',
    spinnerColor: 'border-accent-teal',
    loadingText: 'text-text-secondary',
    labelText: 'text-text-primary',
    searchInfo: 'text-text-secondary'
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const url = editingEmployee ? `/api/employees/${editingEmployee.empno}` : '/api/employees';
      const method = editingEmployee ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });
      
      const result = await response.json();
      
      if (result.success) {
        setActiveTab('list');
        setEditingEmployee(null);
        setFormData(emptyEmployeeFormValues());
        fetchEmployees();
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error('Error saving employee:', error);
      alert('Failed to save employee');
    }
  };

  // Handle edit
  const handleEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    setFormData(employeeToFormValues(employee));
    setActiveTab('form');
  };

  // Handle employee selection for PPE records
  const handleEmployeeSelect = (employee: Employee) => {
    setSelectedEmployee(employee);
    setActiveTab('ppe-records');
  };

  // Handle deactivate
  const handleDeactivate = async (empno: string) => {
    if (!confirm('Are you sure you want to deactivate this employee?')) {
      return;
    }
    
    try {
      const response = await fetch(`/api/employees/${empno}`, {
        method: 'DELETE',
      });
      
      const result = await response.json();
      
      if (result.success) {
        fetchEmployees();
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error('Error deactivating employee:', error);
      alert('Failed to deactivate employee');
    }
  };

  const openBulkErrorModal = (title: string, content: string) => {
    setErrorModalTitle(title);
    setErrorModalContent(content);
    setErrorModalOpen(true);
  };

  const resetBulkInsertState = () => {
    setBulkFileName('');
    setBulkRows([]);
    setValidatedRows([]);
    setValidationMessage('');
    setValidationSummary(null);
  };

  const handleDepartmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = departmentFormName.trim();
    if (!name) {
      alert('Department name is required');
      return;
    }

    try {
      const method = editingDepartmentId ? 'PUT' : 'POST';
      const response = await fetch('/api/departments', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingDepartmentId
            ? { _id: editingDepartmentId, name, parentId: departmentParentId || null }
            : { name, parentId: departmentParentId || null }
        )
      });
      const result = await response.json();
      if (!result.success) {
        alert(`Error: ${result.error}`);
        return;
      }

      setDepartmentFormName('');
      setDepartmentParentId('');
      setEditingDepartmentId(null);
      fetchMasterData();
    } catch (error) {
      console.error('Error saving department:', error);
      alert('Failed to save department');
    }
  };

  const handleDesignationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = designationFormName.trim();
    if (!name) {
      alert('Designation name is required');
      return;
    }

    try {
      const method = editingDesignationId ? 'PUT' : 'POST';
      const response = await fetch('/api/designations', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          editingDesignationId
            ? { _id: editingDesignationId, name, parentId: designationParentId || null }
            : { name, parentId: designationParentId || null }
        )
      });
      const result = await response.json();
      if (!result.success) {
        alert(`Error: ${result.error}`);
        return;
      }

      setDesignationFormName('');
      setDesignationParentId('');
      setEditingDesignationId(null);
      fetchMasterData();
    } catch (error) {
      console.error('Error saving designation:', error);
      alert('Failed to save designation');
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (!confirm('Are you sure you want to delete this department?')) return;
    try {
      const response = await fetch(`/api/departments?id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!result.success) {
        alert(`Error: ${result.error}`);
        return;
      }
      if (editingDepartmentId === id) {
        setEditingDepartmentId(null);
        setDepartmentFormName('');
        setDepartmentParentId('');
      }
      fetchMasterData();
    } catch (error) {
      console.error('Error deleting department:', error);
      alert('Failed to delete department');
    }
  };

  const handleDeleteDesignation = async (id: string) => {
    if (!confirm('Are you sure you want to delete this designation?')) return;
    try {
      const response = await fetch(`/api/designations?id=${id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!result.success) {
        alert(`Error: ${result.error}`);
        return;
      }
      if (editingDesignationId === id) {
        setEditingDesignationId(null);
        setDesignationFormName('');
        setDesignationParentId('');
      }
      fetchMasterData();
    } catch (error) {
      console.error('Error deleting designation:', error);
      alert('Failed to delete designation');
    }
  };

  const normalizeHeader = (header: unknown) => String(header ?? '').trim().toLowerCase();

  const parseBulkFile = async (file: File): Promise<BulkEmployeeRow[]> => {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(worksheet, {
      header: 1,
      defval: '',
      raw: false
    });

    if (!rows || rows.length < 2) {
      throw new Error('File must include a header row and at least one data row.');
    }

    const headers = rows[0].map(normalizeHeader);
    const requiredHeaders = ['employee number', 'employee name'];
    const missingHeaders = requiredHeaders.filter((required) => !headers.includes(required));
    if (missingHeaders.length > 0) {
      throw new Error(`Missing required header(s): ${missingHeaders.join(', ')}.`);
    }

    const getCell = (row: (string | number | null)[], names: string[]) => {
      const index = headers.findIndex((header) => names.includes(header));
      if (index === -1) {
        return '';
      }
      return String(row[index] ?? '').trim();
    };

    const parsedRows: BulkEmployeeRow[] = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const empno = getCell(row, ['employee number', 'employee no', 'empno']);
      const empname = getCell(row, ['employee name', 'empname']);
      const arabicName = getCell(row, ['arabic name']);
      const identityType = getCell(row, ['identity type']);
      const identityNumber = getCell(row, ['identity number', 'national id', 'iqama', 'aadhaar']);
      const identityCountry = getCell(row, ['identity country']);
      const identityIssueDate = getCell(row, ['identity issue date']);
      const identityExpiryDate = getCell(row, ['identity expiry date']);
      const passportNumber = getCell(row, ['passport number']);
      const passportCountry = getCell(row, ['passport country']);
      const passportExpiryDate = getCell(row, ['passport expiry date']);
      const dob = getCell(row, ['date of birth', 'dob']);
      const gender = getCell(row, ['gender']);
      const nationality = getCell(row, ['nationality']);
      const maritalStatus = getCell(row, ['marital status']);
      const bloodGroup = getCell(row, ['blood group']);
      const department = getCell(row, ['department']);
      const designation = getCell(row, ['designation']);
      const grade = getCell(row, ['grade']);
      const trade = getCell(row, ['trade']);
      const position = getCell(row, ['position']);
      const managerEmpno = getCell(row, ['manager employee number', 'manager empno']);
      const locationType = getCell(row, ['location type']);
      const location = getCell(row, ['location']);
      const employmentType = getCell(row, ['employment type']);
      const joinDate = getCell(row, ['join date']);
      const email = getCell(row, ['email']);
      const phone = getCell(row, ['phone', 'mobile']);
      const personalEmail = getCell(row, ['personal email']);
      const emergencyContactName = getCell(row, ['emergency contact name']);
      const emergencyContactRelation = getCell(row, ['emergency contact relation']);
      const emergencyContactPhone = getCell(row, ['emergency contact phone']);
      const gosiNumber = getCell(row, ['gosi number']);
      const iqamaProfession = getCell(row, ['iqama profession']);
      const activeInput = getCell(row, ['active', 'status']).toUpperCase();
      const active: 'Y' | 'N' = activeInput === 'N' ? 'N' : 'Y';

      const hasAnyData = [empno, empname, department, designation, email, phone, identityNumber, activeInput].some(
        (value) => value !== ''
      );
      if (!hasAnyData) {
        continue;
      }

      parsedRows.push({
        empno,
        empname,
        arabicName,
        identityType,
        identityNumber,
        identityCountry,
        identityIssueDate,
        identityExpiryDate,
        passportNumber,
        passportCountry,
        passportExpiryDate,
        dob,
        gender,
        nationality,
        maritalStatus,
        bloodGroup,
        department,
        designation,
        grade,
        trade,
        position,
        managerEmpno,
        locationType,
        location,
        employmentType,
        joinDate,
        email,
        phone,
        personalEmail,
        emergencyContactName,
        emergencyContactRelation,
        emergencyContactPhone,
        gosiNumber,
        iqamaProfession,
        active,
        sourceRow: i + 1
      });
    }

    if (parsedRows.length === 0) {
      throw new Error('No data rows found in uploaded file.');
    }

    return parsedRows;
  };

  const handleDownloadEmployeeTemplate = async () => {
    try {
      const response = await fetch('/api/employees/template');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to download template.');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'employee_bulk_insert_template.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      openBulkErrorModal('Template Download Error', error.message || 'Failed to download template.');
    }
  };

  const handleBulkFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      const rows = await parseBulkFile(file);
      setBulkRows(rows);
      setBulkFileName(file.name);
      setValidatedRows([]);
      setValidationMessage('');
      setValidationSummary(null);
    } catch (error: any) {
      setBulkRows([]);
      setValidatedRows([]);
      setValidationMessage('');
      setValidationSummary(null);
      openBulkErrorModal('File Parsing Error', error.message || 'Failed to read uploaded file.');
    }
  };

  const handleValidateBulkInsert = async () => {
    if (!bulkRows.length) {
      openBulkErrorModal('Validation Error', 'Please upload a file with employee data first.');
      return;
    }

    try {
      setBulkInsertLoading(true);
      const response = await fetch('/api/employees/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'validate',
          rows: bulkRows
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        const details = Array.isArray(result.errors) ? result.errors.join('\n') : result.error;
        throw new Error(details || 'Bulk validation failed.');
      }

      const data = result.data;
      setValidatedRows(data.rowsToInsert || []);
      setValidationSummary({
        totalUploaded: data.totalUploaded || 0,
        validForInsert: data.validForInsert || 0,
        skippedExisting: data.skippedExisting || []
      });
      setValidationMessage(result.message || 'Validation successful.');
    } catch (error: any) {
      setValidatedRows([]);
      setValidationSummary(null);
      setValidationMessage('');
      openBulkErrorModal('Validation Error', error.message || 'Bulk validation failed.');
    } finally {
      setBulkInsertLoading(false);
    }
  };

  const handleBulkInsert = async () => {
    if (!validatedRows.length) {
      openBulkErrorModal('Insert Error', 'No validated rows available to insert.');
      return;
    }

    try {
      setBulkInsertLoading(true);
      const response = await fetch('/api/employees/bulk-import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'insert',
          rows: validatedRows
        })
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        const details = result.details || result.error || 'Bulk insert failed.';
        throw new Error(details);
      }

      alert(result.message || 'Employees inserted successfully.');
      setShowBulkInsertModal(false);
      resetBulkInsertState();
      fetchEmployees();
    } catch (error: any) {
      openBulkErrorModal('Insert Error', error.message || 'Bulk insert failed.');
    } finally {
      setBulkInsertLoading(false);
    }
  };

  // Table columns
  const columns = [
    { key: 'empno', label: 'Employee Number', className: 'w-[108px]' },
    { key: 'workforceType', label: 'Type', className: 'w-[68px]' },
    { key: 'empname', label: 'Employee Name', className: 'w-[168px]' },
    { key: 'identityNumber', label: 'National ID', className: 'w-[112px]' },
    { key: 'nationality', label: 'Nationality', className: 'w-[104px]' },
    { key: 'department', label: 'Department', className: 'w-[128px]' },
    { key: 'designation', label: 'Designation', className: 'w-[132px]' },
    { key: 'email', label: 'Email', className: 'w-[190px]' },
    { key: 'phone', label: 'Phone', className: 'w-[124px]' },
    { key: 'active', label: 'Status', className: 'w-[76px]' },
    { key: 'actions', label: 'Actions', className: 'w-[330px]' }
  ];

  const tableData = employees.map(emp => ({
    ...emp,
    identityNumber: maskIdentityNumber(primaryIdentityNumber(emp)),
    workforceType: <span className="app-badge">{emp.workforceType === 'rental' || /^R/i.test(emp.empno) ? 'Rental' : 'Own'}</span>,
    nationality: emp.nationality || '—',
    department: emp.department || '—',
    designation: emp.designation || '—',
    email: <span className="block truncate" title={emp.email || undefined}>{emp.email || '—'}</span>,
    phone: <span className="whitespace-nowrap">{emp.phone || '—'}</span>,
    active: <span className={`app-badge ${emp.active === 'N' ? 'border-red-600/25 bg-red-500/10 text-red-700 dark:text-red-300' : 'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300'}`}>{emp.active === 'N' ? 'Inactive' : 'Active'}</span>,
    actions: (
      <div className="flex min-w-[314px] flex-nowrap items-center gap-2">
        {isAdmin && (
          <button
            onClick={() => handleEdit(emp)}
            className="app-btn-secondary !min-h-9 !p-2"
            title="Edit employee"
            aria-label="Edit employee"
          >
            <Pencil className="h-4 w-4" />
          </button>
        )}
        <Button
          size="sm"
          variant="outline"
          onClick={() => handleEmployeeSelect(emp)}
          className={`${backgroundStyles.buttonSecondary} !min-h-9 whitespace-nowrap !px-2.5 !py-1.5 text-xs`}
        >
          View PPE Records
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setSelectedEmployee(emp);
            setActiveTab('issued-items');
          }}
          className={`${backgroundStyles.buttonSecondary} !min-h-9 whitespace-nowrap !px-2.5 !py-1.5 text-xs`}
        >
          Issued Items
        </Button>
        {isAdmin && emp.active !== 'N' && (
          <button
            onClick={() => handleDeactivate(emp.empno)}
            className="app-btn-danger !min-h-9 !p-2"
            title="Deactivate employee"
            aria-label="Deactivate employee"
          >
            <UserX className="h-4 w-4" />
          </button>
        )}
      </div>
    )
  }));

  return (
    <div className="app-page">
      <div className="app-page-container">
        <PageHeader
          eyebrow="People workspace"
          title={workforceFilter === 'rental' ? 'Rental Employees' : workforceFilter === 'own' ? 'Own Employees' : 'Employee Management'}
          description="Manage employee records, organizational structure, PPE history, and issued items without losing context."
          icon={Users}
          meta={(
            <>
              <span className="app-badge">{employees.length} records in view</span>
              {workforceFilter && <span className="app-badge">{workforceFilter === 'own' ? 'Own workforce' : 'Rental workforce'}</span>}
            </>
          )}
          actions={isAdmin ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  resetBulkInsertState();
                  setShowBulkInsertModal(true);
                }}
                className="app-btn-secondary"
              >
                <Upload className="h-4 w-4" />
                Bulk Insert
              </Button>
              <Button type="button" onClick={() => setActiveTab('form')} className="app-btn-primary">
                <Plus className="h-4 w-4" />
                Add Employee
              </Button>
            </>
          ) : undefined}
        />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className={`${backgroundStyles.tabsBg} rounded-xl p-1`}>
            <TabsTrigger 
              value="list"
              className={backgroundStyles.tabsTrigger}
            >
              Employee List
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger 
                value="form"
                className={backgroundStyles.tabsTrigger}
              >
                {editingEmployee ? 'Edit Employee' : 'Add New Employee'}
              </TabsTrigger>
            )}
            <TabsTrigger value="departments" className={backgroundStyles.tabsTrigger}>
              Departments
            </TabsTrigger>
            <TabsTrigger value="designations" className={backgroundStyles.tabsTrigger}>
              Designation
            </TabsTrigger>
            {selectedEmployee && (
              <TabsTrigger 
                value="ppe-records"
                className={backgroundStyles.tabsTrigger}
              >
                PPE Records
              </TabsTrigger>
            )}
            {selectedEmployee && (
              <TabsTrigger
                value="issued-items"
                className={backgroundStyles.tabsTrigger}
              >
                Issued Items
              </TabsTrigger>
            )}
          </TabsList>

        <TabsContent value="list">
          <div className={`${backgroundStyles.cardBg} p-5 md:p-6`}>
            <div className="mb-6">
              <h2 className={`mb-4 text-lg font-semibold ${backgroundStyles.cardTitle}`}>Employee Records</h2>
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      placeholder="Search by employee number..."
                      value={empNumberSearch}
                      onChange={(e) => {
                        setEmpNumberSearch(e.target.value);
                        if (e.target.value.trim()) {
                          setSearchTerm('');
                          setAppliedSearchTerm('');
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = empNumberSearch.trim();
                          if (trimmed) {
                            setAppliedSearchTerm('');
                            setAppliedEmpNumberSearch(trimmed);
                          }
                        }
                      }}
                      className={`w-full sm:max-w-xs ${backgroundStyles.inputBg} text-sm`}
                    />
                    {empNumberSearch && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setEmpNumberSearch('');
                          setAppliedEmpNumberSearch('');
                        }}
                        className={backgroundStyles.buttonSecondary}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <Input
                      placeholder="Search by employee name..."
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        if (e.target.value.trim()) {
                          setEmpNumberSearch('');
                          setAppliedEmpNumberSearch('');
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          applyNameSearch(searchTerm);
                        }
                      }}
                      className={`w-full sm:max-w-xs ${backgroundStyles.inputBg} text-sm`}
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => applyNameSearch(searchTerm)}
                      disabled={searchTerm.trim().length < NAME_SEARCH_MIN_LENGTH}
                      className={backgroundStyles.buttonSecondary}
                    >
                      Search
                    </Button>
                    <select
                      value={workforceFilter}
                      onChange={(e) => setWorkforceFilter(e.target.value)}
                      className={`w-full px-3.5 py-2.5 text-sm sm:w-auto ${backgroundStyles.inputBg}`}
                    >
                      <option value="">All employees</option>
                      <option value="own">Own employees</option>
                      <option value="rental">Rental employees</option>
                    </select>
                    {searchTerm && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => {
                          setSearchTerm('');
                          setAppliedSearchTerm('');
                        }}
                        className={backgroundStyles.buttonSecondary}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                  {(empNumberSearch || searchTerm || appliedEmpNumberSearch || appliedSearchTerm) && (
                    <Button 
                      variant="outline"
                      onClick={() => {
                        setEmpNumberSearch('');
                        setSearchTerm('');
                        setAppliedEmpNumberSearch('');
                        setAppliedSearchTerm('');
                      }}
                      className={backgroundStyles.buttonSecondary}
                    >
                      Show All
                    </Button>
                  )}
                </div>
                {(empNumberSearch || searchTerm || appliedEmpNumberSearch || appliedSearchTerm || searching) && (
                  <div className={`text-sm ${backgroundStyles.searchInfo}`}>
                    {empNumberSearch.trim() && empNumberSearch.trim() !== appliedEmpNumberSearch
                      ? `Waiting for the full employee number. Search runs after you pause typing.`
                      : appliedEmpNumberSearch
                        ? `Showing employee number "${appliedEmpNumberSearch}"`
                        : searchTerm.trim().length > 0 && searchTerm.trim().length < NAME_SEARCH_MIN_LENGTH
                          ? `Type at least ${NAME_SEARCH_MIN_LENGTH} characters of the employee name. Search runs after you finish typing.`
                          : searchTerm.trim() && searchTerm.trim() !== appliedSearchTerm
                            ? `Waiting for the full name. Search runs after you pause typing.`
                            : appliedSearchTerm
                              ? `Showing focused name matches for "${appliedSearchTerm}" (${pagination.total})`
                              : searching
                                ? 'Updating employee list...'
                                : null}
                  </div>
                )}
              </div>
            </div>
            <div>
              {loading ? (
                <div className={`text-center py-8 ${backgroundStyles.loadingText}`}>
                  <div className={`animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 ${backgroundStyles.spinnerColor} mx-auto`}></div>
                </div>
              ) : (
                <div className={searching ? 'opacity-70 transition-opacity' : 'transition-opacity'}>
                  <ResponsiveTable
                    columns={columns}
                    data={tableData}
                    variant={theme === 'light' ? 'light' : 'glassmorphic'}
                    className="employee-records-table"
                  />
                </div>
              )}
              {!loading && employees.length > 0 && (
                <div className="mt-5 flex flex-col gap-3 border-t border-primary-light pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className={`text-sm ${backgroundStyles.searchInfo}`}>
                    Showing {employees.length} of {pagination.total || employees.length} employees
                  </p>
                  {pagination.page < pagination.totalPages && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void fetchEmployees(undefined, pagination.page + 1, true)}
                      disabled={loadingMore || searching}
                      className={`min-w-28 ${backgroundStyles.buttonSecondary}`}
                    >
                      {loadingMore ? <EpcoraSpinner size="sm" label="Loading more employees…" /> : 'More'}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="form">
          <div className={`${backgroundStyles.cardBg} p-5 md:p-6`}>
            <h2 className={`text-2xl font-semibold ${backgroundStyles.cardTitle} mb-6`}>
              {editingEmployee ? 'Edit Employee' : 'Add New Employee'}
            </h2>
            <EmployeeMasterForm
              formData={formData}
              departments={departments}
              designations={designations}
              editing={!!editingEmployee}
              styles={backgroundStyles}
              onChange={setFormData}
              onSubmit={handleSubmit}
              onCancel={() => {
                setActiveTab('list');
                setEditingEmployee(null);
                setFormData(emptyEmployeeFormValues());
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="departments">
          <div className={`${backgroundStyles.cardBg} p-5 md:p-6`}>
            <OrgHierarchyPanel
              title="Departments"
              itemLabel="Department"
              items={departments}
              name={departmentFormName}
              parentId={departmentParentId}
              editingId={editingDepartmentId}
              isAdmin={isAdmin}
              styles={backgroundStyles}
              onNameChange={setDepartmentFormName}
              onParentChange={setDepartmentParentId}
              onSubmit={handleDepartmentSubmit}
              onEdit={(department) => {
                setEditingDepartmentId(department._id);
                setDepartmentFormName(department.name);
                setDepartmentParentId(department.parentId || '');
              }}
              onDelete={handleDeleteDepartment}
              onCancel={() => {
                setEditingDepartmentId(null);
                setDepartmentFormName('');
                setDepartmentParentId('');
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="designations">
          <div className={`${backgroundStyles.cardBg} p-5 md:p-6`}>
            <OrgHierarchyPanel
              title="Designations"
              itemLabel="Designation"
              items={designations}
              name={designationFormName}
              parentId={designationParentId}
              editingId={editingDesignationId}
              isAdmin={isAdmin}
              styles={backgroundStyles}
              onNameChange={setDesignationFormName}
              onParentChange={setDesignationParentId}
              onSubmit={handleDesignationSubmit}
              onEdit={(designation) => {
                setEditingDesignationId(designation._id);
                setDesignationFormName(designation.name);
                setDesignationParentId(designation.parentId || '');
              }}
              onDelete={handleDeleteDesignation}
              onCancel={() => {
                setEditingDesignationId(null);
                setDesignationFormName('');
                setDesignationParentId('');
              }}
            />
          </div>
        </TabsContent>

        <TabsContent value="ppe-records">
          <div className={`${backgroundStyles.cardBg} p-5 md:p-6`}>
            <div className="mb-6">
              <h2 className={`text-2xl font-semibold ${backgroundStyles.cardTitle} mb-2`}>
                PPE Records - {selectedEmployee?.empname} ({selectedEmployee?.empno})
              </h2>
              <p className={backgroundStyles.headerSubtitle}>
                View complete PPE issue history for the selected employee
              </p>
            </div>
            <div>
              {selectedEmployee && (
                <PPEIssuesByEmployee 
                  showSearch={false}
                  preSelectedEmployee={selectedEmployee}
                  onEmployeeSelect={setSelectedEmployee}
                />
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="issued-items">
          <div className={`${backgroundStyles.cardBg} p-5 md:p-6`}>
            {selectedEmployee && (
              <EmployeeIssuedItemsPanel
                empno={selectedEmployee.empno}
                empname={selectedEmployee.empname}
                isAdmin={isAdmin}
                styles={backgroundStyles}
              />
            )}
          </div>
        </TabsContent>
      </Tabs>

      {showBulkInsertModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[3px]">
          <div className={`${backgroundStyles.cardBg} max-h-[90dvh] w-full max-w-3xl overflow-y-auto p-5 md:p-6`} role="dialog" aria-modal="true" aria-labelledby="bulk-employees-title">
            <h3 id="bulk-employees-title" className={`mb-4 text-xl font-semibold ${backgroundStyles.cardTitle}`}>Bulk Insert Employees</h3>
            <div className="space-y-4">
              <p className={`text-sm ${backgroundStyles.searchInfo}`}>
                Download the template, fill all rows, upload the file, then validate before insertion.
              </p>

              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  onClick={handleDownloadEmployeeTemplate}
                  className={backgroundStyles.buttonSecondary}
                >
                  Download Template
                </Button>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleBulkFileSelect}
                  className={`max-w-md text-sm ${backgroundStyles.labelText}`}
                />
              </div>

              {bulkFileName && (
                <p className={`text-sm ${backgroundStyles.searchInfo}`}>
                  Selected file: <span className={backgroundStyles.labelText}>{bulkFileName}</span> ({bulkRows.length}{' '}
                  rows detected)
                </p>
              )}

              {validationSummary && (
                <div className={`rounded-xl border p-4 ${backgroundStyles.inputBg}`}>
                  <p className={`font-medium ${backgroundStyles.labelText}`}>{validationMessage}</p>
                  <p className={`mt-2 text-sm ${backgroundStyles.searchInfo}`}>
                    Total uploaded: {validationSummary.totalUploaded} | New rows: {validationSummary.validForInsert} |
                    Existing rows skipped: {validationSummary.skippedExisting.length}
                  </p>
                  {validationSummary.skippedExisting.length > 0 && (
                    <div className={`mt-2 max-h-28 overflow-y-auto text-xs ${backgroundStyles.searchInfo}`}>
                      {validationSummary.skippedExisting.map((item, index) => (
                        <div key={`${item.empno}-${index}`}>
                          Existing empno skipped: {item.empno}
                          {item.sourceRow ? ` (row ${item.sourceRow})` : ''}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {validatedRows.length > 0 && (
                <div className={`rounded-xl border p-4 ${backgroundStyles.inputBg}`}>
                  <p className={`mb-3 text-sm font-medium ${backgroundStyles.labelText}`}>
                    Preview of rows ready to insert ({validatedRows.length})
                  </p>
                  <div className="max-h-64 overflow-auto rounded-lg border border-white/20">
                    <table className="min-w-full text-left text-xs">
                      <thead className="sticky top-0 bg-black/20">
                        <tr>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Emp No</th>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Name</th>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Department</th>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Designation</th>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Email</th>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Phone</th>
                          <th className={`px-3 py-2 ${backgroundStyles.labelText}`}>Active</th>
                        </tr>
                      </thead>
                      <tbody>
                        {validatedRows.map((row, index) => (
                          <tr key={`${row.empno}-${index}`} className="border-t border-white/10">
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.empno}</td>
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.empname}</td>
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.department || '-'}</td>
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.designation || '-'}</td>
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.email || '-'}</td>
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.phone || '-'}</td>
                            <td className={`px-3 py-2 ${backgroundStyles.searchInfo}`}>{row.active || 'Y'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowBulkInsertModal(false);
                    resetBulkInsertState();
                  }}
                  className={backgroundStyles.buttonSecondary}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleValidateBulkInsert}
                  disabled={bulkInsertLoading || bulkRows.length === 0}
                  className={backgroundStyles.buttonPrimary}
                >
                  {bulkInsertLoading ? 'Processing...' : 'Validate'}
                </Button>
                <Button
                  type="button"
                  onClick={handleBulkInsert}
                  disabled={bulkInsertLoading || validatedRows.length === 0}
                  className={backgroundStyles.buttonPrimary}
                >
                  {bulkInsertLoading ? 'Processing...' : 'Insert'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {errorModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[3px]">
          <div className={`${backgroundStyles.cardBg} max-h-[90dvh] w-full max-w-2xl overflow-y-auto p-5 md:p-6`} role="alertdialog" aria-modal="true" aria-labelledby="employee-error-title">
            <h3 id="employee-error-title" className={`mb-3 text-xl font-semibold ${backgroundStyles.cardTitle}`}>{errorModalTitle}</h3>
            <div className={`max-h-80 overflow-auto whitespace-pre-wrap rounded-xl border p-4 text-sm ${backgroundStyles.inputBg}`}>
              {errorModalContent}
            </div>
            <div className="mt-4 flex justify-end">
              <Button type="button" onClick={() => setErrorModalOpen(false)} className={backgroundStyles.buttonPrimary}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export default function EmployeeManagementPage() {
  return (
    <Suspense fallback={
      <div className="app-page flex min-h-[50vh] items-center justify-center">
        <EpcoraSpinner size="lg" label="Loading employees…" />
      </div>
    }>
      <EmployeeManagementContent />
    </Suspense>
  );
}
