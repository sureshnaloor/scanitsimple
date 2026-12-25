// components/MaterialForm.tsx
'use client';

import { useState, FormEvent } from 'react';
import { fap } from '@/lib/fixedAssetPageDesign';
import { useToast } from '@/components/ui/toaster';
import { FormField } from '@/components/ui/form-field';
import { useFormFieldRules } from '@/lib/use-form-field-rules';
import { FormMandatoryFieldsButton } from '@/components/admin/FormMandatoryFieldsEditor';
import { useFormCustomElements } from '@/lib/use-form-custom-elements';
import { FormAdditionalElementsButton } from '@/components/admin/FormAdditionalElementsEditor';
import { DynamicFormElements } from '@/components/forms/DynamicFormElements';
import { DynamicSectionPanel } from '@/components/forms/DynamicSectionPanel';
import { FormSectionTabs } from '@/components/forms/FormSectionTabs';
import type { Material } from '@/types/material';

interface MaterialFormProps {
  initial?: Material | null;
  onClose: () => void;
  onSubmit: (material: Material) => void;
  loading?: boolean;
}

export default function MaterialForm({ initial, onClose, onSubmit, loading }: MaterialFormProps) {
  const { show } = useToast();
  const isEdit = Boolean(initial?._id);
  const { isRequired: isRuleRequired, getMissingFields } = useFormFieldRules('material');
  const {
    existingElements,
    sections: customSections,
    getElementsForCustomSection,
    validateValues: validateCustomElements,
    validateSections: validateCustomSections,
  } = useFormCustomElements('material');
  const [activeSection, setActiveSection] = useState<string>('main');
  const [formError, setFormError] = useState<string | null>(null);
  const [customFieldErrors, setCustomFieldErrors] = useState<Record<string, string>>({});
  const [customSectionErrors, setCustomSectionErrors] = useState<
    Record<string, Record<string, string>>
  >({});
  const [material, setMaterial] = useState<Material>(
    initial
      ? {
          ...initial,
          customFields: initial.customFields ?? {},
          customSections: initial.customSections ?? {},
        }
      : {
          code: '',
          description: '',
          baseUOM: '',
          orderUOM: '',
          skuUOM: '',
          longText: '',
          materialType: '',
          materialGroup: '',
          mrpRelevant: false,
          specialStock: false,
          remarks: '',
          status: 'stock',
          customFields: {},
          customSections: {},
        }
  );
  const activeCustomSection = customSections.find((s) => s.sectionKey === activeSection);

  const isFieldRequired = (key: string): boolean => {
    if (key === 'code' || key === 'description') return true;
    return !isEdit && isRuleRequired(key);
  };

  const ph = (key: string, optionalText: string, requiredText?: string): string => {
    if (!isFieldRequired(key)) return optionalText;
    if (requiredText) return requiredText;
    const lowered = optionalText.charAt(0).toLowerCase() + optionalText.slice(1);
    return `Required — ${lowered}`;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormError(null);
    const target = e.target as HTMLInputElement;
    const { name, value, type } = target;
    const val = type === 'checkbox' ? target.checked : value;
    setMaterial((prev) => ({ ...prev, [name]: val } as Material));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!material.code.trim() || !material.description.trim()) {
      const msg = 'Material Code and Description are required';
      setFormError(msg);
      show({ title: 'Validation', description: msg });
      return;
    }
    if (!isEdit) {
      const missing = getMissingFields(material as unknown as Record<string, unknown>);
      if (missing.length > 0) {
        setActiveSection('main');
        const msg = `Please fill in all mandatory fields: ${missing.map((field) => field.label).join(', ')}`;
        setFormError(msg);
        show({ title: 'Validation', description: msg });
        return;
      }
    }
    setCustomFieldErrors({});
    setCustomSectionErrors({});
    const customCheck = validateCustomElements(material.customFields, !isEdit);
    if (customCheck.error) {
      setActiveSection('main');
      setCustomFieldErrors(customCheck.fieldErrors);
      setFormError(customCheck.error);
      show({ title: 'Validation', description: customCheck.error });
      return;
    }
    const sectionsCheck = validateCustomSections(material.customSections, !isEdit);
    if (sectionsCheck.error) {
      setCustomSectionErrors(sectionsCheck.sectionErrors);
      setFormError(sectionsCheck.error);
      show({ title: 'Validation', description: sectionsCheck.error });
      const firstErrSec = Object.keys(sectionsCheck.sectionErrors)[0];
      if (firstErrSec) setActiveSection(firstErrSec);
      return;
    }
    onSubmit({
      ...material,
      customFields: customCheck.sanitized,
      customSections: sectionsCheck.sanitized,
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-950/55 backdrop-blur-[3px] flex items-center justify-center z-50 overflow-y-auto p-4">
      <form
        onSubmit={submit}
        noValidate={!isEdit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="material-form-title"
        className="app-surface rounded-2xl shadow-2xl p-6 w-full max-w-2xl space-y-4 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="material-form-title" className="text-xl font-semibold text-text-primary">
            {isEdit ? 'Edit Material Master' : 'Create Material Master'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <FormMandatoryFieldsButton formKey="material" />
            <FormAdditionalElementsButton formKey="material" />
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300"
          >
            {formError}
          </div>
        )}

        <FormSectionTabs
          mainLabel="Material Details"
          sections={customSections}
          activeTab={activeSection}
          onTabChange={setActiveSection}
          sectionValues={material.customSections ?? {}}
        />

        {activeCustomSection ? (
          <DynamicSectionPanel
            section={activeCustomSection}
            elements={getElementsForCustomSection(activeCustomSection.sectionKey)}
            value={material.customSections?.[activeCustomSection.sectionKey]}
            onChange={(nextVal) => {
              setCustomSectionErrors({});
              setFormError(null);
              setMaterial((prev) => ({
                ...prev,
                customSections: {
                  ...(prev.customSections ?? {}),
                  [activeCustomSection.sectionKey]: nextVal,
                },
              }));
            }}
            enforceRequired={!isEdit}
            fieldErrors={customSectionErrors[activeCustomSection.sectionKey]}
          />
        ) : (
          <>
        <fieldset className="border border-primary-light rounded-xl p-4">
          <legend className="app-form-label !mb-0 px-2">Material Details</legend>
          <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField label="Material Code" htmlFor="mat-code" required>
              <input
                id="mat-code"
                name="code"
                value={material.code}
                onChange={handleChange}
                maxLength={12}
                required
                disabled={isEdit}
                placeholder="Required — enter material code (max 12)"
                autoCorrect="off"
                spellCheck={false}
                className={`w-full ${fap.input} disabled:opacity-60 disabled:cursor-not-allowed`}
              />
            </FormField>
            <FormField label="Description" htmlFor="mat-description" required>
              <input
                id="mat-description"
                name="description"
                value={material.description}
                onChange={handleChange}
                maxLength={40}
                required
                placeholder="Required — enter short description (max 40)"
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="Base UOM" htmlFor="mat-base-uom" required={isFieldRequired('baseUOM')}>
              <input
                id="mat-base-uom"
                name="baseUOM"
                value={material.baseUOM}
                onChange={handleChange}
                required={isFieldRequired('baseUOM')}
                placeholder={ph('baseUOM', 'e.g. EA, KG, M, BOX', 'Required — enter base UOM')}
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="Order UOM" htmlFor="mat-order-uom" required={isFieldRequired('orderUOM')}>
              <input
                id="mat-order-uom"
                name="orderUOM"
                value={material.orderUOM}
                onChange={handleChange}
                required={isFieldRequired('orderUOM')}
                placeholder={ph('orderUOM', 'e.g. BOX, PALLET', 'Required — enter order UOM')}
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="SKU UOM" htmlFor="mat-sku-uom" required={isFieldRequired('skuUOM')}>
              <input
                id="mat-sku-uom"
                name="skuUOM"
                value={material.skuUOM}
                onChange={handleChange}
                required={isFieldRequired('skuUOM')}
                placeholder={ph('skuUOM', 'e.g. PCS, SET', 'Required — enter SKU UOM')}
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="Material Type" htmlFor="mat-type" required={isFieldRequired('materialType')}>
              <input
                id="mat-type"
                name="materialType"
                value={material.materialType}
                onChange={handleChange}
                required={isFieldRequired('materialType')}
                placeholder={ph('materialType', 'e.g. Consumable, Spare Part', 'Required — enter material type')}
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="Material Group" htmlFor="mat-group" required={isFieldRequired('materialGroup')}>
              <input
                id="mat-group"
                name="materialGroup"
                value={material.materialGroup}
                onChange={handleChange}
                required={isFieldRequired('materialGroup')}
                placeholder={ph('materialGroup', 'e.g. Electrical, Civil, Mechanical', 'Required — enter material group')}
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="Status" htmlFor="mat-status" required={isFieldRequired('status')}>
              <select
                id="mat-status"
                name="status"
                value={material.status}
                onChange={handleChange}
                required={isFieldRequired('status')}
                data-required={isFieldRequired('status') ? 'true' : undefined}
                data-empty={!material.status ? 'true' : undefined}
                className={`w-full ${fap.select}`}
              >
                <option value="">
                  {isFieldRequired('status') ? 'Required — select status...' : 'Select status...'}
                </option>
                <option value="stock">Stock</option>
                <option value="inventory">Inventory</option>
              </select>
            </FormField>
            <label className="flex items-center gap-2 text-sm font-medium text-text-primary">
              <input type="checkbox" name="mrpRelevant" checked={material.mrpRelevant} onChange={handleChange} />
              <span>MRP Relevant</span>
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-text-primary">
              <input type="checkbox" name="specialStock" checked={material.specialStock} onChange={handleChange} />
              <span>Special Stock</span>
            </label>
            <FormField label="Long Text" htmlFor="mat-long-text" required={isFieldRequired('longText')} className="md:col-span-2">
              <textarea
                id="mat-long-text"
                name="longText"
                value={material.longText}
                onChange={handleChange}
                required={isFieldRequired('longText')}
                placeholder={ph('longText', 'Detailed technical specification or description (max 400)...', 'Required — enter long text')}
                maxLength={400}
                rows={2}
                className={`w-full ${fap.input}`}
              />
            </FormField>
            <FormField label="Remarks" htmlFor="mat-remarks" required={isFieldRequired('remarks')} className="md:col-span-2">
              <input
                id="mat-remarks"
                name="remarks"
                value={material.remarks || ''}
                onChange={handleChange}
                required={isFieldRequired('remarks')}
                placeholder={ph('remarks', 'Optional remarks or handling instructions')}
                className={`w-full ${fap.input}`}
              />
            </FormField>
          </div>
        </fieldset>

        <DynamicFormElements
          elements={existingElements}
          values={material.customFields ?? {}}
          onChange={(next) => {
            setCustomFieldErrors({});
            setFormError(null);
            setMaterial((prev) => ({ ...prev, customFields: next }));
          }}
          enforceRequired={!isEdit}
          fieldErrors={customFieldErrors}
        />
          </>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className={fap.btnSecondary} disabled={loading}>Cancel</button>
          <button type="submit" className={fap.btnPrimary} disabled={loading}>
            {loading ? 'Saving...' : isEdit ? 'Update Material' : 'Create Material'}
          </button>
        </div>
      </form>
    </div>
  );
}
