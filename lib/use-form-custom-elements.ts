'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ConfigurableFormKey } from '@/lib/form-field-rules';
import {
  validateCustomElementValues,
  validateCustomSectionsValues,
  type CustomFieldsMap,
  type CustomSectionsMap,
  type FormCustomElementDef,
  type FormCustomSectionDef,
} from '@/lib/form-custom-elements';

const ELEMENTS_UPDATED_EVENT = 'scanitsimple:form-custom-elements-updated';

interface CachedFormExtensions {
  elements: FormCustomElementDef[];
  sections: FormCustomSectionDef[];
}

const extensionsCache = new Map<ConfigurableFormKey, CachedFormExtensions>();

export function notifyFormCustomElementsUpdated(formKey: ConfigurableFormKey) {
  extensionsCache.delete(formKey);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(ELEMENTS_UPDATED_EVENT, { detail: { formKey } })
    );
  }
}

export function useFormCustomElements(formKey: ConfigurableFormKey) {
  const [elements, setElements] = useState<FormCustomElementDef[]>(
    () => extensionsCache.get(formKey)?.elements ?? []
  );
  const [sections, setSections] = useState<FormCustomSectionDef[]>(
    () => extensionsCache.get(formKey)?.sections ?? []
  );
  const [loading, setLoading] = useState<boolean>(() => !extensionsCache.has(formKey));

  const fetchAll = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const [elRes, secRes] = await Promise.all([
          fetch(`/api/form-custom-elements?formKey=${encodeURIComponent(formKey)}`, { signal }),
          fetch(`/api/form-custom-sections?formKey=${encodeURIComponent(formKey)}`, { signal }),
        ]);

        const [elJson, secJson] = await Promise.all([
          elRes.ok ? elRes.json() : { success: false },
          secRes.ok ? secRes.json() : { success: false },
        ]);

        if (signal?.aborted) return;

        const nextElements: FormCustomElementDef[] =
          elJson?.success && Array.isArray(elJson.data) ? elJson.data : [];
        const nextSections: FormCustomSectionDef[] =
          secJson?.success && Array.isArray(secJson.data) ? secJson.data : [];

        extensionsCache.set(formKey, { elements: nextElements, sections: nextSections });
        setElements(nextElements);
        setSections(nextSections);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error(`Failed to load custom sections/elements for ${formKey}:`, err);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [formKey]
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchAll(controller.signal);

    const handleUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ formKey: ConfigurableFormKey }>;
      if (custom.detail?.formKey === formKey) {
        void fetchAll();
      }
    };

    window.addEventListener(ELEMENTS_UPDATED_EVENT, handleUpdated);
    return () => {
      controller.abort();
      window.removeEventListener(ELEMENTS_UPDATED_EVENT, handleUpdated);
    };
  }, [formKey, fetchAll]);

  const existingElements = useMemo(
    () => elements.filter((el) => el.active && el.placement !== 'section'),
    [elements]
  );

  const activeSections = useMemo(
    () => sections.filter((s) => s.active),
    [sections]
  );

  const getElementsForBuiltInSection = useCallback(
    (builtInSectionId: string) =>
      existingElements.filter((el) => el.targetSection === builtInSectionId),
    [existingElements]
  );

  const getElementsForCustomSection = useCallback(
    (sectionKey: string) =>
      elements.filter(
        (el) => el.active && el.placement === 'section' && el.targetSection === sectionKey
      ),
    [elements]
  );

  const validateValues = useCallback(
    (values: CustomFieldsMap | undefined, enforceRequired: boolean) =>
      validateCustomElementValues(existingElements, values, { enforceRequired }),
    [existingElements]
  );

  const validateSections = useCallback(
    (sectionValues: CustomSectionsMap | undefined, enforceRequired: boolean) =>
      validateCustomSectionsValues(activeSections, elements, sectionValues, {
        enforceRequired,
      }),
    [activeSections, elements]
  );

  return {
    elements,
    existingElements,
    sections: activeSections,
    loading,
    getElementsForBuiltInSection,
    getElementsForCustomSection,
    validateValues,
    validateSections,
    reload: () => void fetchAll(),
  };
}
