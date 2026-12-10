import { useCallback, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  signInAnonymously,
  signOut,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../lib/firebase';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!isFirebaseConfigured);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isFirebaseConfigured) return undefined;
    let cancelled = false;

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (cancelled) return;
      if (nextUser) {
        setUser(nextUser);
        setReady(true);
        return;
      }
      try {
        await signInAnonymously(auth);
      } catch (err) {
        if (cancelled) return;
        console.error('[auth] anonymous sign-in failed', err);
        setError(err);
        setUser(null);
        setReady(true);
      }
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

  const linkEmail = useCallback(async (email, password) => {
    if (!auth.currentUser) throw new Error('No active session.');
    const credential = EmailAuthProvider.credential(email, password);
    await linkWithCredential(auth.currentUser, credential);
  }, []);

  const signOutNow = useCallback(async () => {
    if (!isFirebaseConfigured) return;
    await signOut(auth);
  }, []);

  return {
    user,
    ready,
    error,
    linkEmail,
    signOutNow,
    isAnonymous: !user || user.isAnonymous,
    mode: isFirebaseConfigured && user ? 'firebase' : 'local',
  };
}