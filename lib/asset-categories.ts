import { Collection, Db, ObjectId } from 'mongodb';
import {
  ASSET_CATEGORIES_COLLECTION,
  type AssetCategoryNode,
  type AssetCategoryTreeNode,
} from '@/types/unified-asset';

export const DEFAULT_CATEGORY_TREE: Array<{ name: string; children?: Array<{ name: string; children?: Array<{ name: string }> }> }> = [
  { name: 'Facility' },
  { name: 'Software' },
  {
    name: 'Portable Housing Unit',
    children: [
      { name: 'Pre-engineered' },
      { name: 'Container 20 ft' },
      { name: 'Container 40 ft' },
      { name: 'Prefabricated Sheet' },
    ],
  },
  { name: 'Equipment' },
  {
    name: 'Transport',
    children: [
      { name: 'Heavy Vehicle' },
      {
        name: 'Light Vehicle',
        children: [{ name: 'Pick-up' }, { name: 'Sedan' }, { name: 'SUV' }],
      },
    ],
  },
  { name: 'IT Asset' },
];

function normalizeName(value: unknown) {
  return String(value ?? '').trim();
}

function normalizeKey(value: string) {
  return value.trim().toLowerCase();
}

function toObjectId(value: unknown): ObjectId | null {
  const text = String(value ?? '').trim();
  if (!text || !ObjectId.isValid(text)) return null;
  return new ObjectId(text);
}

export function serializeCategory(doc: Record<string, unknown>, childCount = 0): AssetCategoryNode {
  const ancestors = Array.isArray(doc.ancestors) ? doc.ancestors.map((item) => String(item)) : [];
  const path = Array.isArray(doc.path) ? doc.path.map((item) => String(item)) : [String(doc.name ?? '')];
  return {
    _id: String(doc._id),
    name: String(doc.name ?? ''),
    nameKey: String(doc.nameKey ?? normalizeKey(String(doc.name ?? ''))),
    parentId: doc.parentId ? String(doc.parentId) : null,
    parentName: doc.parentName ? String(doc.parentName) : null,
    ancestors,
    path,
    level: typeof doc.level === 'number' ? doc.level : ancestors.length,
    childCount,
  };
}

