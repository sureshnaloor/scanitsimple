import { isConfigurableFormKey, type ConfigurableFormKey } from '@/lib/form-field-rules';

export type CustomElementType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'email'
  | 'tel'
  | 'select'
  | 'radio'
  | 'toggle';

export interface CustomElementValidation {
  required?: boolean;
  minLength?: number | null;
  maxLength?: number | null;
  min?: number | null;
  max?: number | null;
  pattern?: string;
  patternMessage?: string;
}

export interface FormCustomElementDef {
  _id: string;
  formKey: ConfigurableFormKey;
  key: string;
  label: string;
  type: CustomElementType;
  placeholder?: string;
  options: string[];
  toggleOnLabel?: string;
  toggleOffLabel?: string;
  defaultToggleValue?: boolean;
  validation: CustomElementValidation;
  order: number;
  active: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string | null;
  updatedAt?: string | null;
}

export type CustomFieldValue = string | number | boolean;
export type CustomFieldsMap = Record<string, CustomFieldValue>;

export const CUSTOM_ELEMENT_TYPES: Array<{
  value: CustomElementType;
  label: string;
  hint: string;
}> = [
  { value: 'text', label: 'Text (Single Line)', hint: 'Short free-text input' },
  { value: 'textarea', label: 'Text Area (Multi Line)', hint: 'Longer notes or paragraphs' },
  { value: 'number', label: 'Number', hint: 'Numeric value with optional min/max' },
  { value: 'date', label: 'Date', hint: 'Calendar date picker' },
  { value: 'email', label: 'Email', hint: 'Email address with format check' },
  { value: 'tel', label: 'Phone / Tel', hint: 'Telephone or mobile number' },
  { value: 'select', label: 'Select Dropdown', hint: 'Single choice from a dropdown list' },
  { value: 'radio', label: 'Radio Buttons', hint: 'Visible mutually exclusive choices' },
  { value: 'toggle', label: 'Toggle Switch', hint: 'On / Off switch with custom labels' },
];

const VALID_TYPES = new Set<CustomElementType>(CUSTOM_ELEMENT_TYPES.map((t) => t.value));

export function isCustomElementType(value: string): value is CustomElementType {
  return VALID_TYPES.has(value as CustomElementType);
}

export function elementTypeLabel(type: CustomElementType): string {
  return CUSTOM_ELEMENT_TYPES.find((item) => item.value === type)?.label ?? type;
}

export function elementKeyFromLabel(label: string): string {
  const slug = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug || 'custom_field';
}

export function parseOptionsInput(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(raw.map((item) => String(item ?? '').trim()).filter(Boolean))
    );
  }
  if (typeof raw === 'string') {
    return Array.from(
      new Set(
        raw
          .split(/[\n,]+/)
          .map((item) => item.trim())
          .filter(Boolean)
      )
    );
  }
  return [];
}

