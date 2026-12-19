import { TOOL_VALUE_LIMIT_SAR, type UnifiedAsset } from '@/types/unified-asset';
import type { ToolData } from '@/types/tools';

export function isToolValue(value: unknown): boolean {
  const amount = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(amount) && amount < TOOL_VALUE_LIMIT_SAR;
}

export function assetToTool(asset: UnifiedAsset | Record<string, unknown>): ToolData {
  const row = asset as UnifiedAsset & Record<string, unknown>;
  return {
    _id: row._id ? String(row._id) : undefined,
    assetnumber: String(row.assetnumber ?? ''),
    serialNumber: String(row.assetserialnumber ?? row.serialNumber ?? ''),
    manufacturer: String(row.assetmanufacturer ?? row.manufacturer ?? ''),
    modelNumber: String(row.assetmodel ?? row.modelNumber ?? ''),
    toolDescription: String(row.assetdescription ?? row.toolDescription ?? ''),
    toolCost: typeof row.acquiredvalue === 'number' ? row.acquiredvalue : Number(row.toolCost ?? 0) || undefined,
    purchasedDate: (row.acquireddate as Date | undefined) ?? (row.purchasedDate as Date | undefined),
    toolCategory: String(row.assetcategory ?? row.toolCategory ?? ''),
    toolSubcategory: String(row.assetsubcategory ?? row.toolSubcategory ?? ''),
    toolStatus: String(row.assetstatus ?? row.toolStatus ?? ''),
    toolLocation: String(row.location ?? row.toolLocation ?? ''),
    toolNotes: String(row.assetnotes ?? row.toolNotes ?? ''),
    accessories: String(row.accessories ?? ''),
    createdAt: row.createdAt as Date | undefined,
    updatedAt: row.updatedAt as Date | undefined,
  };
}

export function toolAssetFilter() {
  return {
    $or: [{ isTool: true }, { acquiredvalue: { $lt: TOOL_VALUE_LIMIT_SAR } }],
  };
}
