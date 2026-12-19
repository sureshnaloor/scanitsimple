'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { assetAlertConditions, type AssetOperationalStatus } from '@/lib/asset-operational-status';

export default function AssetOperationalAlerts({
  assetnumber, isMme, calibrationRequired, status,
}: {
  assetnumber: string;
  isMme: boolean;
  calibrationRequired: boolean;
  status: AssetOperationalStatus | null;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const calibrationValid = status?.hasCurrentCalibration;
  useEffect(() => {
    setAcknowledged(false);
  }, [assetnumber, isMme, calibrationRequired, calibrationValid]);
  if (!status) return null;
  const alerts = assetAlertConditions({ isMme, calibration: { required: calibrationRequired } }, status);

  return (
    <div className="space-y-3">
      {alerts.custody && (
        <div role="alert" className="mb-4 rounded-2xl border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200">
          No current custody records maintained.
        </div>
      )}
      {alerts.calibration && !acknowledged && (
        <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-red-300 bg-red-100 px-5 py-4 text-sm text-red-900 dark:border-red-700 dark:bg-red-950 dark:text-red-100">
          <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 font-medium">
            This equipment is not CALIBRATED, DO NOT USE UNLESS TESTED AND CALIBRATED
          </span>
          <button type="button" onClick={() => setAcknowledged(true)}
            className="rounded-md bg-red-700 px-3 py-2 font-medium text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-red-700 dark:hover:bg-red-600">
            Acknowledge
          </button>
        </div>
      )}
    </div>
  );
}