function parseOptionalNum(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export interface NormalizedElementPayload {
  formKey: ConfigurableFormKey;
  key: string;
  label: string;
  type: CustomElementType;
  placeholder: string;
  options: string[];
  toggleOnLabel: string;
  toggleOffLabel: string;
  defaultToggleValue: boolean;
  validation: CustomElementValidation;
  order: number;
  active: boolean;
}

export function validateAndNormalizeElementDefinition(
  input: Record<string, unknown>
): { data?: NormalizedElementPayload; error?: string } {
  const formKeyRaw = String(input?.formKey ?? '').trim();
  if (!isConfigurableFormKey(formKeyRaw)) {
    return { error: `Unknown form key: ${formKeyRaw || '(empty)'}` };
  }

  const label = String(input?.label ?? '').trim();
  if (!label) {
    return { error: 'Field name / label is required' };
  }
  if (label.length > 80) {
    return { error: 'Field name must be 80 characters or fewer' };
  }

  const typeRaw = String(input?.type ?? '').trim();
  if (!isCustomElementType(typeRaw)) {
    return { error: `Invalid field type: ${typeRaw || '(empty)'}` };
  }

  const keyRaw = String(input?.key ?? '').trim();
  const key = keyRaw ? elementKeyFromLabel(keyRaw) : elementKeyFromLabel(label);

  const options =
    typeRaw === 'select' || typeRaw === 'radio'
      ? parseOptionsInput(input?.options)
      : [];

  if (typeRaw === 'select' && options.length < 1) {
    return { error: 'Select dropdown fields require at least 1 option value' };
  }
  if (typeRaw === 'radio' && options.length < 2) {
    return { error: 'Radio button fields require at least 2 option values' };
  }

  const toggleOnLabel =
    typeRaw === 'toggle' ? String(input?.toggleOnLabel ?? '').trim() || 'Yes' : '';
  const toggleOffLabel =
    typeRaw === 'toggle' ? String(input?.toggleOffLabel ?? '').trim() || 'No' : '';
  const defaultToggleValue = typeRaw === 'toggle' ? Boolean(input?.defaultToggleValue) : false;

  const rawVal =
    input?.validation && typeof input.validation === 'object'
      ? (input.validation as Record<string, unknown>)
      : {};

  const isTextLike =
    typeRaw === 'text' || typeRaw === 'textarea' || typeRaw === 'email' || typeRaw === 'tel';
  const minLength = isTextLike ? parseOptionalNum(rawVal.minLength) : null;
  const maxLength = isTextLike ? parseOptionalNum(rawVal.maxLength) : null;
  if (minLength !== null && minLength < 0) {
    return { error: 'Minimum length cannot be negative' };
  }
  if (maxLength !== null && maxLength < 1) {
    return { error: 'Maximum length must be at least 1' };
  }
  if (minLength !== null && maxLength !== null && minLength > maxLength) {
    return { error: 'Minimum length cannot exceed maximum length' };
  }

  const min = typeRaw === 'number' ? parseOptionalNum(rawVal.min) : null;
  const max = typeRaw === 'number' ? parseOptionalNum(rawVal.max) : null;
  if (min !== null && max !== null && min > max) {
    return { error: 'Minimum value cannot exceed maximum value' };
  }

  const pattern = isTextLike ? String(rawVal.pattern ?? '').trim() : '';
  if (pattern) {
    try {
      new RegExp(pattern);
    } catch {
      return { error: 'Validation regex pattern is invalid' };
    }
  }
  const patternMessage = isTextLike ? String(rawVal.patternMessage ?? '').trim() : '';

  const orderNum = parseOptionalNum(input?.order);
  const order = orderNum !== null ? Math.max(0, Math.floor(orderNum)) : 0;

  return {
    data: {
      formKey: formKeyRaw,
      key,
      label,
      type: typeRaw,
      placeholder: String(input?.placeholder ?? '').trim(),
      options,
      toggleOnLabel,
      toggleOffLabel,
      defaultToggleValue,
      validation: {
        required: Boolean(rawVal.required),
        minLength,
        maxLength,
        min,
        max,
        pattern,
        patternMessage,
      },
      order,
      active: input?.active === undefined ? true : Boolean(input.active),
    },
  };
}

export function defaultCustomFieldValues(elements: FormCustomElementDef[]): CustomFieldsMap {
  const defaults: CustomFieldsMap = {};
  for (const el of elements) {
    if (!el.active) continue;
    if (el.type === 'toggle') {
      defaults[el.key] = Boolean(el.defaultToggleValue);
    }
  }
  return defaults;
}

export function normalizeIncomingCustomFields(raw: unknown): CustomFieldsMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: CustomFieldsMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      result[k] = v;
    }
  }
  return result;
}

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCustomElementValues(
  elements: FormCustomElementDef[],
  rawValues: unknown,
  options: { enforceRequired: boolean }
): {
  error: string | null;
  fieldErrors: Record<string, string>;
  sanitized: CustomFieldsMap;
} {
  const input = normalizeIncomingCustomFields(rawValues);
  const fieldErrors: Record<string, string> = {};
  const sanitized: CustomFieldsMap = {};
  const activeElements = elements.filter((el) => el.active);
  const knownKeys = new Set(activeElements.map((el) => el.key));

  // Preserve any previously stored custom field values whose definitions were removed/deactivated
  for (const [key, value] of Object.entries(input)) {
    if (!knownKeys.has(key)) {
      sanitized[key] = value;
    }
  }

  for (const el of activeElements) {
    const val = el.validation ?? {};
    const rawVal = input[el.key];

    if (el.type === 'toggle') {
      const boolVal =
        typeof rawVal === 'boolean'
          ? rawVal
          : rawVal === 'true'
            ? true
            : rawVal === 'false'
              ? false
              : Boolean(el.defaultToggleValue);
      sanitized[el.key] = boolVal;
      if (options.enforceRequired && val.required && !boolVal) {
        fieldErrors[el.key] = `${el.label} must be set to ${el.toggleOnLabel || 'Yes'}`;
      }
      continue;
    }

    if (el.type === 'number') {
      const str = rawVal === undefined ? '' : String(rawVal).trim();
      if (!str) {
        if (options.enforceRequired && val.required) {
          fieldErrors[el.key] = `${el.label} is required`;
        }
        continue;
      }
      const num = Number(str);
      if (!Number.isFinite(num)) {
        fieldErrors[el.key] = `${el.label} must be a valid number`;
        continue;
      }
      if (val.min !== null && val.min !== undefined && num < val.min) {
        fieldErrors[el.key] = `${el.label} must be at least ${val.min}`;
        continue;
      }
      if (val.max !== null && val.max !== undefined && num > val.max) {
        fieldErrors[el.key] = `${el.label} must be at most ${val.max}`;
        continue;
      }
      sanitized[el.key] = num;
      continue;
    }

    const strVal = rawVal === undefined ? '' : String(rawVal).trim();
    if (!strVal) {
      if (options.enforceRequired && val.required) {
        fieldErrors[el.key] = `${el.label} is required`;
      }
      continue;
    }

    if (el.type === 'select' || el.type === 'radio') {
      if (el.options.length > 0 && !el.options.includes(strVal)) {
        fieldErrors[el.key] = `${el.label} has an invalid selection`;
        continue;
      }
      sanitized[el.key] = strVal;
      continue;
    }

    if (el.type === 'email' && !SIMPLE_EMAIL_RE.test(strVal)) {
      fieldErrors[el.key] = `${el.label} must be a valid email address`;
      continue;
    }

    if (val.minLength !== null && val.minLength !== undefined && strVal.length < val.minLength) {
      fieldErrors[el.key] = `${el.label} must be at least ${val.minLength} characters`;
      continue;
    }
    if (val.maxLength !== null && val.maxLength !== undefined && strVal.length > val.maxLength) {
      fieldErrors[el.key] = `${el.label} must be at most ${val.maxLength} characters`;
      continue;
    }
    if (val.pattern) {
      try {
        const re = new RegExp(val.pattern);
        if (!re.test(strVal)) {
          fieldErrors[el.key] = val.patternMessage || `${el.label} does not match the required format`;
          continue;
        }
      } catch {
        // Ignore invalid stored regex
      }
    }

    sanitized[el.key] = strVal;
  }

  const messages = Object.values(fieldErrors);
  return {
    error: messages.length > 0 ? messages.join('; ') : null,
    fieldErrors,
    sanitized,
  };
}
