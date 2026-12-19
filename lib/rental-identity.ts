export function normalizeIdentifier(value: unknown): string {
  return String(value ?? '').trim();
}

export function isRentalIdentifier(value: unknown): boolean {
  return /^R/i.test(normalizeIdentifier(value));
}

export function rentalEmployeeFilter(workforce: string | null): Record<string, unknown> {
  if (workforce === 'rental') {
    return { empno: { $regex: '^R', $options: 'i' } };
  }
  if (workforce === 'own') {
    return { empno: { $not: { $regex: '^R', $options: 'i' } } };
  }
  return {};
}

export function rentalAssetFilter(ownership: string | null): Record<string, unknown> {
  if (ownership === 'rental') {
    return { $or: [{ isRental: true }, { assetnumber: { $regex: '^R', $options: 'i' } }] };
  }
  if (ownership === 'own') {
    return {
      isRental: { $ne: true },
      assetnumber: { $not: { $regex: '^R', $options: 'i' } },
    };
  }
  return {};
}
