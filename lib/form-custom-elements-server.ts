import type { Db } from 'mongodb';
import type { ConfigurableFormKey } from '@/lib/form-field-rules';
import {
  getDefaultBuiltInSectionId,
  validateCustomElementValues,
  validateCustomSectionsValues,
  type CustomFieldsMap,
  type CustomSectionsMap,
  type ElementPlacement,
  type FormCustomElementDef,
  type FormCustomSectionDef,
} from '@/lib/form-custom-elements';

export const FORM_CUSTOM_ELEMENTS_COLLECTION = 'formcustomelements';
export const FORM_CUSTOM_SECTIONS_COLLECTION = 'formcustomsections';

export function serializeFormCustomSection(
  doc: Record<string, unknown>
): FormCustomSectionDef {
  return {
    _id: String(doc._id),
    formKey: doc.formKey as ConfigurableFormKey,
    sectionKey: String(doc.sectionKey ?? ''),
    label: String(doc.label ?? ''),
    description: typeof doc.description === 'string' ? doc.description : '',
    mode: doc.mode === 'single' ? 'single' : 'repeatable',
    order: typeof doc.order === 'number' ? doc.order : 0,
    active: doc.active !== false,
    createdBy: typeof doc.createdBy === 'string' ? doc.createdBy : undefined,
    createdAt: doc.createdAt ? new Date(String(doc.createdAt)).toISOString() : undefined,
    updatedBy: typeof doc.updatedBy === 'string' ? doc.updatedBy : null,
    updatedAt: doc.updatedAt ? new Date(String(doc.updatedAt)).toISOString() : null,
  };
}

export function serializeFormCustomElement(
  doc: Record<string, unknown>
): FormCustomElementDef {
  const formKey = doc.formKey as ConfigurableFormKey;
  const val =
    doc.validation && typeof doc.validation === 'object'
      ? (doc.validation as Record<string, unknown>)
      : {};
  const placement: ElementPlacement = doc.placement === 'section' ? 'section' : 'existing';
  const targetSection =
    typeof doc.targetSection === 'string' && doc.targetSection.trim()
      ? doc.targetSection.trim()
      : getDefaultBuiltInSectionId(formKey);

  return {
    _id: String(doc._id),
    formKey,
    key: String(doc.key ?? ''),
    label: String(doc.label ?? ''),
    type: doc.type as FormCustomElementDef['type'],
    placement,
    targetSection,
    placeholder: typeof doc.placeholder === 'string' ? doc.placeholder : '',
    options: Array.isArray(doc.options) ? doc.options.map((item) => String(item)) : [],
    toggleOnLabel: typeof doc.toggleOnLabel === 'string' ? doc.toggleOnLabel : 'Yes',
    toggleOffLabel: typeof doc.toggleOffLabel === 'string' ? doc.toggleOffLabel : 'No',
    defaultToggleValue: Boolean(doc.defaultToggleValue),
    validation: {
      required: Boolean(val.required),
      minLength: typeof val.minLength === 'number' ? val.minLength : null,
      maxLength: typeof val.maxLength === 'number' ? val.maxLength : null,
      min: typeof val.min === 'number' ? val.min : null,
      max: typeof val.max === 'number' ? val.max : null,
      pattern: typeof val.pattern === 'string' ? val.pattern : '',
      patternMessage: typeof val.patternMessage === 'string' ? val.patternMessage : '',
    },
    order: typeof doc.order === 'number' ? doc.order : 0,
    active: doc.active !== false,
    createdBy: typeof doc.createdBy === 'string' ? doc.createdBy : undefined,
    createdAt: doc.createdAt ? new Date(String(doc.createdAt)).toISOString() : undefined,
    updatedBy: typeof doc.updatedBy === 'string' ? doc.updatedBy : null,
    updatedAt: doc.updatedAt ? new Date(String(doc.updatedAt)).toISOString() : null,
  };
}

export async function getFormCustomSections(
  db: Db,
  formKey?: ConfigurableFormKey,
  options: { includeInactive?: boolean } = {}
): Promise<FormCustomSectionDef[]> {
  const filter: Record<string, unknown> = {};
  if (formKey) filter.formKey = formKey;
  if (!options.includeInactive) filter.active = { $ne: false };

  const docs = await db
    .collection(FORM_CUSTOM_SECTIONS_COLLECTION)
    .find(filter)
    .sort({ formKey: 1, order: 1, createdAt: 1 })
    .toArray();

  return docs.map((doc) => serializeFormCustomSection(doc as Record<string, unknown>));
}

export async function getFormCustomElements(
  db: Db,
  formKey?: ConfigurableFormKey,
  options: { includeInactive?: boolean } = {}
): Promise<FormCustomElementDef[]> {
  const filter: Record<string, unknown> = {};
  if (formKey) filter.formKey = formKey;
  if (!options.includeInactive) filter.active = { $ne: false };

  const docs = await db
    .collection(FORM_CUSTOM_ELEMENTS_COLLECTION)
    .find(filter)
    .sort({ formKey: 1, order: 1, createdAt: 1 })
    .toArray();

  return docs.map((doc) => serializeFormCustomElement(doc as Record<string, unknown>));
}

export async function validateAndSanitizeCustomFields(
  db: Db,
  formKey: ConfigurableFormKey,
  rawCustomFields: unknown,
  options: { enforceRequired: boolean }
): Promise<{ error: string | null; sanitized: CustomFieldsMap }> {
  const elements = await getFormCustomElements(db, formKey, { includeInactive: false });
  const existingPlacementElements = elements.filter((el) => el.placement !== 'section');
  const { error, sanitized } = validateCustomElementValues(
    existingPlacementElements,
    rawCustomFields,
    options
  );
  return { error, sanitized };
}

export async function validateAndSanitizeCustomSections(
  db: Db,
  formKey: ConfigurableFormKey,
  rawCustomSections: unknown,
  options: { enforceRequired: boolean }
): Promise<{ error: string | null; sanitized: CustomSectionsMap }> {
  const [sections, elements] = await Promise.all([
    getFormCustomSections(db, formKey, { includeInactive: false }),
    getFormCustomElements(db, formKey, { includeInactive: false }),
  ]);
  const { error, sanitized } = validateCustomSectionsValues(
    sections,
    elements,
    rawCustomSections,
    options
  );
  return { error, sanitized };
}
