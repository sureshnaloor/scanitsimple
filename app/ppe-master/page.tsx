'use client';

import { useState, useEffect, useRef } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { PPEMaster } from '@/types/ppe';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import ResponsiveTable from '@/components/ui/responsive-table';
import { useAppTheme } from '@/app/contexts/ThemeContext';
import { useAccess } from '@/lib/use-access';
import { FormField } from '@/components/ui/form-field';
import { useFormFieldRules } from '@/lib/use-form-field-rules';
import { FormMandatoryFieldsButton } from '@/components/admin/FormMandatoryFieldsEditor';
import { useFormCustomElements } from '@/lib/use-form-custom-elements';
import { FormAdditionalElementsButton } from '@/components/admin/FormAdditionalElementsEditor';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import { DynamicSectionPanel } from '@/components/forms/DynamicSectionPanel';
import { FormSectionTabs } from '@/components/forms/FormSectionTabs';
import type { CustomFieldsMap, CustomSectionsMap } from '@/lib/form-custom-elements';

interface PPEFormData {
  ppeId: string;
  ppeName: string;
  materialCode: string;
  life: string;
  lifeUOM: '' | 'week' | 'month' | 'year';
  description: string;
  category: string;
  initialStock: string;
  customFields: CustomFieldsMap;
  customSections: CustomSectionsMap;
}

const EMPTY_PPE_FORM: PPEFormData = {
  ppeId: '',
  ppeName: '',
  materialCode: '',
  life: '',
  lifeUOM: '',
  description: '',
  category: '',
  initialStock: '',
  customFields: {},
  customSections: {},
};

