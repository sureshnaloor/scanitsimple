import { Collection, Db, ObjectId } from 'mongodb';
import type { OrgMasterNode, OrgMasterTreeNode } from '@/types/org-master';

export const ORG_MASTER_SCHEMA_VERSION = 2;

type OrgCollectionName = 'departments' | 'designations';

function normalizeName(value: unknown) {
  return String(value ?? '').trim();
}

function normalizeKey(value: string) {
  return value.trim().toLowerCase();
}

function toObjectId(value: unknown): ObjectId | null {
  const text = String(value ?? '').trim();
  if (!text || !ObjectId.isValid(text)) {
    return null;
  }
  return new ObjectId(text);
}

function serializeNode(doc: Record<string, unknown>, childCount = 0): OrgMasterNode {
  const parentId = doc.parentId ? String(doc.parentId) : null;
  const ancestors = Array.isArray(doc.ancestors) ? doc.ancestors.map((item) => String(item)) : [];
  return {
    _id: String(doc._id),
    name: String(doc.name ?? ''),
    nameKey: doc.nameKey ? String(doc.nameKey) : undefined,
    parentId,
    parentName: doc.parentName ? String(doc.parentName) : null,
    ancestors,
    level: typeof doc.level === 'number' ? doc.level : ancestors.length,
    childCount,
    schemaVersion: typeof doc.schemaVersion === 'number' ? doc.schemaVersion : ORG_MASTER_SCHEMA_VERSION,
    createdAt: doc.createdAt as string | Date | undefined,
    createdBy: doc.createdBy ? String(doc.createdBy) : undefined,
    updatedAt: doc.updatedAt as string | Date | undefined,
    updatedBy: doc.updatedBy ? String(doc.updatedBy) : undefined,
  };
}

export function buildOrgTree(nodes: OrgMasterNode[]): OrgMasterTreeNode[] {
  const byId = new Map<string, OrgMasterTreeNode>();
  nodes.forEach((node) => {
    byId.set(node._id, { ...node, children: [] });
  });

  const roots: OrgMasterTreeNode[] = [];
  byId.forEach((node) => {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  const sortNodes = (items: OrgMasterTreeNode[]) => {
    items.sort((a, b) => a.name.localeCompare(b.name));
    items.forEach((item) => sortNodes(item.children));
  };
  sortNodes(roots);
  return roots;
}

export function flattenOrgTree(nodes: OrgMasterTreeNode[], depth = 0): Array<OrgMasterNode & { depth: number }> {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenOrgTree(node.children, depth + 1),
  ]);
}

async function getChildCounts(collection: Collection) {
  const rows = await collection
    .aggregate([{ $group: { _id: '$parentId', count: { $sum: 1 } } }])
    .toArray();
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    if (row._id) {
      counts.set(String(row._id), Number(row.count) || 0);
    }
  });
  return counts;
}

export async function listOrgNodes(db: Db, collectionName: OrgCollectionName) {
  const collection = db.collection(collectionName);
  const [docs, childCounts] = await Promise.all([
    collection.find({}).sort({ name: 1 }).toArray(),
    getChildCounts(collection),
  ]);

  const nodes = docs.map((doc) => serializeNode(doc as Record<string, unknown>, childCounts.get(String(doc._id)) ?? 0));
  return {
    nodes,
    tree: buildOrgTree(nodes),
  };
}

async function resolveParent(
  collection: Collection,
  parentIdValue: unknown,
  currentId?: string
): Promise<{ parentId: ObjectId | null; parentName: string | null; ancestors: ObjectId[]; level: number; error?: string }> {
  const parentIdText = String(parentIdValue ?? '').trim();
  if (!parentIdText) {
    return { parentId: null, parentName: null, ancestors: [], level: 0 };
  }

  const parentObjectId = toObjectId(parentIdText);
  if (!parentObjectId) {
    return { parentId: null, parentName: null, ancestors: [], level: 0, error: 'Parent record is invalid' };
  }
  if (currentId && parentObjectId.toString() === currentId) {
    return { parentId: null, parentName: null, ancestors: [], level: 0, error: 'A record cannot report to itself' };
  }

  const parent = await collection.findOne({ _id: parentObjectId });
  if (!parent) {
    return { parentId: null, parentName: null, ancestors: [], level: 0, error: 'Selected parent does not exist' };
  }

  const parentAncestors = Array.isArray(parent.ancestors)
    ? parent.ancestors.map((item: unknown) => new ObjectId(String(item)))
    : [];
  if (currentId && parentAncestors.some((ancestor) => ancestor.toString() === currentId)) {
    return {
      parentId: null,
      parentName: null,
      ancestors: [],
      level: 0,
      error: 'A record cannot report to one of its own child records',
    };
  }

  if (currentId) {
    let cursor: Record<string, unknown> | null = parent as Record<string, unknown>;
    const seen = new Set<string>();
    while (cursor) {
      const cursorId = String(cursor._id);
      if (cursorId === currentId) {
        return {
          parentId: null,
          parentName: null,
          ancestors: [],
          level: 0,
          error: 'A record cannot report to one of its own child records',
        };
      }
      if (seen.has(cursorId) || !cursor.parentId) {
        break;
      }
      seen.add(cursorId);
      cursor = (await collection.findOne({ _id: cursor.parentId })) as Record<string, unknown> | null;
    }
  }

  return {
    parentId: parentObjectId,
    parentName: String(parent.name ?? ''),
    ancestors: [...parentAncestors, parentObjectId],
    level: parentAncestors.length + 1,
  };
}

