import type { Db } from 'mongodb';
import {
  CONFIGURABLE_FORMS,
  findMissingRequiredFields,
  normalizeRequiredFieldKeys,
  type ConfigurableFormKey,
} from '@/lib/form-field-rules';

export const FORM_FIELD_RULES_COLLECTION = 'formfieldrules';

export interface FormFieldRuleRecord {
  formKey: ConfigurableFormKey;
  requiredFields: string[];
  updatedAt: Date | null;
  updatedBy: string | null;
}

export async function getEffectiveFormFieldRule(
  db: Db,
  formKey: ConfigurableFormKey
): Promise<FormFieldRuleRecord> {
  const doc = await db.collection(FORM_FIELD_RULES_COLLECTION).findOne({ formKey });
  return {
    formKey,
    requiredFields: normalizeRequiredFieldKeys(formKey, doc?.requiredFields),
    updatedAt: doc?.updatedAt ? new Date(doc.updatedAt) : null,
    updatedBy: typeof doc?.updatedBy === 'string' ? doc.updatedBy : null,
  };
}

export async function getAllEffectiveFormFieldRules(db: Db): Promise<FormFieldRuleRecord[]> {
  const docs = await db.collection(FORM_FIELD_RULES_COLLECTION).find({}).toArray();
  const byKey = new Map(docs.map((doc) => [String(doc.formKey), doc]));

  return CONFIGURABLE_FORMS.map((form) => {
    const doc = byKey.get(form.key);
    return {
      formKey: form.key,
      requiredFields: normalizeRequiredFieldKeys(form.key, doc?.requiredFields),
      updatedAt: doc?.updatedAt ? new Date(doc.updatedAt) : null,
      updatedBy: typeof doc?.updatedBy === 'string' ? doc.updatedBy : null,
    };
  });
}

export async function saveFormFieldRule(
  db: Db,
  formKey: ConfigurableFormKey,
  requiredFields: unknown,
  updatedBy: string
): Promise<FormFieldRuleRecord> {
  const normalized = normalizeRequiredFieldKeys(formKey, requiredFields);
  const now = new Date();

  await db.collection(FORM_FIELD_RULES_COLLECTION).updateOne(
    { formKey },
    {
      $set: {
        formKey,
        requiredFields: normalized,
        updatedBy,
        updatedAt: now,
      },
      $setOnInsert: {
        createdAt: now,
      },
    },
    { upsert: true }
  );

  return {
    formKey,
    requiredFields: normalized,
    updatedAt: now,
    updatedBy,
  };
}

/**
 * Create-only server validation for admin-configured mandatory fields.
 * Returns a user-facing error string if any required field is empty, or null if valid.
 */
export async function validateRequiredFieldsForCreate(
  db: Db,
  formKey: ConfigurableFormKey,
  values: Record<string, unknown>
): Promise<string | null> {
  const rule = await getEffectiveFormFieldRule(db, formKey);
  const missing = findMissingRequiredFields(formKey, rule.requiredFields, values);
  if (missing.length === 0) return null;

  const labels = missing.map((field) => field.label).join(', ');
  return `Missing mandatory field${missing.length === 1 ? '' : 's'}: ${labels}`;
}
