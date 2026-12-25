export const dynamic = 'force-dynamic';

import { ObjectId, type Db } from 'mongodb';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { isAdminEmail } from '@/lib/admin-users';
import { isConfigurableFormKey, type ConfigurableFormKey } from '@/lib/form-field-rules';
import {
  normalizeIncomingCustomSections,
  validateCustomElementValues,
  type CustomSectionEntry,
} from '@/lib/form-custom-elements';
import {
  getFormCustomElements,
  getFormCustomSections,
} from '@/lib/form-custom-elements-server';
import { ASSETS_COLLECTION } from '@/types/unified-asset';

const ENTITY_STORE: Record<
  ConfigurableFormKey,
  { collection: string; keyField: string }
> = {
  employee: { collection: 'employees', keyField: 'empno' },
  tool: { collection: 'tools', keyField: 'assetnumber' },
  asset: { collection: ASSETS_COLLECTION, keyField: 'assetnumber' },
  project: { collection: 'projects', keyField: 'wbs' },
  'non-user': { collection: 'non_users', keyField: '_id' },
  material: { collection: 'materials', keyField: 'code' },
  ppe: { collection: 'ppe-master', keyField: 'ppeId' },
};

function buildRecordFilter(formKey: ConfigurableFormKey, recordId: string) {
  const { keyField } = ENTITY_STORE[formKey];
  const decoded = decodeURIComponent(recordId).trim();
  if (keyField === '_id') {
    return ObjectId.isValid(decoded) ? { _id: new ObjectId(decoded) } : null;
  }
  if (ObjectId.isValid(decoded)) {
    return { $or: [{ [keyField]: decoded }, { _id: new ObjectId(decoded) }] };
  }
  return { [keyField]: decoded };
}

async function loadContext(db: Db, formKeyRaw: string, sectionKeyRaw: string) {
  if (!isConfigurableFormKey(formKeyRaw)) {
    return { error: `Unknown form key: ${formKeyRaw}`, status: 400 as const };
  }
  const [sections, elements] = await Promise.all([
    getFormCustomSections(db, formKeyRaw, { includeInactive: false }),
    getFormCustomElements(db, formKeyRaw, { includeInactive: false }),
  ]);
  const section = sections.find((s) => s.sectionKey === sectionKeyRaw);
  if (!section) {
    return {
      error: `Section "${sectionKeyRaw}" is not configured on ${formKeyRaw}`,
      status: 404 as const,
    };
  }
  const sectionElements = elements.filter(
    (el) => el.placement === 'section' && el.targetSection === section.sectionKey
  );
  return { formKey: formKeyRaw, section, sectionElements };
}

/**
 * Dynamic REST route automatically serving any admin-created custom section
 * for any registered entity:
 *   GET    /api/forms/:formKey/:recordId/sections/:sectionKey
 *   POST   /api/forms/:formKey/:recordId/sections/:sectionKey
 *   PUT    /api/forms/:formKey/:recordId/sections/:sectionKey
 *   DELETE /api/forms/:formKey/:recordId/sections/:sectionKey?entryId=...
 */