export function buildCategoryTree(nodes: AssetCategoryNode[]): AssetCategoryTreeNode[] {
  const byId = new Map<string, AssetCategoryTreeNode>();
  nodes.forEach((node) => byId.set(node._id, { ...node, children: [] }));
  const roots: AssetCategoryTreeNode[] = [];
  byId.forEach((node) => {
    if (node.parentId && byId.has(node.parentId)) {
      byId.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  const sortNodes = (items: AssetCategoryTreeNode[]) => {
    items.sort((a, b) => a.name.localeCompare(b.name));
    items.forEach((item) => sortNodes(item.children));
  };
  sortNodes(roots);
  return roots;
}

async function childCounts(collection: Collection) {
  const rows = await collection.aggregate([{ $group: { _id: '$parentId', count: { $sum: 1 } } }]).toArray();
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    if (row._id) counts.set(String(row._id), Number(row.count) || 0);
  });
  return counts;
}

export async function ensureDefaultCategories(db: Db) {
  const collection = db.collection(ASSET_CATEGORIES_COLLECTION);
  const existing = await collection.countDocuments();
  if (existing > 0) return;

  const insertLevel = async (
    items: Array<{ name: string; children?: Array<{ name: string; children?: Array<{ name: string }> }> }>,
    parent: { _id: ObjectId; name: string; ancestors: ObjectId[]; path: string[] } | null
  ) => {
    for (const item of items) {
      const ancestors = parent ? [...parent.ancestors, parent._id] : [];
      const path = parent ? [...parent.path, item.name] : [item.name];
      const result = await collection.insertOne({
        name: item.name,
        nameKey: `${parent ? parent._id.toString() : 'root'}::${normalizeKey(item.name)}`,
        parentId: parent?._id ?? null,
        parentName: parent?.name ?? null,
        ancestors,
        path,
        level: ancestors.length,
        schemaVersion: 1,
        createdAt: new Date(),
      });
      if (item.children?.length) {
        await insertLevel(item.children, {
          _id: result.insertedId,
          name: item.name,
          ancestors,
          path,
        });
      }
    }
  };

  await insertLevel(DEFAULT_CATEGORY_TREE, null);
  await collection.createIndex({ nameKey: 1 }, { unique: true, name: 'nameKey_unique' });
  await collection.createIndex({ parentId: 1 }, { name: 'parentId_1' });
}

export async function listCategories(db: Db) {
  await ensureDefaultCategories(db);
  const collection = db.collection(ASSET_CATEGORIES_COLLECTION);
  const [docs, counts] = await Promise.all([
    collection.find({}).sort({ level: 1, name: 1 }).toArray(),
    childCounts(collection),
  ]);
  const nodes = docs.map((doc) => serializeCategory(doc as Record<string, unknown>, counts.get(String(doc._id)) ?? 0));
  return { nodes, tree: buildCategoryTree(nodes) };
}

export async function resolveCategory(db: Db, categoryId: unknown) {
  if (!categoryId) {
    return { categoryId: null, categoryPath: [] as string[], categoryIds: [] as string[], rootCategory: '' };
  }
  const objectId = toObjectId(categoryId);
  if (!objectId) {
    return { error: 'Category is invalid' };
  }
  const doc = await db.collection(ASSET_CATEGORIES_COLLECTION).findOne({ _id: objectId });
  if (!doc) {
    return { error: 'Selected category does not exist' };
  }
  const serialized = serializeCategory(doc as Record<string, unknown>);
  return {
    categoryId: serialized._id,
    categoryPath: serialized.path,
    categoryIds: [...serialized.ancestors, serialized._id],
    rootCategory: serialized.path[0] || serialized.name,
  };
}

export async function createCategory(db: Db, input: { name?: unknown; parentId?: unknown }) {
  const name = normalizeName(input.name);
  if (!name) return { error: 'Category name is required', status: 400 };

  await ensureDefaultCategories(db);
  const collection = db.collection(ASSET_CATEGORIES_COLLECTION);
  let parent: Record<string, unknown> | null = null;
  const parentIdText = String(input.parentId ?? '').trim();
  if (parentIdText) {
    const parentId = toObjectId(parentIdText);
    if (!parentId) return { error: 'Parent category is invalid', status: 400 };
    parent = (await collection.findOne({ _id: parentId })) as Record<string, unknown> | null;
    if (!parent) return { error: 'Parent category does not exist', status: 400 };
  }

  const nameKey = `${parent ? String(parent._id) : 'root'}::${normalizeKey(name)}`;
  if (await collection.findOne({ nameKey })) {
    return { error: 'Category already exists under this parent', status: 400 };
  }

  const ancestors = parent
    ? [...(Array.isArray(parent.ancestors) ? parent.ancestors.map((item) => new ObjectId(String(item))) : []), parent._id as ObjectId]
    : [];
  const path = parent
    ? [...(Array.isArray(parent.path) ? parent.path.map((item) => String(item)) : [String(parent.name ?? '')]), name]
    : [name];

  const doc = {
    name,
    nameKey,
    parentId: parent ? (parent._id as ObjectId) : null,
    parentName: parent ? String(parent.name ?? '') : null,
    ancestors,
    path,
    level: ancestors.length,
    schemaVersion: 1,
    createdAt: new Date(),
  };
  const result = await collection.insertOne(doc);
  return { data: serializeCategory({ ...doc, _id: result.insertedId }), status: 201 };
}

export async function updateCategory(db: Db, input: { _id?: unknown; name?: unknown }) {
  const id = String(input._id ?? '').trim();
  const name = normalizeName(input.name);
  const objectId = toObjectId(id);
  if (!objectId || !name) return { error: 'Category ID and name are required', status: 400 };

  const collection = db.collection(ASSET_CATEGORIES_COLLECTION);
  const current = await collection.findOne({ _id: objectId });
  if (!current) return { error: 'Category not found', status: 404 };

  const nameKey = `${current.parentId ? String(current.parentId) : 'root'}::${normalizeKey(name)}`;
  const duplicate = await collection.findOne({ nameKey, _id: { $ne: objectId } });
  if (duplicate) return { error: 'Category already exists under this parent', status: 400 };

  const path = Array.isArray(current.path) ? current.path.map((item: unknown) => String(item)) : [String(current.name ?? '')];
  path[path.length - 1] = name;

  await collection.updateOne({ _id: objectId }, { $set: { name, nameKey, path, updatedAt: new Date() } });
  const descendants = await collection.find({ ancestors: objectId }).toArray();
  for (const child of descendants) {
    const childPath = Array.isArray(child.path) ? child.path.map((item: unknown) => String(item)) : [];
    const index = (Array.isArray(child.ancestors) ? child.ancestors : []).findIndex((item: unknown) => String(item) === id);
    if (index >= 0) childPath[index] = name;
    await collection.updateOne(
      { _id: child._id },
      { $set: { path: childPath, parentName: String(child.parentId) === id ? name : child.parentName } }
    );
  }

  const updated = await collection.findOne({ _id: objectId });
  return { data: serializeCategory((updated ?? current) as Record<string, unknown>), status: 200 };
}

export async function deleteCategory(db: Db, idValue: unknown) {
  const objectId = toObjectId(idValue);
  if (!objectId) return { error: 'Category ID is required', status: 400 };
  const collection = db.collection(ASSET_CATEGORIES_COLLECTION);
  if (await collection.findOne({ parentId: objectId })) {
    return { error: 'Delete child categories first', status: 400 };
  }
  const inUse = await db.collection('assets').findOne({ categoryIds: objectId.toString() });
  if (inUse) return { error: 'Reassign assets before deleting this category', status: 400 };
  const result = await collection.deleteOne({ _id: objectId });
  if (result.deletedCount === 0) return { error: 'Category not found', status: 404 };
  return { status: 200 };
}
