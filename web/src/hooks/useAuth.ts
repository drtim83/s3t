import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile as firebaseUpdateProfile,
} from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../lib/firebase';
import { ensureProfile, upsertProfile } from '../lib/firestoreService';
import {
  DEMO_USER_PROFILE,
  getInitialDemoProject,
  getPrimaryDemoProject,
  isDemoCredentials,
  seedDemoEngagementData,
} from '../lib/demoSandbox';
import { useAuthStore, useUIStore } from '../store';
import { useBillingStore } from '../store/billingStore';
import { resetCloudSyncState } from '../lib/engagementCloudSync';

function assertAuthConfigured(): void {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Account sign-in is not available in this sandbox deployment. Use Demo / demo to explore S3T.'
    );
  }
}

export function useAuth() {
  const qc = useQueryClient();
  const { user, isLoading, isDemoMode, setUser, setDemoMode, setSessionRole, setLoading, clearAuth } = useAuthStore();

  async function loadProfile(userId: string, email?: string | null, displayName?: string | null) {
    try {
      const profile = await ensureProfile({
        id: userId,
        email: email?.toLowerCase() ?? null,
        full_name: displayName || email?.split('@')[0] || 'User',
        avatar_url: null,
        job_title: 'Solution Architect',
      });
      setUser(profile);
    } catch (err) {
      console.error('Unexpected profile error:', err);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  function enterDemoMode() {
    resetCloudSyncState();
    seedDemoEngagementData(false);
    setDemoMode(true);
    setUser(DEMO_USER_PROFILE);
    setSessionRole('Admin');
    setLoading(false);
    useUIStore.getState().setActiveProject(getPrimaryDemoProject());
    qc.clear();
  }

  useEffect(() => {
    if (useAuthStore.getState().isDemoMode) {
      seedDemoEngagementData(false);
      if (useAuthStore.getState().user?.id !== DEMO_USER_PROFILE.id) {
        setUser(DEMO_USER_PROFILE);
      }
      if (!useUIStore.getState().activeProject) {
        const savedId = useUIStore.getState().activeProjectId;
        useUIStore.getState().setActiveProject(getInitialDemoProject(savedId));
      }
      setLoading(false);
    }

    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setDemoMode(false);
        await loadProfile(fbUser.uid, fbUser.email, fbUser.displayName);
      } else {
        // Never wipe an active client-side Demo Sandbox session when Firebase reports no user.
        if (!useAuthStore.getState().isDemoMode) {
          clearAuth();
        }
        setLoading(false);
      }
    });

    return () => unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function signIn(identifier: string, password: string) {
    if (isDemoCredentials(identifier, password)) {
      enterDemoMode();
      return;
    }
    assertAuthConfigured();
    const credential = await signInWithEmailAndPassword(auth, identifier.trim(), password);
    setDemoMode(false);
    useBillingStore.getState().reset();
    qc.clear();
    await loadProfile(credential.user.uid, credential.user.email, credential.user.displayName);
  }

  async function signUp(email: string, password: string, fullName: string) {
    assertAuthConfigured();
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (fullName) {
      await firebaseUpdateProfile(credential.user, { displayName: fullName });
    }
    setDemoMode(false);
    qc.clear();
    const profile = await upsertProfile({
      id: credential.user.uid,
      email: email.trim().toLowerCase(),
      full_name: fullName,
      avatar_url: null,
      job_title: 'Solution Architect',
    });
    setUser(profile);
  }

  async function signOut() {
    if (!useAuthStore.getState().isDemoMode && isFirebaseConfigured && auth) {
      await firebaseSignOut(auth);
    }
    clearAuth();
    resetCloudSyncState();
    useBillingStore.getState().reset();
    useUIStore.getState().setActiveProject(null);
    qc.clear();
  }

  async function resetPassword(email: string) {
    assertAuthConfigured();
    await sendPasswordResetEmail(auth, email.trim());
  }

  return { user, isLoading, isDemoMode, signIn, enterDemoMode, signUp, signOut, resetPassword };
}
