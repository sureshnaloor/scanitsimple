'use client';

import { useParams } from 'next/navigation';
import PublicAssetView from '@/components/PublicAssetView';

export default function ToolDetailPage() {
  const params = useParams();
  const toolId = typeof params?.toolId === 'string' ? decodeURIComponent(params.toolId) : '';
  return <PublicAssetView assetnumber={toolId} />;
}