export default function PPEMasterPage() {
  const { theme } = useAppTheme();
  const { isAdmin } = useAccess();
  const [ppeRecords, setPPERecords] = useState<PPEMaster[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('list');
  const [editingPPE, setEditingPPE] = useState<PPEMaster | null>(null);
  const [activeSection, setActiveSection] = useState<string>('main');
  const [formError, setFormError] = useState<string | null>(null);
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [formData, setFormData] = useState<PPEFormData>(EMPTY_PPE_FORM);
  const { isRequired: isRuleRequired, getMissingFields } = useFormFieldRules('ppe');
  const {
    existingElements,
    sections: customSections,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('ppe');
  const activeCustomSection = customSections.find((s) => s.sectionKey === activeSection);

  const isFieldRequired = (key: keyof PPEFormData): boolean => {
    if (
      key === 'ppeId' ||
      key === 'ppeName' ||
      key === 'materialCode' ||
      key === 'life' ||
      key === 'lifeUOM'
    ) {
      return true;
    }
    if (key === 'initialStock') return !editingPPE;
    return !editingPPE && isRuleRequired(key);
  };

  const ph = (key: keyof PPEFormData, optionalText: string, requiredText?: string): string => {
    if (!isFieldRequired(key)) return optionalText;
    if (requiredText) return requiredText;
    const lowered = optionalText.charAt(0).toLowerCase() + optionalText.slice(1);
    return `Required — ${lowered}`;
  };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
  }>>([]);
  const animationFrameRef = useRef<number>();

  // Theme-based styling function
  const getThemeStyles = () => {
    switch (theme) {
      case 'glassmorphic':
        return {
          container: 'relative min-h-screen overflow-hidden bg-gradient-to-br from-[#1a2332] via-[#2d3748] to-[#1a2332]',
          card: 'bg-white/10 backdrop-blur-lg border border-white/20',
          cardHover: 'hover:bg-white/15',
          text: 'text-white',
          textMuted: 'text-white/80',
          title: 'bg-gradient-to-r from-white to-teal-400 bg-clip-text text-transparent',
          input: 'bg-white/10 backdrop-blur-md border border-white/20 text-white placeholder-white/70 focus:ring-teal-400',
          select: 'bg-white/10 backdrop-blur-md border border-white/20 text-white',
          selectOption: 'bg-[#1a2332]',
          buttonPrimary: 'bg-teal-500/20 backdrop-blur-md border border-teal-400/30 text-teal-300 hover:bg-teal-500/30 hover:border-teal-400/50',
          buttonSecondary: 'bg-white/10 backdrop-blur-md border border-white/20 text-white hover:bg-white/20',
          buttonDanger: 'bg-red-500/20 backdrop-blur-md border border-red-400/30 text-red-300 hover:bg-red-500/30',
          tabsBg: 'bg-white/10 backdrop-blur-lg border border-white/20',
          tabsActive: 'bg-white/20 text-white',
          tabsInactive: 'text-white/70',
          border: 'border-white/10',
          spinner: 'border-teal-400',
          particleColor: 'rgba(45, 212, 191, 0.4)',
          particleLine: 'rgba(45, 212, 191, 0.2)',
        };
      case 'light':
        return {
          container: 'relative min-h-screen overflow-hidden bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100',
          card: 'bg-white border-2 border-blue-200 shadow-md',
          cardHover: 'hover:bg-blue-50',
          text: 'text-gray-900',
          textMuted: 'text-gray-600',
          title: 'bg-gradient-to-r from-blue-600 to-teal-600 bg-clip-text text-transparent',
          input: 'bg-white border-2 border-blue-300 text-gray-900 placeholder-gray-500 focus:ring-blue-500 focus:border-blue-500',
          select: 'bg-white border-2 border-blue-300 text-gray-900',
          selectOption: 'bg-white',
          buttonPrimary: 'bg-blue-600 hover:bg-blue-700 text-white border-2 border-blue-600',
          buttonSecondary: 'bg-gray-100 hover:bg-gray-200 text-gray-900 border-2 border-blue-200',
          buttonDanger: 'bg-red-500 hover:bg-red-600 text-white border-2 border-red-500',
          tabsBg: 'bg-white border-2 border-blue-200 shadow-md',
          tabsActive: 'bg-blue-100 text-blue-900',
          tabsInactive: 'text-gray-600',
          border: 'border-blue-200',
          spinner: 'border-blue-500',
          particleColor: 'rgba(37, 99, 235, 0.3)',
          particleLine: 'rgba(37, 99, 235, 0.15)',
        };
      default: // dark
        return {
          container: 'relative min-h-screen overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a]',
          card: 'bg-slate-800/50 border border-slate-700',
          cardHover: 'hover:bg-slate-800',
          text: 'text-slate-100',
          textMuted: 'text-slate-400',
          title: 'bg-gradient-to-r from-slate-100 to-teal-400 bg-clip-text text-transparent',
          input: 'bg-slate-700 border border-slate-600 text-slate-100 placeholder-slate-400 focus:ring-teal-500',
          select: 'bg-slate-700 border border-slate-600 text-slate-100',
          selectOption: 'bg-slate-800',
          buttonPrimary: 'bg-teal-600 hover:bg-teal-700 text-white border border-teal-600',
          buttonSecondary: 'bg-slate-700 hover:bg-slate-600 text-slate-100 border border-slate-600',
          buttonDanger: 'bg-red-600 hover:bg-red-700 text-white border border-red-600',
          tabsBg: 'bg-slate-800/50 border border-slate-700',
          tabsActive: 'bg-slate-700 text-slate-100',
          tabsInactive: 'text-slate-400',
          border: 'border-slate-700',
          spinner: 'border-teal-400',
          particleColor: 'rgba(45, 212, 191, 0.3)',
          particleLine: 'rgba(45, 212, 191, 0.15)',
        };
    }
  };

  const styles = getThemeStyles();

  // Fetch PPE records
  const fetchPPERecords = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/ppe-master?search=${searchTerm}`);
      const result = await response.json();
      
      if (result.success) {
        setPPERecords(result.data.records);
      } else {
        console.error('Failed to fetch PPE records:', result.error);
      }
    } catch (error) {
      console.error('Error fetching PPE records:', error);
    } finally {
      setLoading(false);
    }
  };

  // Network canvas animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();

    // Get particle colors based on theme
    const getParticleColors = () => {
      switch (theme) {
        case 'glassmorphic':
          return { particle: 'rgba(45, 212, 191, 0.4)', line: 'rgba(45, 212, 191, 0.2)' };
        case 'light':
          return { particle: 'rgba(37, 99, 235, 0.3)', line: 'rgba(37, 99, 235, 0.15)' };
        default: // dark
          return { particle: 'rgba(45, 212, 191, 0.3)', line: 'rgba(45, 212, 191, 0.15)' };
      }
    };

    const colors = getParticleColors();

    // Initialize particles
    particlesRef.current = [];
    for (let i = 0; i < 40; i++) {
      particlesRef.current.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        radius: Math.random() * 2 + 1
      });
    }

    const animate = () => {
      if (!ctx || !canvas) return;
      
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Update and draw particles
      particlesRef.current.forEach((particle, i) => {
        particle.x += particle.vx;
        particle.y += particle.vy;

        if (particle.x < 0 || particle.x > canvas.width) particle.vx *= -1;
        if (particle.y < 0 || particle.y > canvas.height) particle.vy *= -1;

        // Draw particle
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        ctx.fillStyle = colors.particle;
        ctx.fill();

        // Draw connections
        particlesRef.current.forEach((otherParticle, j) => {
          if (i !== j) {
            const dx = particle.x - otherParticle.x;
            const dy = particle.y - otherParticle.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < 120) {
              ctx.beginPath();
              ctx.moveTo(particle.x, particle.y);
              ctx.lineTo(otherParticle.x, otherParticle.y);
              const alpha = parseFloat(colors.line.split(',')[3]?.replace(')', '') || '0.2');
              ctx.strokeStyle = colors.line.replace(/[\d.]+\)$/, `${alpha * (1 - distance / 120)})`);
              ctx.lineWidth = 1;
              ctx.stroke();
            }
          }
        });
      });

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      resizeCanvas();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [theme]);

  useEffect(() => {
    fetchPPERecords();
  }, [searchTerm]);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedLife = Number(formData.life);
    const parsedInitialStock = Number(formData.initialStock);

    if (!editingPPE) {
      const missing = getMissingFields({
        ...formData,
        life: formData.life.trim() ? parsedLife : '',
        initialStock: formData.initialStock.trim() ? parsedInitialStock : '',
      });
      if (missing.length > 0) {
        setFormError(
          `Please fill in all mandatory fields: ${missing.map((field) => field.label).join(', ')}`
        );
        return;
      }
    }

    if (!Number.isFinite(parsedLife) || parsedLife < 1) {
      setFormError('Life must be a positive number (at least 1).');
      return;
    }
    if (!editingPPE && (!Number.isFinite(parsedInitialStock) || parsedInitialStock <= 0)) {
      setFormError('Initial stock is required and must be greater than 0.');
      return;
    }

    setCustomFieldErrors({});
    setCustomSectionErrors({});
    const customCheck = validateCustomElements(formData.customFields, !editingPPE);
    if (customCheck.error) {
      setActiveSection('main');
      setCustomFieldErrors(customCheck.fieldErrors);
      setFormError(customCheck.error);
      return;
    }
    const sectionsCheck = validateCustomSections(formData.customSections, !editingPPE);
    if (sectionsCheck.error) {
      setCustomSectionErrors(sectionsCheck.sectionErrors);
      setFormError(sectionsCheck.error);
      const firstErrSec = Object.keys(sectionsCheck.sectionErrors)[0];
      if (firstErrSec) setActiveSection(firstErrSec);
      return;
    }

    try {
      const url = editingPPE ? `/api/ppe-master/${editingPPE.ppeId}` : '/api/ppe-master';
      const method = editingPPE ? 'PUT' : 'POST';

      const payload = {
        ...formData,
        life: parsedLife,
        initialStock: editingPPE ? 0 : parsedInitialStock,
        customFields: customCheck.sanitized,
        customSections: sectionsCheck.sanitized,
      };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (result.success) {
        setActiveTab('list');
        setEditingPPE(null);
        setFormData(EMPTY_PPE_FORM);
        setFormError(null);
        fetchPPERecords();
      } else {
        setFormError(result.error || 'Failed to save PPE record');
      }
    } catch (error) {
      console.error('Error saving PPE record:', error);
      setFormError('Failed to save PPE record');
    }
  };

  // Handle edit
  const handleEdit = (ppe: PPEMaster) => {
    setFormError(null);
    setEditingPPE(ppe);
    setFormData({
      ppeId: ppe.ppeId,
      ppeName: ppe.ppeName,
      materialCode: ppe.materialCode,
      life: String(ppe.life ?? ''),
      lifeUOM: ppe.lifeUOM,
      description: ppe.description || '',
      category: ppe.category || '',
      initialStock: '',
      customFields: ppe.customFields ?? {},
      customSections: ppe.customSections ?? {},
    });
    setActiveSection('main');
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    setActiveTab('form');
  };

  // Handle delete
  const handleDelete = async (ppeId: string) => {
    if (!confirm('Are you sure you want to delete this PPE record?')) {
      return;
    }
    
    try {
      const response = await fetch(`/api/ppe-master/${ppeId}`, {
        method: 'DELETE',
      });
      
      const result = await response.json();
      
      if (result.success) {
        fetchPPERecords();
      } else {
        alert(`Error: ${result.error}`);
      }
    } catch (error) {
      console.error('Error deleting PPE record:', error);
      alert('Failed to delete PPE record');
    }
  };

  // Table columns
  const columns = [
    { key: 'ppeId', label: 'PPE ID' },
    { key: 'ppeName', label: 'PPE Name' },
    { key: 'materialCode', label: 'Material Code' },
    { key: 'life', label: 'Life' },
    { key: 'lifeUOM', label: 'UOM' },
    { key: 'category', label: 'Category' },
    { key: 'isActive', label: 'Active' },
    { key: 'actions', label: 'Actions' }
  ];

  const tableData = ppeRecords.map(ppe => ({
    ...ppe,
    life: `${ppe.life} ${ppe.lifeUOM}`,
    isActive: ppe.isActive ? 'Yes' : 'No',
    actions: isAdmin ? (
      <div className="flex items-center gap-2">
        <button
          onClick={() => handleEdit(ppe)}
          className={`p-1 ${styles.buttonSecondary} rounded-lg transition-all duration-300`}
          title="Edit PPE"
          aria-label="Edit PPE"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={() => handleDelete(ppe.ppeId)}
          className={`p-1 ${styles.buttonDanger} rounded-lg transition-all duration-300`}
          title="Delete PPE"
          aria-label="Delete PPE"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    ) : null
  }));

  return (
    <div className={styles.container}>
      {/* Animated background canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 z-10" />
      
      {/* Main content */}
      <div className="relative z-20 pt-8 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          {/* Header Section */}
          <div className="mb-8">
            <div className={`${styles.card} ${styles.cardHover} rounded-3xl p-8 transition-all duration-300`}>
              <h1 className={`text-2xl md:text-3xl font-bold mb-4 ${styles.title}`}>
                PPE Master Management
              </h1>
              <p className={`${styles.text} text-lg`}>Manage Personal Protective Equipment master data</p>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className={`${styles.tabsBg} rounded-xl p-1 shadow-lg mb-6`}>
              <TabsTrigger 
                className={`rounded-lg px-6 py-2 text-sm font-medium data-[state=active]:${styles.tabsActive} data-[state=inactive]:${styles.tabsInactive} transition-all duration-300`}
                value="list"
              >
                PPE List
              </TabsTrigger>
              {isAdmin && (
                <TabsTrigger 
                  className={`rounded-lg px-6 py-2 text-sm font-medium data-[state=active]:${styles.tabsActive} data-[state=inactive]:${styles.tabsInactive} transition-all duration-300`}
                  value="form"
                >
                  {editingPPE ? 'Edit PPE' : 'Add New PPE'}
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="list">
              <div className={`${styles.card} ${styles.cardHover} rounded-3xl shadow-2xl overflow-hidden transition-all duration-300`}>
                <div className={`p-6 lg:p-8 border-b ${styles.border}`}>
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <h2 className={`text-2xl font-bold ${styles.text}`}>PPE Master Records</h2>
                    <div className="flex gap-4">
                      <input
                        type="text"
                        placeholder="Search PPE records..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className={`px-4 py-2 ${styles.input} rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all text-sm`}
                      />
                      {isAdmin && (
                        <button
                          onClick={() => setActiveTab('form')}
                          className={`px-6 py-2 ${styles.buttonPrimary} rounded-xl font-semibold transition-all duration-300 text-sm`}
                        >
                          Add New PPE
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="p-6 lg:p-8">
                  {loading ? (
                    <div className="flex justify-center items-center py-12">
                      <div className={`animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 ${styles.spinner}`}></div>
                      <p className="sr-only">Loading PPE master records…</p>
                    </div>
                  ) : (
                    <ResponsiveTable columns={columns} data={tableData} variant={theme === 'default' ? 'default' : theme} />
                  )}
                </div>
              </div>
            </TabsContent>

            <TabsContent value="form">
              <div className={`${styles.card} ${styles.cardHover} rounded-3xl shadow-2xl overflow-hidden transition-all duration-300`}>
                <div className={`p-6 lg:p-8 border-b ${styles.border} flex flex-wrap items-center justify-between gap-3`}>
                  <h2 className={`text-2xl font-bold ${styles.text}`}>
                    {editingPPE ? 'Edit PPE Record' : 'Add New PPE Record'}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <FormMandatoryFieldsButton formKey="ppe" />
                    <FormAdditionalElementsButton formKey="ppe" />
                  </div>
                </div>
                <div className="p-6 lg:p-8">
                  {formError && (
                    <div
                      role="alert"
                      className="mb-6 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
                    >
                      {formError}
                    </div>
                  )}
                  <form onSubmit={handleSubmit} noValidate={!editingPPE} className="space-y-6">
                    <FormSectionTabs
                      mainLabel="PPE Details"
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
                          setFormError(null);
                          setFormData({
                            ...formData,
                            customSections: {
                              ...formData.customSections,
                              [activeCustomSection.sectionKey]: nextVal,
                            },
                          });
                        }}
                        enforceRequired={!editingPPE}
                        fieldErrors={customSectionErrors[activeCustomSection.sectionKey]}
                      />
                    ) : (
                      <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <FormField label="PPE ID" htmlFor="ppe-id" required>
                        <input
                          id="ppe-id"
                          type="text"
                          value={formData.ppeId}
                          onChange={(e) => {
                            setFormError(null);
                            setFormData({ ...formData, ppeId: e.target.value });
                          }}
                          required
                          disabled={!!editingPPE}
                          placeholder="Required — enter PPE ID (e.g. PPE-001)"
                          autoCorrect="off"
                          spellCheck={false}
                          className="app-control w-full px-4 py-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </FormField>

                      <FormField label="PPE Name" htmlFor="ppe-name" required>
                        <input
                          id="ppe-name"
                          type="text"
                          value={formData.ppeName}
                          onChange={(e) => {
                            setFormError(null);
                            setFormData({ ...formData, ppeName: e.target.value });
                          }}
                          required
                          placeholder="Required — enter PPE name (e.g. Safety Helmet)"
                          className="app-control w-full px-4 py-2 text-sm"
                        />
                      </FormField>

                      <FormField label="Material Code" htmlFor="ppe-material-code" required>
                        <input
                          id="ppe-material-code"
                          type="text"
                          value={formData.materialCode}
                          onChange={(e) => {
                            setFormError(null);
                            setFormData({ ...formData, materialCode: e.target.value });
                          }}
                          required
                          placeholder="Required — enter material code"
                          autoCorrect="off"
                          spellCheck={false}
                          className="app-control w-full px-4 py-2 text-sm"
                        />
                      </FormField>

                      <FormField label="Category" htmlFor="ppe-category" required={isFieldRequired('category')}>
                        <input
                          id="ppe-category"
                          type="text"
                          required={isFieldRequired('category')}
                          value={formData.category}
                          onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                          placeholder={ph('category', 'e.g. Head Protection, Footwear', 'Required — enter PPE category')}
                          className="app-control w-full px-4 py-2 text-sm"
                        />
                      </FormField>

                      <FormField label="Life" htmlFor="ppe-life" required>
                        <input
                          id="ppe-life"
                          type="number"
                          value={formData.life}
                          onChange={(e) => {
                            setFormError(null);
                            setFormData({ ...formData, life: e.target.value });
                          }}
                          required
                          min="1"
                          placeholder="Required — enter service life (e.g. 6)"
                          className="app-control w-full px-4 py-2 text-sm"
                        />
                      </FormField>

                      <FormField label="Life UOM" htmlFor="ppe-life-uom" required>
                        <select
                          id="ppe-life-uom"
                          value={formData.lifeUOM}
                          onChange={(e) => {
                            setFormError(null);
                            setFormData({ ...formData, lifeUOM: e.target.value as PPEFormData['lifeUOM'] });
                          }}
                          data-empty={!formData.lifeUOM ? 'true' : undefined}
                          className="app-control w-full px-4 py-2 text-sm"
                          required
                        >
                          <option value="">Required — select unit (week / month / year)...</option>
                          <option value="week">Week</option>
                          <option value="month">Month</option>
                          <option value="year">Year</option>
                        </select>
                      </FormField>

                      {!editingPPE && (
                        <FormField label="Initial Stock" htmlFor="ppe-initial-stock" required>
                          <input
                            id="ppe-initial-stock"
                            type="number"
                            value={formData.initialStock}
                            onChange={(e) => {
                              setFormError(null);
                              setFormData({ ...formData, initialStock: e.target.value });
                            }}
                            required
                            min="1"
                            placeholder="Required — enter initial stock quantity"
                            className="app-control w-full px-4 py-2 text-sm"
                          />
                        </FormField>
                      )}
                    </div>

                    <FormField label="Description" htmlFor="ppe-description" required={isFieldRequired('description')}>
                      <textarea
                        id="ppe-description"
                        required={isFieldRequired('description')}
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        placeholder={ph('description', 'Enter PPE specifications, standards, or usage notes...', 'Required — enter description')}
                        className="app-control w-full p-3.5 text-sm"
                        rows={3}
                      />
                    </FormField>

                    <DynamicFormElements
                      elements={existingElements}
                      values={formData.customFields}
                      onChange={(next) => {
                        setCustomFieldErrors({});
                        setFormError(null);
                        setFormData({ ...formData, customFields: next });
                      }}
                      enforceRequired={!editingPPE}
                      fieldErrors={customFieldErrors}
                    />
                      </>
                    )}

                    <div className="flex gap-4">
                      <button
                        type="submit"
                        className={`px-6 py-3 ${styles.buttonPrimary} rounded-xl font-semibold transition-all duration-300`}
                      >
                        {editingPPE ? 'Update PPE' : 'Create PPE'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('list');
                          setEditingPPE(null);
                          setFormError(null);
                          setFormData(EMPTY_PPE_FORM);
                        }}
                        className={`px-6 py-3 ${styles.buttonSecondary} rounded-xl transition-all duration-300 font-medium`}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
