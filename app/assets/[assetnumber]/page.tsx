'use client';

import { useParams } from 'next/navigation';
import PublicAssetView from '@/components/PublicAssetView';

export default function UnifiedAssetPublicPage() {
  const params = useParams();
  const assetnumber = typeof params?.assetnumber === 'string' ? decodeURIComponent(params.assetnumber) : '';
  return <PublicAssetView assetnumber={assetnumber} />;
}
