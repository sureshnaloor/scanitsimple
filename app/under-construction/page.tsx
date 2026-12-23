import Link from 'next/link';
import { ClockIcon, WrenchScrewdriverIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/app/components/PageHeader';

const features: Record<string, { title: string; description: string }> = {
  'assets-in-user-custody': {
    title: 'Assets in User Custody',
    description: 'A consolidated view of fixed assets assigned to each employee is currently under construction.',
  },
  'mme-in-user-custody': {
    title: 'MME in User Custody',
    description: 'A dedicated view for measuring and monitoring equipment assigned to employees is currently under construction.',
  },
  'tools-in-user-custody': {
    title: 'Tools in User Custody',
    description: 'A dedicated view for tools assigned to employees is currently under construction.',
  },
  'ppe-issued-to-user': {
    title: 'PPE Issued to User',
    description: 'A consolidated view of personal protective equipment issued to employees is currently under construction.',
  },
};

type UnderConstructionProps = {
  searchParams?: { feature?: string | string[] };
};

export default function UnderConstructionPage({ searchParams }: UnderConstructionProps) {
  const requestedFeature = Array.isArray(searchParams?.feature)
    ? searchParams.feature[0]
    : searchParams?.feature;
  const feature = (requestedFeature && features[requestedFeature]) || {
    title: 'This workspace is under construction',
    description: 'We are building a more complete experience for this part of ScanItSimple.',
  };

  return (
    <div className="app-page">
      <div className="app-page-container">
        <PageHeader
          eyebrow="Coming soon"
          title={feature.title}
          description={feature.description}
          icon={WrenchScrewdriverIcon}
          meta={<span className="app-badge">Planned workspace</span>}
        />

        <section className="app-surface max-w-3xl p-6 md:p-8" aria-labelledby="construction-title">
          <span className="app-icon-box mb-5" aria-hidden>
            <ClockIcon className="h-5 w-5" />
          </span>
          <h2 id="construction-title" className="text-xl font-semibold text-text-primary">
            We’re assembling this view.
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-text-secondary">
            This destination is not ready yet. Your existing records and workflows are unchanged;
            you can continue working from Employee Management in the meantime.
          </p>
          <Link href="/employee-management" className="app-btn-primary mt-6">
            Back to Employee Management
          </Link>
        </section>
      </div>
    </div>
  );
}
