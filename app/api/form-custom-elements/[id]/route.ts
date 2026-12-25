export const dynamic = 'force-dynamic';

import { ObjectId } from 'mongodb';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { isAdminEmail } from '@/lib/admin-users';
import { validateAndNormalizeElementDefinition } from '@/lib/form-custom-elements';
import {
  FORM_CUSTOM_ELEMENTS_COLLECTION,
  serializeFormCustomElement,
} from '@/lib/form-custom-elements-server';

export async function PUT(
  request: Request,
  { params }: { params: { id: string } }
) {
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
        { success: false, error: 'Forbidden: only admin users can update form elements' },
        { status: 403 }
      );
    }

    let objectId: ObjectId;
    try {
      objectId = new ObjectId(params.id);
    } catch {
      return apiJson({ success: false, error: 'Invalid element ID' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const collection = db.collection(FORM_CUSTOM_ELEMENTS_COLLECTION);
    const existing = await collection.findOne({ _id: objectId });
    if (!existing) {
      return apiJson({ success: false, error: 'Form element not found' }, { status: 404 });
    }

    const body = await request.json();
    // Preserve immutable formKey & key on edit so stored record values stay linked.
    const mergedInput: Record<string, unknown> = {
      ...(body && typeof body === 'object' ? (body as Record<string, unknown>) : {}),
      formKey: existing.formKey,
      key: existing.key,
    };

    const { data, error } = validateAndNormalizeElementDefinition(mergedInput);
    if (error || !data) {
      return apiJson({ success: false, error: error || 'Invalid element definition' }, { status: 400 });
    }

    const updated = await collection.findOneAndUpdate(
      { _id: objectId },
      {
        $set: {
          label: data.label,
          type: data.type,
          placement: data.placement,
          targetSection: data.targetSection,
          placeholder: data.placeholder,
          options: data.options,
          toggleOnLabel: data.toggleOnLabel,
          toggleOffLabel: data.toggleOffLabel,
          defaultToggleValue: data.defaultToggleValue,
          validation: data.validation,
          order: data.order,
          active: data.active,
          updatedBy: session.user.email,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return apiJson({ success: false, error: 'Form element not found' }, { status: 404 });
    }

    return apiJson({
      success: true,
      data: serializeFormCustomElement(updated as Record<string, unknown>),
      message: 'Form element updated successfully',
    });
  } catch (error) {
    console.error('Failed to update form custom element:', error);
    return apiJson(
      { success: false, error: 'Failed to update form custom element' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } }
) {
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
        { success: false, error: 'Forbidden: only admin users can delete form elements' },
        { status: 403 }
      );
    }

    let objectId: ObjectId;
    try {
      objectId = new ObjectId(params.id);
    } catch {
      return apiJson({ success: false, error: 'Invalid element ID' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const result = await db.collection(FORM_CUSTOM_ELEMENTS_COLLECTION).deleteOne({ _id: objectId });
    if (result.deletedCount === 0) {
      return apiJson({ success: false, error: 'Form element not found' }, { status: 404 });
    }

    return apiJson({ success: true, message: 'Form element deleted successfully' });
  } catch (error) {
    console.error('Failed to delete form custom element:', error);
    return apiJson(
      { success: false, error: 'Failed to delete form custom element' },
      { status: 500 }
    );
  }
}
