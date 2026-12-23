'use client';

import { signOutToLanding } from '@/lib/sign-out';

export default function SignOutButton() {
  return (
    <button
      type="button"
      onClick={() => void signOutToLanding()}
      className="app-btn-danger"
    >
      Sign Out
    </button>
  );
}
