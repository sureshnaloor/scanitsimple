import { Db } from 'mongodb';
import { createAsset, deleteAsset, findAsset, findAssets, kindFilter, updateAsset } from '@/lib/unified-assets';
import type { AssetKind } from '@/types/unified-asset';

export async function legacyList(db: Db, kind: AssetKind, query: Record<string, unknown> = {}) {
  return findAssets(db, kind, query);
}

export async function legacyGet(db: Db, kind: AssetKind, assetnumber: string) {
  return findAsset(db, assetnumber, kind);
}

export async function legacyCreate(
  db: Db,
  kind: AssetKind,
  body: Record<string, unknown>,
  sourceCollection: string
) {
  return createAsset(db, body, { kind, sourceCollection });
}

export async function legacyUpdate(
  db: Db,
  kind: AssetKind,
  assetnumber: string,
  body: Record<string, unknown>
) {
  return updateAsset(db, assetnumber, body, { kind });
}

export async function legacyDelete(db: Db, kind: AssetKind, assetnumber: string) {
  return deleteAsset(db, assetnumber, kind);
}

export function legacyMatch(kind: AssetKind, query: Record<string, unknown> = {}) {
  return { ...kindFilter(kind), ...query };
}
