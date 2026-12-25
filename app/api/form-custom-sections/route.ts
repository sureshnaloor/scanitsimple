export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { isAdminEmail } from '@/lib/admin-users';
import { isConfigurableFormKey, type ConfigurableFormKey } from '@/lib/form-field-rules';
import { validateAndNormalizeSectionDefinition } from '@/lib/form-custom-elements';
import {
  FORM_CUSTOM_SECTIONS_COLLECTION,
  getFormCustomSections,
  serializeFormCustomSection,
} from '@/lib/form-custom-elements-server';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const formKeyParam = url.searchParams.get('formKey')?.trim();
    const includeInactive = url.searchParams.get('includeInactive') === 'true';

    if (formKeyParam && !isConfigurableFormKey(formKeyParam)) {
      return apiJson(
        { success: false, error: `Unknown form key: ${formKeyParam}` },
        { status: 400 }
      );
    }

    const { db } = await connectToDatabase();
    const sections = await getFormCustomSections(
      db,
      formKeyParam ? (formKeyParam as ConfigurableFormKey) : undefined,
      { includeInactive }
    );

    return apiJson({ success: true, data: sections });
  } catch (error) {
    console.error('Failed to fetch form custom sections:', error);
    return apiJson(
      { success: false, error: 'Failed to fetch form custom sections' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson(
        { success: false, error: 'Unauthorized: sign in before using this feature' },
        { status: 401 }
      );
    }
    if (!isAdminEmail(session.user.email)) {
      return apiJson(
        { success: false, error: 'Forbidden: only admin users can create form sections' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { data, error } = validateAndNormalizeSectionDefinition(
      body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
    );
    if (error || !data) {
      return apiJson(
        { success: false, error: error || 'Invalid section definition' },
        { status: 400 }
      );
    }

    const { db } = await connectToDatabase();
    const collection = db.collection(FORM_CUSTOM_SECTIONS_COLLECTION);

    const existing = await collection.findOne({
      formKey: data.formKey,
      sectionKey: data.sectionKey,
    });
    if (existing) {
      return apiJson(
        { success: false, error: `A section named "${data.label}" (${data.sectionKey}) already exists on this form` },
        { status: 409 }
      );
    }

    const count = await collection.countDocuments({ formKey: data.formKey });
    const now = new Date();
    const doc = {
      ...data,
      order: data.order || count + 1,
      createdBy: session.user.email,
      createdAt: now,
      updatedBy: null as string | null,
      updatedAt: null as Date | null,
    };

    const result = await collection.insertOne(doc);
    const created = await collection.findOne({ _id: result.insertedId });

    return apiJson(
      {
        success: true,
        data: created ? serializeFormCustomSection(created as Record<string, unknown>) : null,
        message: 'Custom section created successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Failed to create form custom section:', error);
    return apiJson(
      { success: false, error: 'Failed to create form custom section' },
      { status: 500 }
    );
  }
}
