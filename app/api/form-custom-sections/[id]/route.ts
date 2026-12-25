export const dynamic = 'force-dynamic';

import { ObjectId } from 'mongodb';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { isAdminEmail } from '@/lib/admin-users';
import { validateAndNormalizeSectionDefinition } from '@/lib/form-custom-elements';
import {
  FORM_CUSTOM_ELEMENTS_COLLECTION,
  FORM_CUSTOM_SECTIONS_COLLECTION,
  serializeFormCustomSection,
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
        { success: false, error: 'Forbidden: only admin users can update form sections' },
        { status: 403 }
      );
    }

    let objectId: ObjectId;
    try {
      objectId = new ObjectId(params.id);
    } catch {
      return apiJson({ success: false, error: 'Invalid section ID' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const collection = db.collection(FORM_CUSTOM_SECTIONS_COLLECTION);
    const existing = await collection.findOne({ _id: objectId });
    if (!existing) {
      return apiJson({ success: false, error: 'Custom section not found' }, { status: 404 });
    }

    const body = await request.json();
    const merged: Record<string, unknown> = {
      ...(body && typeof body === 'object' ? (body as Record<string, unknown>) : {}),
      formKey: existing.formKey,
      sectionKey: existing.sectionKey,
    };

    const { data, error } = validateAndNormalizeSectionDefinition(merged);
    if (error || !data) {
      return apiJson(
        { success: false, error: error || 'Invalid section definition' },
        { status: 400 }
      );
    }

    const updated = await collection.findOneAndUpdate(
      { _id: objectId },
      {
        $set: {
          label: data.label,
          description: data.description,
          mode: data.mode,
          order: data.order,
          active: data.active,
          updatedBy: session.user.email,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );

    if (!updated) {
      return apiJson({ success: false, error: 'Custom section not found' }, { status: 404 });
    }

    return apiJson({
      success: true,
      data: serializeFormCustomSection(updated as Record<string, unknown>),
      message: 'Custom section updated successfully',
    });
  } catch (error) {
    console.error('Failed to update form custom section:', error);
    return apiJson(
      { success: false, error: 'Failed to update form custom section' },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
        { success: false, error: 'Forbidden: only admin users can delete form sections' },
        { status: 403 }
      );
    }

    let objectId: ObjectId;
    try {
      objectId = new ObjectId(params.id);
    } catch {
      return apiJson({ success: false, error: 'Invalid section ID' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const sectionsCol = db.collection(FORM_CUSTOM_SECTIONS_COLLECTION);
    const existing = await sectionsCol.findOne({ _id: objectId });
    if (!existing) {
      return apiJson({ success: false, error: 'Custom section not found' }, { status: 404 });
    }

    const url = new URL(request.url);
    const cascade = url.searchParams.get('cascade') === 'true';

    const elementsCol = db.collection(FORM_CUSTOM_ELEMENTS_COLLECTION);
    const linkedCount = await elementsCol.countDocuments({
      formKey: existing.formKey,
      placement: 'section',
      targetSection: existing.sectionKey,
    });

    if (linkedCount > 0 && !cascade) {
      return apiJson(
        {
          success: false,
          error: `This section contains ${linkedCount} element(s). Delete with cascade=true to remove the section and its elements.`,
        },
        { status: 409 }
      );
    }

    if (linkedCount > 0 && cascade) {
      await elementsCol.deleteMany({
        formKey: existing.formKey,
        placement: 'section',
        targetSection: existing.sectionKey,
      });
    }

    await sectionsCol.deleteOne({ _id: objectId });

    return apiJson({
      success: true,
      message: 'Custom section deleted successfully',
    });
  } catch (error) {
    console.error('Failed to delete form custom section:', error);
    return apiJson(
      { success: false, error: 'Failed to delete form custom section' },
      { status: 500 }
    );
  }
}
