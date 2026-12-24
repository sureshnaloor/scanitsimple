export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { apiJson } from '@/lib/api-response';
import { isAdminEmail } from '@/lib/admin-users';
import { isConfigurableFormKey } from '@/lib/form-field-rules';
import {
  getAllEffectiveFormFieldRules,
  getEffectiveFormFieldRule,
  saveFormFieldRule,
} from '@/lib/form-field-rules-server';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const formKeyParam = url.searchParams.get('formKey')?.trim();
    const { db } = await connectToDatabase();

    if (formKeyParam) {
      if (!isConfigurableFormKey(formKeyParam)) {
        return apiJson(
          { success: false, error: `Unknown form key: ${formKeyParam}` },
          { status: 400 }
        );
      }
      const rule = await getEffectiveFormFieldRule(db, formKeyParam);
      return apiJson({ success: true, data: rule });
    }

    const rules = await getAllEffectiveFormFieldRules(db);
    return apiJson({ success: true, data: rules });
  } catch (error) {
    console.error('Failed to fetch form field rules:', error);
    return apiJson(
      { success: false, error: 'Failed to fetch form field rules' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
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
        { success: false, error: 'Forbidden: only admin users can update mandatory field rules' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const formKey = String(body?.formKey ?? '').trim();
    if (!isConfigurableFormKey(formKey)) {
      return apiJson(
        { success: false, error: `Unknown form key: ${formKey}` },
        { status: 400 }
      );
    }
    if (!Array.isArray(body?.requiredFields)) {
      return apiJson(
        { success: false, error: 'requiredFields must be an array of field keys' },
        { status: 400 }
      );
    }

    const { db } = await connectToDatabase();
    const saved = await saveFormFieldRule(
      db,
      formKey,
      body.requiredFields,
      session.user.email
    );

    return apiJson({
      success: true,
      data: saved,
      message: 'Mandatory field rules updated successfully',
    });
  } catch (error) {
    console.error('Failed to save form field rules:', error);
    return apiJson(
      { success: false, error: 'Failed to save form field rules' },
      { status: 500 }
    );
  }
}
