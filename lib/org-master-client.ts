import type { OrgMasterNode, OrgMasterTreeNode } from '@/types/org-master';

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

export function flattenOrgTree(
  nodes: OrgMasterTreeNode[],
  depth = 0
): Array<OrgMasterNode & { depth: number; children: OrgMasterTreeNode[] }> {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenOrgTree(node.children, depth + 1),
  ]);
}
