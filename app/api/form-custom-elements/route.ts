export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { isAdminEmail } from '@/lib/admin-users';
import { isConfigurableFormKey } from '@/lib/form-field-rules';
import { validateAndNormalizeElementDefinition } from '@/lib/form-custom-elements';
import {
  FORM_CUSTOM_ELEMENTS_COLLECTION,
  getFormCustomElements,
  serializeFormCustomElement,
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
    const elements = await getFormCustomElements(
      db,
      formKeyParam ? (formKeyParam as Parameters<typeof getFormCustomElements>[1]) : undefined,
      { includeInactive }
    );

    return apiJson({ success: true, data: elements });
  } catch (error) {
    console.error('Failed to fetch form custom elements:', error);
    return apiJson(
      { success: false, error: 'Failed to fetch form custom elements' },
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
        { success: false, error: 'Forbidden: only admin users can add form elements' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { data, error } = validateAndNormalizeElementDefinition(
      body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
    );
    if (error || !data) {
      return apiJson({ success: false, error: error || 'Invalid element definition' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const collection = db.collection(FORM_CUSTOM_ELEMENTS_COLLECTION);

    const existing = await collection.findOne({
      formKey: data.formKey,
      placement: data.placement,
      targetSection: data.targetSection,
      key: data.key,
    });
    if (existing) {
      return apiJson(
        { success: false, error: `An element with key "${data.key}" already exists in this section` },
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
        data: created ? serializeFormCustomElement(created as Record<string, unknown>) : null,
        message: 'Form element added successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Failed to create form custom element:', error);
    return apiJson(
      { success: false, error: 'Failed to create form custom element' },
      { status: 500 }
    );
  }
}
