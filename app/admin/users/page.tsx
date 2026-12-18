'use client';
import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';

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
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-2 text-gray-900 dark:text-white">User Approvals</h1>
      <p className="mb-6 text-sm text-gray-600 dark:text-gray-300">
        Anyone can register. Approve an account before that person can sign in and use the application.
      </p>
      {error && (
        <div className="mb-4 rounded border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}
      {users.length === 0 ? (
        <p className="text-sm text-gray-600 dark:text-gray-300">No registered users yet.</p>
      ) : (
        <div className="grid gap-4">
          {users.map((user) => (
            <div
              key={user._id}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800"
            >
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{user.email}</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">
                  Status: {user.isApproved ? 'Approved' : 'Pending'}
                </p>
              </div>
              <button
                onClick={() => handleApproval(user._id, !user.isApproved)}
                className={`px-4 py-2 rounded text-white ${
                  user.isApproved
                    ? 'bg-red-500 hover:bg-red-600'
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {user.isApproved ? 'Revoke' : 'Approve'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
