export interface OrgMasterNode {
  _id: string;
  name: string;
  nameKey?: string;
  parentId: string | null;
  parentName: string | null;
  ancestors: string[];
  level: number;
  childCount?: number;
  schemaVersion?: number;
  createdAt?: string | Date;
  createdBy?: string;
  updatedAt?: string | Date;
  updatedBy?: string;
}

export interface OrgMasterTreeNode extends OrgMasterNode {
  children: OrgMasterTreeNode[];
}
