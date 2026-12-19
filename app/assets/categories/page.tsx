'use client';

import { useEffect, useState } from 'react';
import { useAccess } from '@/lib/use-access';
import { fap } from '@/lib/fixedAssetPageDesign';
import type { AssetCategoryNode, AssetCategoryTreeNode } from '@/types/unified-asset';

function CategoryTree({ nodes }: { nodes: AssetCategoryTreeNode[] }) {
  return (
    <ul className="space-y-2">
      {nodes.map((node) => (
        <li key={node._id}>
          <div className={fap.surfaceBorder + ' px-3 py-2'}>
            <div className="font-medium">{node.name}</div>
            <div className="text-xs text-[#64748B]">{node.path.join(' / ')}</div>
          </div>
          {node.children.length > 0 && (
            <div className="ml-5 mt-2 border-l border-slate-300 pl-4 dark:border-[#2A3B4C]">
              <CategoryTree nodes={node.children} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function AssetCategoriesPage() {
  const { isAdmin } = useAccess();
  const [nodes, setNodes] = useState<AssetCategoryNode[]>([]);
  const [tree, setTree] = useState<AssetCategoryTreeNode[]>([]);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');

  const load = async () => {
    const response = await fetch('/api/asset-categories');
    const result = await response.json();
    setNodes(Array.isArray(result.data) ? result.data : []);
    setTree(Array.isArray(result.tree) ? result.tree : []);
  };

  useEffect(() => {
    load();
  }, []);

  const createCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    const response = await fetch('/api/asset-categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, parentId: parentId || null }),
    });
    const result = await response.json();
    if (!result.success) {
      alert(result.error || 'Failed to create category');
      return;
    }
    setName('');
    setParentId('');
    await load();
  };

  return (
    <div className={fap.page}>
      <div className={fap.listContainer}>
        <header className="mb-8">
          <h1 className={fap.title}>Asset Category Hierarchy</h1>
          <p className={fap.subtitle}>
            Root categories and nested children, such as Transport → Light Vehicle → Sedan.
          </p>
        </header>

        {isAdmin && (
          <form onSubmit={createCategory} className={`${fap.card} ${fap.cardPadding} mb-6 grid grid-cols-1 gap-4 md:grid-cols-3`}>
            <input className={fap.input} required placeholder="Category name" value={name} onChange={(e) => setName(e.target.value)} />
            <select className={fap.select} value={parentId} onChange={(e) => setParentId(e.target.value)}>
              <option value="">Root category</option>
              {nodes.map((node) => (
                <option key={node._id} value={node._id}>{node.path.join(' / ')}</option>
              ))}
            </select>
            <button type="submit" className={fap.btnPrimary}>Add Category</button>
          </form>
        )}

        <div className={`${fap.card} ${fap.cardPadding}`}>
          <CategoryTree nodes={tree} />
        </div>
      </div>
    </div>
  );
}
