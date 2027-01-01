import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// Google OAuth access tokens expire after ~60 min; refresh proactively at 55 min.
const TOKEN_LIFETIME_MS = 55 * 60 * 1000;

function buildProvider(options?: { loginHint?: string | null; selectAccount?: boolean }) {
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  const params: Record<string, string> = {};
  if (options?.selectAccount) {
    // Only force account picker when the user explicitly clicks "Switch account".
    params.prompt = 'select_account';
  } else {
    // Avoid re-prompting or triggering unnecessary account selection when the session is active.
    params.prompt = '';
    if (options?.loginHint) {
      params.login_hint = options.loginHint;
    }
  }
  provider.setCustomParameters(params);
  return provider;
}

let isSigningIn = false;
// Strictly in-memory token cache — never persisted in localStorage/sessionStorage.
let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

function hasFreshToken(): boolean {
  return Boolean(cachedAccessToken && Date.now() < tokenExpiresAt);
}

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onReturningUserNeedsToken?: (user: User) => void,
  onSignedOut?: () => void,
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (hasFreshToken() && cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        tokenExpiresAt = 0;
        onReturningUserNeedsToken?.(user);
      }
    } else {
      cachedAccessToken = null;
      tokenExpiresAt = 0;
      onSignedOut?.();
    }
  });
};

export interface SignInOptions {
  loginHint?: string | null;
  selectAccount?: boolean;
}

export const googleSignIn = async (
  options?: SignInOptions,
): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const provider = buildProvider({
      loginHint: options?.loginHint ?? auth.currentUser?.email ?? null,
      selectAccount: options?.selectAccount ?? false,
    });
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain a Google access token. Please try signing in again.');
    }
    cachedAccessToken = credential.accessToken;
    tokenExpiresAt = Date.now() + TOKEN_LIFETIME_MS;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return hasFreshToken() ? cachedAccessToken : null;
};

export const isTokenFresh = (): boolean => hasFreshToken();

export const clearAccessToken = () => {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
};

export const logout = async () => {
  cachedAccessToken = null;
  tokenExpiresAt = 0;
  await auth.signOut();
};
