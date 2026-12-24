'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  findMissingRequiredFields,
  getLockedRequiredFieldKeys,
  normalizeRequiredFieldKeys,
  type ConfigurableFieldDef,
  type ConfigurableFormKey,
} from '@/lib/form-field-rules';

const RULES_UPDATED_EVENT = 'scanitsimple:form-field-rules-updated';

const rulesCache = new Map<ConfigurableFormKey, string[]>();

export function notifyFormFieldRulesUpdated(
  formKey: ConfigurableFormKey,
  requiredFields: string[]
) {
  const normalized = normalizeRequiredFieldKeys(formKey, requiredFields);
  rulesCache.set(formKey, normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(RULES_UPDATED_EVENT, {
        detail: { formKey, requiredFields: normalized },
      })
    );
  }
}

export function useFormFieldRules(formKey: ConfigurableFormKey) {
  const [requiredFields, setRequiredFields] = useState<string[]>(() => {
    return rulesCache.get(formKey) ?? getLockedRequiredFieldKeys(formKey);
  });
  const [loading, setLoading] = useState<boolean>(() => !rulesCache.has(formKey));

  const fetchRules = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await fetch(`/api/form-field-rules?formKey=${encodeURIComponent(formKey)}`, {
          signal,
        });
        if (!res.ok) return;
        const json = await res.json();
        if (json?.success && Array.isArray(json.data?.requiredFields)) {
          const normalized = normalizeRequiredFieldKeys(formKey, json.data.requiredFields);
          rulesCache.set(formKey, normalized);
          setRequiredFields(normalized);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error(`Failed to load mandatory field rules for ${formKey}:`, err);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [formKey]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchRules(controller.signal);

    const handleUpdated = (event: Event) => {
      const custom = event as CustomEvent<{
        formKey: ConfigurableFormKey;
        requiredFields: string[];
      }>;
      if (custom.detail?.formKey === formKey) {
        setRequiredFields(custom.detail.requiredFields);
      }
    };

    window.addEventListener(RULES_UPDATED_EVENT, handleUpdated);
    return () => {
      controller.abort();
      window.removeEventListener(RULES_UPDATED_EVENT, handleUpdated);
    };
  }, [formKey, fetchRules]);

  const requiredSet = useMemo(() => new Set(requiredFields), [requiredFields]);

  const isRequired = useCallback(
    (fieldKey: string) => requiredSet.has(fieldKey),
    [requiredSet]
  );

  const getMissingFields = useCallback(
    (values: Record<string, unknown>): ConfigurableFieldDef[] =>
      findMissingRequiredFields(formKey, requiredSet, values),
    [formKey, requiredSet]
  );

  return {
    requiredFields,
    requiredSet,
    loading,
    isRequired,
    getMissingFields,
    reload: () => void fetchRules(),
  };
}
