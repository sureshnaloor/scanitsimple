import { signOut } from 'next-auth/react';

export const SIGNING_OUT_EVENT = 'smarttags:signing-out';

export async function signOutToLanding(): Promise<void> {
  window.dispatchEvent(new Event(SIGNING_OUT_EVENT));

  try {
    await signOut({ redirect: false, callbackUrl: '/' });
  } finally {
    window.location.replace('/');
  }
}
