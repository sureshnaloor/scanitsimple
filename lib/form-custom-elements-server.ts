import type { Db } from 'mongodb';
import type { ConfigurableFormKey } from '@/lib/form-field-rules';
import {
  validateCustomElementValues,
  type CustomFieldsMap,
  type FormCustomElementDef,
} from '@/lib/form-custom-elements';

export const FORM_CUSTOM_ELEMENTS_COLLECTION = 'formcustomelements';

export function serializeFormCustomElement(
  doc: Record<string, unknown>
): FormCustomElementDef {
  const val =
    doc.validation && typeof doc.validation === 'object'
      ? (doc.validation as Record<string, unknown>)
      : {};
  return {
    _id: String(doc._id),
    formKey: doc.formKey as ConfigurableFormKey,
    key: String(doc.key ?? ''),
    label: String(doc.label ?? ''),
    type: doc.type as FormCustomElementDef['type'],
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
  const { error, sanitized } = validateCustomElementValues(
    elements,
    rawCustomFields,
    options
  );
  return { error, sanitized };
}
