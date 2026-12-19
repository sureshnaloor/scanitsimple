export const dynamic = 'force-dynamic';

import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { apiJson } from '@/lib/api-response';
import { connectToDatabase } from '@/lib/mongodb';
import { loadEmployeeLocationOptions } from '@/lib/employee-repository';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }
    const { db } = await connectToDatabase();
    return apiJson({ success: true, data: await loadEmployeeLocationOptions(db) });
  } catch (error) {
    console.error('Error fetching employee location options:', error);
    return apiJson({ success: false, error: 'Failed to load employee locations' }, { status: 500 });
  }
}