async function refreshDescendantPaths(collection: Collection, nodeId: ObjectId) {
  const children = await collection.find({ parentId: nodeId }).toArray();
  const node = await collection.findOne({ _id: nodeId });
  if (!node) {
    return;
  }

  const nodeAncestors = Array.isArray(node.ancestors)
    ? node.ancestors.map((item: unknown) => new ObjectId(String(item)))
    : [];

  for (const child of children) {
    const ancestors = [...nodeAncestors, nodeId];
    await collection.updateOne(
      { _id: child._id },
      {
        $set: {
          parentName: node.name,
          ancestors,
          level: ancestors.length,
          schemaVersion: ORG_MASTER_SCHEMA_VERSION,
        },
      }
    );
    await refreshDescendantPaths(collection, child._id as ObjectId);
  }
}

export async function createOrgNode(
  db: Db,
  collectionName: OrgCollectionName,
  input: { name?: unknown; parentId?: unknown },
  actorEmail: string
) {
  const name = normalizeName(input.name);
  if (!name) {
    return { error: `${collectionName === 'departments' ? 'Department' : 'Designation'} name is required`, status: 400 };
  }

  const collection = db.collection(collectionName);
  const nameKey = normalizeKey(name);
  const existing = await collection.findOne({ nameKey });
  if (existing) {
    return { error: `${collectionName === 'departments' ? 'Department' : 'Designation'} already exists`, status: 400 };
  }

  const parent = await resolveParent(collection, input.parentId);
  if (parent.error) {
    return { error: parent.error, status: 400 };
  }

  const now = new Date();
  const doc = {
    name,
    nameKey,
    parentId: parent.parentId,
    parentName: parent.parentName,
    ancestors: parent.ancestors,
    level: parent.level,
    schemaVersion: ORG_MASTER_SCHEMA_VERSION,
    createdAt: now,
    createdBy: actorEmail,
    updatedAt: now,
    updatedBy: actorEmail,
  };

  const result = await collection.insertOne(doc);
  return {
    data: serializeNode({ ...doc, _id: result.insertedId }),
    status: 201,
  };
}

export async function updateOrgNode(
  db: Db,
  collectionName: OrgCollectionName,
  input: { _id?: unknown; name?: unknown; parentId?: unknown },
  actorEmail: string
) {
  const id = String(input._id ?? '').trim();
  const name = normalizeName(input.name);
  if (!id || !name) {
    return {
      error: `${collectionName === 'departments' ? 'Department' : 'Designation'} ID and name are required`,
      status: 400,
    };
  }

  const objectId = toObjectId(id);
  if (!objectId) {
    return { error: 'Invalid record ID', status: 400 };
  }

  const collection = db.collection(collectionName);
  const current = await collection.findOne({ _id: objectId });
  if (!current) {
    return { error: `${collectionName === 'departments' ? 'Department' : 'Designation'} not found`, status: 404 };
  }

  const nameKey = normalizeKey(name);
  const duplicate = await collection.findOne({ nameKey, _id: { $ne: objectId } });
  if (duplicate) {
    return { error: `${collectionName === 'departments' ? 'Department' : 'Designation'} already exists`, status: 400 };
  }

  const parent = await resolveParent(collection, input.parentId, id);
  if (parent.error) {
    return { error: parent.error, status: 400 };
  }

  await collection.updateOne(
    { _id: objectId },
    {
      $set: {
        name,
        nameKey,
        parentId: parent.parentId,
        parentName: parent.parentName,
        ancestors: parent.ancestors,
        level: parent.level,
        schemaVersion: ORG_MASTER_SCHEMA_VERSION,
        updatedAt: new Date(),
        updatedBy: actorEmail,
      },
    }
  );

  await refreshDescendantPaths(collection, objectId);
  const updated = await collection.findOne({ _id: objectId });
  return { data: serializeNode((updated ?? current) as Record<string, unknown>), status: 200 };
}

export async function deleteOrgNode(db: Db, collectionName: OrgCollectionName, idValue: unknown) {
  const id = String(idValue ?? '').trim();
  const objectId = toObjectId(id);
  if (!objectId) {
    return { error: `${collectionName === 'departments' ? 'Department' : 'Designation'} ID is required`, status: 400 };
  }

  const collection = db.collection(collectionName);
  const child = await collection.findOne({ parentId: objectId });
  if (child) {
    return {
      error: 'Reassign or delete child records before deleting this parent',
      status: 400,
    };
  }

  const result = await collection.deleteOne({ _id: objectId });
  if (result.deletedCount === 0) {
    return { error: `${collectionName === 'departments' ? 'Department' : 'Designation'} not found`, status: 404 };
  }

  return { status: 200 };
}
