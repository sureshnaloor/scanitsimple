'use client';

import { SquaresPlusIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/app/components/PageHeader';
import { AdminGate } from '@/components/access/AdminGate';
import { FormAdditionalElementsEditor } from '@/components/admin/FormAdditionalElementsEditor';
import { adminPageStyles } from '@/lib/adminPageStyles';

export default function FormElementsAdminPage() {
  return (
    <AdminGate>
      <div className={adminPageStyles.bg}>
        <div className="app-page-container max-w-6xl">
          <PageHeader
            eyebrow="Administration"
            title="Additional Form Elements"
            description="Create custom inputs, dropdowns, radio groups, and toggle switches with validation rules for any form."
            icon={SquaresPlusIcon}
          />
          <FormAdditionalElementsEditor />
        </div>
      </div>
    </AdminGate>
  );
}
