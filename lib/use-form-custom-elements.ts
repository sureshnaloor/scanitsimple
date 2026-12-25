'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ConfigurableFormKey } from '@/lib/form-field-rules';
import {
  validateCustomElementValues,
  type CustomFieldsMap,
  type FormCustomElementDef,
} from '@/lib/form-custom-elements';

const ELEMENTS_UPDATED_EVENT = 'scanitsimple:form-custom-elements-updated';

const elementsCache = new Map<ConfigurableFormKey, FormCustomElementDef[]>();

export function notifyFormCustomElementsUpdated(formKey: ConfigurableFormKey) {
  elementsCache.delete(formKey);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(ELEMENTS_UPDATED_EVENT, { detail: { formKey } })
    );
  }
}

export function useFormCustomElements(formKey: ConfigurableFormKey) {
  const [elements, setElements] = useState<FormCustomElementDef[]>(
    () => elementsCache.get(formKey) ?? []
  );
  const [loading, setLoading] = useState<boolean>(() => !elementsCache.has(formKey));

  const fetchElements = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const res = await fetch(
          `/api/form-custom-elements?formKey=${encodeURIComponent(formKey)}`,
          { signal }
        );
        if (!res.ok) return;
        const json = await res.json();
        if (json?.success && Array.isArray(json.data)) {
          elementsCache.set(formKey, json.data);
          setElements(json.data);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error(`Failed to load additional form elements for ${formKey}:`, err);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [formKey]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchElements(controller.signal);

    const handleUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ formKey: ConfigurableFormKey }>;
      if (custom.detail?.formKey === formKey) {
        void fetchElements();
      }
    };

    window.addEventListener(ELEMENTS_UPDATED_EVENT, handleUpdated);
    return () => {
      controller.abort();
      window.removeEventListener(ELEMENTS_UPDATED_EVENT, handleUpdated);
    };
  }, [formKey, fetchElements]);

  const validateValues = useCallback(
    (values: CustomFieldsMap | undefined, enforceRequired: boolean) =>
      validateCustomElementValues(elements, values, { enforceRequired }),
    [elements]
  );

  return {
    elements,
    loading,
    validateValues,
    reload: () => void fetchElements(),
  };
}
