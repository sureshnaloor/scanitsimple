/** Aggregation stages: attach the unified asset header onto a custody row. */
export function assetHeaderLookupStages() {
  return [
    {
      $lookup: {
        from: 'assets',
        let: { asset: '$assetnumber' },
        pipeline: [{ $match: { $expr: { $eq: ['$assetnumber', '$$asset'] } } }],
        as: 'assetDetailsLookup',
      },
    },
    {
      $addFields: {
        assetDetails: { $arrayElemAt: ['$assetDetailsLookup', 0] },
      },
    },
  ];
}

export function isMmeAssetNumber(assetnumber: unknown): boolean {
  const first = String(assetnumber ?? '').trim().charAt(0);
  return first === '5' || first === '9';
}

export function assetPublicHref(assetnumber: unknown): string {
  const n = encodeURIComponent(String(assetnumber ?? '').trim());
  if (!n) return '/assets/';
  return `/assets/${n}`;
}