export async function GET(
  _request: Request,
  { params }: { params: { formKey: string; recordId: string; sectionKey: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { db } = await connectToDatabase();
    const ctx = await loadContext(db, params.formKey, params.sectionKey);
    if ('error' in ctx) {
      return apiJson({ success: false, error: ctx.error }, { status: ctx.status });
    }

    const filter = buildRecordFilter(ctx.formKey, params.recordId);
    if (!filter) {
      return apiJson({ success: false, error: 'Invalid record identifier' }, { status: 400 });
    }

    const record = await db
      .collection(ENTITY_STORE[ctx.formKey].collection)
      .findOne(filter, { projection: { customSections: 1 } });
    if (!record) {
      return apiJson({ success: false, error: 'Record not found' }, { status: 404 });
    }

    const allSections = normalizeIncomingCustomSections(record.customSections);
    const current =
      allSections[ctx.section.sectionKey] ??
      (ctx.section.mode === 'repeatable' ? [] : {});

    return apiJson({
      success: true,
      data: {
        section: ctx.section,
        elements: ctx.sectionElements,
        value: current,
      },
    });
  } catch (error) {
    console.error('Failed to fetch custom section data:', error);
    return apiJson({ success: false, error: 'Failed to fetch section data' }, { status: 500 });
  }
}

export async function POST(
  request: Request,
  { params }: { params: { formKey: string; recordId: string; sectionKey: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(session.user.email)) {
      return apiJson({ success: false, error: 'Forbidden: admin access required' }, { status: 403 });
    }

    const { db } = await connectToDatabase();
    const ctx = await loadContext(db, params.formKey, params.sectionKey);
    if ('error' in ctx) {
      return apiJson({ success: false, error: ctx.error }, { status: ctx.status });
    }

    const filter = buildRecordFilter(ctx.formKey, params.recordId);
    if (!filter) {
      return apiJson({ success: false, error: 'Invalid record identifier' }, { status: 400 });
    }

    const col = db.collection(ENTITY_STORE[ctx.formKey].collection);
    const record = await col.findOne(filter);
    if (!record) {
      return apiJson({ success: false, error: 'Record not found' }, { status: 404 });
    }

    const body = await request.json();
    const rawValues = body?.values && typeof body.values === 'object' ? body.values : body;
    const check = validateCustomElementValues(ctx.sectionElements, rawValues, {
      enforceRequired: true,
    });
    if (check.error) {
      return apiJson({ success: false, error: check.error }, { status: 400 });
    }

    const fieldPath = `customSections.${ctx.section.sectionKey}`;
    if (ctx.section.mode === 'repeatable') {
      const allSections = normalizeIncomingCustomSections(record.customSections);
      const existingEntries = Array.isArray(allSections[ctx.section.sectionKey])
        ? (allSections[ctx.section.sectionKey] as CustomSectionEntry[])
        : [];
      const newEntry: CustomSectionEntry = {
        id: `${ctx.section.sectionKey}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        values: check.sanitized,
      };
      const nextEntries = [...existingEntries, newEntry];
      await col.updateOne(
        { _id: record._id },
        { $set: { [fieldPath]: nextEntries, updatedAt: new Date() } }
      );
      return apiJson({ success: true, data: newEntry, entries: nextEntries }, { status: 201 });
    }

    await col.updateOne(
      { _id: record._id },
      { $set: { [fieldPath]: check.sanitized, updatedAt: new Date() } }
    );
    return apiJson({ success: true, data: check.sanitized }, { status: 201 });
  } catch (error) {
    console.error('Failed to save custom section entry:', error);
    return apiJson({ success: false, error: 'Failed to save section entry' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: { formKey: string; recordId: string; sectionKey: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(session.user.email)) {
      return apiJson({ success: false, error: 'Forbidden: admin access required' }, { status: 403 });
    }

    const { db } = await connectToDatabase();
    const ctx = await loadContext(db, params.formKey, params.sectionKey);
    if ('error' in ctx) {
      return apiJson({ success: false, error: ctx.error }, { status: ctx.status });
    }

    const filter = buildRecordFilter(ctx.formKey, params.recordId);
    if (!filter) {
      return apiJson({ success: false, error: 'Invalid record identifier' }, { status: 400 });
    }

    const col = db.collection(ENTITY_STORE[ctx.formKey].collection);
    const record = await col.findOne(filter);
    if (!record) {
      return apiJson({ success: false, error: 'Record not found' }, { status: 404 });
    }

    const body = await request.json();
    const fieldPath = `customSections.${ctx.section.sectionKey}`;

    if (ctx.section.mode === 'repeatable') {
      const entryId = String(body?.entryId ?? body?.id ?? '').trim();
      if (!entryId) {
        return apiJson({ success: false, error: 'entryId is required to update an entry' }, { status: 400 });
      }
      const rawValues = body?.values && typeof body.values === 'object' ? body.values : body;
      const check = validateCustomElementValues(ctx.sectionElements, rawValues, {
        enforceRequired: true,
      });
      if (check.error) {
        return apiJson({ success: false, error: check.error }, { status: 400 });
      }

      const allSections = normalizeIncomingCustomSections(record.customSections);
      const existingEntries = Array.isArray(allSections[ctx.section.sectionKey])
        ? (allSections[ctx.section.sectionKey] as CustomSectionEntry[])
        : [];
      const idx = existingEntries.findIndex((entry) => entry.id === entryId);
      if (idx === -1) {
        return apiJson({ success: false, error: 'Section entry not found' }, { status: 404 });
      }

      const nextEntries = existingEntries.map((entry) =>
        entry.id === entryId ? { id: entryId, values: check.sanitized } : entry
      );
      await col.updateOne(
        { _id: record._id },
        { $set: { [fieldPath]: nextEntries, updatedAt: new Date() } }
      );
      return apiJson({ success: true, data: nextEntries[idx], entries: nextEntries });
    }

    const rawValues = body?.values && typeof body.values === 'object' ? body.values : body;
    const check = validateCustomElementValues(ctx.sectionElements, rawValues, {
      enforceRequired: false,
    });
    if (check.error) {
      return apiJson({ success: false, error: check.error }, { status: 400 });
    }

    await col.updateOne(
      { _id: record._id },
      { $set: { [fieldPath]: check.sanitized, updatedAt: new Date() } }
    );
    return apiJson({ success: true, data: check.sanitized });
  } catch (error) {
    console.error('Failed to update custom section data:', error);
    return apiJson({ success: false, error: 'Failed to update section data' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { formKey: string; recordId: string; sectionKey: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(session.user.email)) {
      return apiJson({ success: false, error: 'Forbidden: admin access required' }, { status: 403 });
    }

    const { db } = await connectToDatabase();
    const ctx = await loadContext(db, params.formKey, params.sectionKey);
    if ('error' in ctx) {
      return apiJson({ success: false, error: ctx.error }, { status: ctx.status });
    }

    const filter = buildRecordFilter(ctx.formKey, params.recordId);
    if (!filter) {
      return apiJson({ success: false, error: 'Invalid record identifier' }, { status: 400 });
    }

    const col = db.collection(ENTITY_STORE[ctx.formKey].collection);
    const record = await col.findOne(filter);
    if (!record) {
      return apiJson({ success: false, error: 'Record not found' }, { status: 404 });
    }

    const url = new URL(request.url);
    const entryId = url.searchParams.get('entryId')?.trim();
    const fieldPath = `customSections.${ctx.section.sectionKey}`;

    if (ctx.section.mode === 'repeatable') {
      if (!entryId) {
        return apiJson({ success: false, error: 'entryId query parameter is required' }, { status: 400 });
      }
      const allSections = normalizeIncomingCustomSections(record.customSections);
      const existingEntries = Array.isArray(allSections[ctx.section.sectionKey])
        ? (allSections[ctx.section.sectionKey] as CustomSectionEntry[])
        : [];
      const nextEntries = existingEntries.filter((entry) => entry.id !== entryId);
      await col.updateOne(
        { _id: record._id },
        { $set: { [fieldPath]: nextEntries, updatedAt: new Date() } }
      );
      return apiJson({ success: true, entries: nextEntries });
    }

    await col.updateOne(
      { _id: record._id },
      { $set: { [fieldPath]: {}, updatedAt: new Date() } }
    );
    return apiJson({ success: true });
  } catch (error) {
    console.error('Failed to delete custom section entry:', error);
    return apiJson({ success: false, error: 'Failed to delete section entry' }, { status: 500 });
  }
}
