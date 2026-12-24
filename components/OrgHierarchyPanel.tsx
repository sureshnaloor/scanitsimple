'use client';

import { useId } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { buildOrgTree, flattenOrgTree } from '@/lib/org-master-client';
import type { OrgMasterNode, OrgMasterTreeNode } from '@/types/org-master';

interface OrgHierarchyStyles {
  cardTitle: string;
  inputBg: string;
  buttonPrimary: string;
  buttonSecondary: string;
  buttonDestructive: string;
  selectBg: string;
  selectOption: string;
  labelText: string;
  searchInfo: string;
}

interface OrgHierarchyPanelProps {
  title: string;
  itemLabel: string;
  items: OrgMasterNode[];
  name: string;
  parentId: string;
  editingId: string | null;
  isAdmin: boolean;
  styles: OrgHierarchyStyles;
  onNameChange: (value: string) => void;
  onParentChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onEdit: (item: OrgMasterNode) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}

function collectDescendantIds(node: OrgMasterTreeNode): string[] {
  return node.children.flatMap((child) => [child._id, ...collectDescendantIds(child)]);
}

function OrgTree({
  nodes,
  styles,
}: {
  nodes: OrgMasterTreeNode[];
  styles: OrgHierarchyStyles;
}) {
  if (nodes.length === 0) {
    return <p className={styles.searchInfo}>No records yet.</p>;
  }

  return (
    <ul className="space-y-2">
      {nodes.map((node) => (
        <li key={node._id}>
          <div className={`rounded-xl px-3 py-2 ${styles.inputBg}`}>
            <div className={`font-medium ${styles.labelText}`}>{node.name}</div>
            <div className={`text-xs ${styles.searchInfo}`}>
              {node.parentName ? `Reports to ${node.parentName}` : 'Top-level'}
              {node.children.length > 0 ? ` · ${node.children.length} child record(s)` : ''}
            </div>
          </div>
          {node.children.length > 0 && (
            <div className="ml-5 mt-2 border-l border-white/20 pl-4">
              <OrgTree nodes={node.children} styles={styles} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function OrgHierarchyPanel({
  title,
  itemLabel,
  items,
  name,
  parentId,
  editingId,
  isAdmin,
  styles,
  onNameChange,
  onParentChange,
  onSubmit,
  onEdit,
  onDelete,
  onCancel,
}: OrgHierarchyPanelProps) {
  const fieldPrefix = useId();
  const nameFieldId = `${fieldPrefix}-name`;
  const parentFieldId = `${fieldPrefix}-parent`;
  const tree = buildOrgTree(items);
  const flatItems = flattenOrgTree(tree);
  const editingNode = items.find((item) => item._id === editingId);
  const blockedParentIds = new Set<string>();
  if (editingNode) {
    blockedParentIds.add(editingNode._id);
    const treeNode = flatItems.find((item) => item._id === editingNode._id);
    if (treeNode) {
      collectDescendantIds(treeNode as OrgMasterTreeNode).forEach((id) => blockedParentIds.add(id));
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className={`text-2xl font-semibold ${styles.cardTitle}`}>{title}</h2>
        <p className={`mt-1 text-sm ${styles.searchInfo}`}>
          Assign a parent so sibling records can report to the same manager or department.
        </p>
      </div>

      {isAdmin && (
        <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end">
          <FormField label={`${itemLabel} Name`} htmlFor={nameFieldId} required>
            <Input
              id={nameFieldId}
              value={name}
              onChange={(e) => onNameChange(e.target.value)}
              required
              placeholder={`Required — enter ${itemLabel.toLowerCase()} name`}
              className={`${styles.inputBg} rounded-xl focus:outline-none focus:ring-2 focus:border-transparent transition-all`}
            />
          </FormField>
          <FormField label="Reports To" htmlFor={parentFieldId}>
            <select
              id={parentFieldId}
              value={parentId}
              onChange={(e) => onParentChange(e.target.value)}
              data-empty={!parentId ? 'true' : undefined}
              className={`w-full rounded-xl px-4 py-2 ${styles.selectBg} focus:outline-none focus:ring-2 focus:border-transparent transition-all`}
            >
              <option value="" className={styles.selectOption}>Select parent (optional — top-level)...</option>
              {flatItems
                .filter((item) => !blockedParentIds.has(item._id))
                .map((item) => (
                  <option key={item._id} value={item._id} className={styles.selectOption}>
                    {`${'— '.repeat(item.depth)}${item.name}`}
                  </option>
                ))}
            </select>
          </FormField>
          <div className="flex gap-2">
            <Button type="submit" className={styles.buttonPrimary}>
              {editingId ? `Update ${itemLabel}` : `Add ${itemLabel}`}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" className={styles.buttonSecondary} onClick={onCancel}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div>
          <h3 className={`mb-3 text-lg font-semibold ${styles.cardTitle}`}>Org Chart</h3>
          <OrgTree nodes={tree} styles={styles} />
        </div>
        <div className="space-y-3">
          <h3 className={`text-lg font-semibold ${styles.cardTitle}`}>{itemLabel} List</h3>
          {flatItems.map((item) => (
            <div key={item._id} className={`flex items-center justify-between rounded-xl px-3 py-2 ${styles.inputBg}`}>
              <div>
                <div className={`font-medium ${styles.labelText}`}>{item.name}</div>
                <div className={`text-xs ${styles.searchInfo}`}>
                  {item.parentName ? `Reports to ${item.parentName}` : 'Top-level'}
                </div>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2">
                  <button
                    className={`rounded-lg p-1 ${styles.buttonPrimary}`}
                    title={`Edit ${itemLabel.toLowerCase()}`}
                    aria-label={`Edit ${itemLabel.toLowerCase()}`}
                    onClick={() => onEdit(item)}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    className={`rounded-lg p-1 ${styles.buttonDestructive}`}
                    title={`Delete ${itemLabel.toLowerCase()}`}
                    aria-label={`Delete ${itemLabel.toLowerCase()}`}
                    onClick={() => onDelete(item._id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
