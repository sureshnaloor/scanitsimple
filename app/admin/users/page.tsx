'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Check, Mail, ShieldCheck, UserCheck, X } from 'lucide-react';
import PageHeader from '@/app/components/PageHeader';
import Loading from '@/app/components/Loading';

type AuthUser = {
  _id: string;
  email: string;
  isApproved?: boolean;
  createdAt?: string;
};

export default function AdminUsersPage() {
  const { status } = useSession();
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/auth/users');
      if (!res.ok) {
        throw new Error('Failed to fetch users');
      }
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
      setError('');
    } catch (err) {
      console.error('Failed to fetch users:', err);
      setUsers([]);
      setError('Could not load registered users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (status === 'loading') return;
    if (status !== 'authenticated') {
      setLoading(false);
      return;
    }
    fetchUsers();
  }, [status]);

  const handleApproval = async (userId: string, isApproved: boolean) => {
    setError('');
    try {
      const res = await fetch('/api/auth/approve', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, isApproved }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update user');
      }
      await fetchUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user');
    }
  };

  if (loading || status === 'loading') {
    return (
      <div className="app-page flex min-h-[40vh] items-center justify-center">
        <Loading message="Loading users…" />
      </div>
    );
  }

  const pendingCount = users.filter((user) => !user.isApproved).length;

  return (
    <div className="app-page">
      <div className="app-page-container max-w-6xl">
        <PageHeader
          eyebrow="Administration"
          title="User Approvals"
          description="Review registered accounts and control who can sign in to the workspace."
          icon={ShieldCheck}
          meta={(
            <>
              <span className="app-badge">{users.length} registered</span>
              <span className={`app-badge ${pendingCount ? 'border-amber-600/25 bg-amber-500/10 text-amber-700 dark:text-amber-300' : ''}`}>
                {pendingCount} pending
              </span>
            </>
          )}
        />

        {error && (
          <div className="mb-5 rounded-xl border border-red-600/25 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300" role="alert">
            {error}
          </div>
        )}

        <section className="app-surface overflow-hidden" aria-label="Registered users">
          <div className="flex flex-col gap-1 border-b border-primary-light px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Workspace access</h2>
              <p className="mt-1 text-xs text-text-muted">Approval changes apply to the user’s next sign-in.</p>
            </div>
            <UserCheck className="hidden h-5 w-5 text-text-muted sm:block" aria-hidden />
          </div>

          {users.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Mail className="mx-auto mb-3 h-6 w-6 text-text-muted" aria-hidden />
              <p className="text-sm font-medium text-text-primary">No registered users yet</p>
              <p className="mt-1 text-sm text-text-muted">New registrations will appear here for review.</p>
            </div>
          ) : (
            <ul className="divide-y divide-primary-light">
              {users.map((user) => (
                <li key={user._id} className="flex flex-col gap-4 p-5 transition-colors hover:bg-primary-slate sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-slate text-sm font-semibold uppercase text-accent-teal" aria-hidden>
                      {user.email.charAt(0)}
                    </span>
                    <div className="min-w-0">
                      <p className="break-all text-sm font-semibold text-text-primary">{user.email}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className={`app-badge ${user.isApproved ? 'border-emerald-600/25 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300' : 'border-amber-600/25 bg-amber-500/10 text-amber-700 dark:text-amber-300'}`}>
                          {user.isApproved ? 'Approved' : 'Pending review'}
                        </span>
                        {user.createdAt && (
                          <span className="text-xs text-text-muted">
                            Registered {new Date(user.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApproval(user._id, !user.isApproved)}
                    className={`${user.isApproved ? 'app-btn-danger' : 'app-btn-primary'} w-full shrink-0 sm:w-auto`}
                    aria-label={`${user.isApproved ? 'Revoke access for' : 'Approve'} ${user.email}`}
                  >
                    {user.isApproved ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                    {user.isApproved ? 'Revoke access' : 'Approve user'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
