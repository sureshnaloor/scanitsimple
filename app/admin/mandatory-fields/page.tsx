'use client';

import { ClipboardDocumentCheckIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/app/components/PageHeader';
import { AdminGate } from '@/components/access/AdminGate';
import { FormMandatoryFieldsEditor } from '@/components/admin/FormMandatoryFieldsEditor';
import { adminPageStyles } from '@/lib/adminPageStyles';

export default function MandatoryFieldsAdminPage() {
  return (
    <AdminGate>
      <div className={adminPageStyles.bg}>
        <div className="app-page-container max-w-6xl">
          <PageHeader
            eyebrow="Administration"
            title="Mandatory Form Fields"
            description="Choose which fields are required when creating new records across forms like Employee and Tool."
            icon={ClipboardDocumentCheckIcon}
          />
          <FormMandatoryFieldsEditor />
        </div>
      </div>
    </AdminGate>
  );
}
