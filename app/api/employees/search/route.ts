export const dynamic = 'force-dynamic';

import { NextRequest } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { connectToDatabase } from '@/lib/mongodb';
import { PPEApiResponse } from '@/types/ppe';
import { apiJson } from '@/lib/api-response';
import { employeeLookupSearchFilter, serializeEmployee } from '@/lib/employee-schema';
import { loadEmployeeLocationOptions } from '@/lib/employee-repository';
import {
  employeeLocationFilter,
  employeeLocationTypeAliases,
  normalizeEmployeeLocationType,
  resolveEmployeeLocation,
} from '@/lib/employee-locations';
import type { Employee } from '@/types/employee';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return apiJson({ success: false, error: 'Unauthorized: sign in before using this feature' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const requestedLimit = Number(searchParams.get('limit') ?? '50');
    const location = (searchParams.get('location') ?? '').trim();
    const rawLocationType = (searchParams.get('locationType') ?? '').trim();
    const locationType = normalizeEmployeeLocationType(rawLocationType);
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1) {
      return apiJson({ success: false, error: 'Limit must be a positive integer' }, { status: 400 });
    }
    const limit = Math.min(requestedLimit, 100);
    if ((rawLocationType && !locationType) || (location && !locationType)) {
      return apiJson({ success: false, error: 'A valid locationType is required for location filtering' }, { status: 400 });
    }

    if (!search && !locationType) {
      return apiJson({ success: false, error: 'Search term is required' }, { status: 400 });
    }

    const { db } = await connectToDatabase();
    const clauses: Record<string, unknown>[] = [
      { active: { $ne: 'N' } },
      { 'employment.status': { $nin: ['inactive', 'terminated'] } },
      employeeLookupSearchFilter(search),
    ];
    if (locationType && location) {
      const options = await loadEmployeeLocationOptions(db);
      const selected = resolveEmployeeLocation(options, location, locationType);
      if (!selected) {
        return apiJson({ success: false, error: 'Selected location does not exist for this location type' }, { status: 400 });
      }
      clauses.push(employeeLocationFilter(selected));
    } else if (locationType) {
      const types = employeeLocationTypeAliases(locationType);
      clauses.push({ $or: [
        { 'employment.locationType': { $in: types } },
        { $and: [
          { 'employment.locationType': { $in: [null] } },
          { locationType: { $in: types } },
        ] },
      ] });
    }
    const employees = (
      await db
        .collection('employees')
        .find({ $and: clauses })
        .sort({ empname: 1 })
        .limit(limit)
        .toArray()
    )
      .map((doc) => serializeEmployee(doc as Record<string, unknown>))
      .filter((employee): employee is Employee => employee !== null);

    const response: PPEApiResponse<{ records: Employee[]; total: number }> = {
      success: true,
      data: {
        records: employees,
        total: employees.length,
      },
    };

    return apiJson(response);
  } catch (error) {
    console.error('Error searching employees:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return apiJson(
      { success: false, error: `Failed to search employees: ${errorMessage}` },
      { status: 500 }
    );
  }
}
