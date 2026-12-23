import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  apiAddComment,
  apiAdminDeleteComment,
  apiAdminDeleteItem,
  apiAdminList,
  apiAdminStatus,
  apiCreateItem,
  apiListItems,
  apiLogin,
  apiNotifyPoster,
  apiReportItem,
  apiResolveItem,
  apiToggleLike,
  getEnvApiUrl,
  type BackendContext,
} from './lib/api';
import { googleSignIn, googleSignOut, initAuth } from './lib/auth';
import type {
  BackendMode,
  ConfirmDialogState,
  CreateItemPayload,
  ItemStatus,
  ItemType,
  LostFoundItem,
  SheetMetadata,
} from './lib/types';
import { getShareUrl, normalizeBtId } from './lib/utils';
import {
  WorkspaceAuthError,
  connectExistingSpreadsheet,
  createCampusSpreadsheet,
  findCampusSpreadsheet,
} from './lib/workspace';
import { AdminPanel } from './components/AdminPanel';
import { ConfirmModal } from './components/ConfirmModal';
import { ConnectScreen } from './components/ConnectScreen';
import { ItemDetailsModal } from './components/ItemDetailsModal';
import { LoginScreen } from './components/LoginScreen';
import { PhotoLightbox } from './components/PhotoLightbox';
import { ReportFormModal } from './components/ReportFormModal';
import { StudentHome } from './components/StudentHome';
import { ToastHost, type ToastMessage, type ToastType } from './components/ToastHost';
import { WorkspaceSetupScreen } from './components/WorkspaceSetupScreen';

const SESSION_BT_ID_KEY = 'clf_bt_id';
const SESSION_API_URL_KEY = 'clf_apps_script_url';
const SESSION_SHEET_ID_KEY = 'clf_sheet_id';
const AUTO_REFRESH_MS = 30_000;

export default function App() {
  const envApiUrl = useMemo(() => getEnvApiUrl(), []);

  // Connection & Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [backendMode, setBackendMode] = useState<BackendMode>(() =>
    envApiUrl ? 'apps_script' : 'workspace'
  );
  const [appsScriptUrl, setAppsScriptUrl] = useState<string>(() => {
    return envApiUrl || sessionStorage.getItem(SESSION_API_URL_KEY) || '';
  });
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !envApiUrl);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null); // In-memory only
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Google Sheet setup state (Workspace mode)
  const [sheetMeta, setSheetMeta] = useState<SheetMetadata | null>(null);
  const [isSearchingSheet, setIsSearchingSheet] = useState(false);
  const [isSettingUpSheet, setIsSettingUpSheet] = useState(false);
  const [sheetSetupError, setSheetSetupError] = useState<string | null>(null);

  // Student / Admin session state
  const [studentId, setStudentId] = useState<string>(() => {
    return sessionStorage.getItem(SESSION_BT_ID_KEY) || '';
  });
  const [adminKey, setAdminKey] = useState<string>(''); // In-memory only!
  const [view, setView] = useState<'login' | 'student' | 'admin'>('login');
  const [forceAdminPrompt, setForceAdminPrompt] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Feed data state
  const [studentItems, setStudentItems] = useState<LostFoundItem[]>([]);
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentRefreshing, setStudentRefreshing] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);
  const [likingIds, setLikingIds] = useState<Set<string>>(new Set());

  // Admin data state
  const [adminItems, setAdminItems] = useState<LostFoundItem[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminRefreshing, setAdminRefreshing] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [adminLastUpdated, setAdminLastUpdated] = useState('');

  // UI overlays & modals
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportInitialType, setReportInitialType] = useState<ItemType>('lost');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [focusComments, setFocusComments] = useState(false);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isOffline, setIsOffline] = useState<boolean>(() => !navigator.onLine);

  // Refs for stale-response cancellation and deep linking
  const studentSeqRef = useRef(0);
  const adminSeqRef = useRef(0);
  const studentAbortRef = useRef<AbortController | null>(null);
  const adminAbortRef = useRef<AbortController | null>(null);
  const pendingDeepLinkItemIdRef = useRef<string | null>(null);

  const pushToast = useCallback((type: ToastType, text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const ctx = useMemo<BackendContext>(
    () => ({
      mode: backendMode,
      apiUrl: appsScriptUrl,
      accessToken,
      spreadsheetId: sheetMeta?.spreadsheetId ?? null,
    }),
    [backendMode, appsScriptUrl, accessToken, sheetMeta?.spreadsheetId]
  );

  // Handle online / offline status
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Parse hash routes (#admin and #item-ID)
  useEffect(() => {
    const parseHash = () => {
      const hash = window.location.hash || '';
      if (hash === '#admin') {
        setForceAdminPrompt(true);
        setView((curr) => (curr === 'admin' ? 'admin' : 'login'));
      } else if (hash.startsWith('#item-')) {
        const rawId = decodeURIComponent(hash.slice(6));
        if (rawId) {
          pendingDeepLinkItemIdRef.current = rawId;
          if (view === 'student') {
            setSelectedItemId(rawId);
          }
        }
      }
    };
    parseHash();
    window.addEventListener('hashchange', parseHash);
    return () => window.removeEventListener('hashchange', parseHash);
  }, [view]);

  // Initialize Firebase Auth listener (Workspace mode)
  useEffect(() => {
    const savedApiUrl = envApiUrl || sessionStorage.getItem(SESSION_API_URL_KEY) || '';
    if (savedApiUrl) {
      setBackendMode('apps_script');
      setAppsScriptUrl(savedApiUrl);
      setNeedsAuth(false);
      setIsCheckingAuth(false);
      const savedBt = sessionStorage.getItem(SESSION_BT_ID_KEY);
      if (savedBt && window.location.hash !== '#admin') {
        setStudentId(savedBt);
        setView('student');
      }
      return;
    }

    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setGoogleUser(signedInUser);
        setAccessToken(token);
        setBackendMode('workspace');
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
        setSheetMeta(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, [envApiUrl]);

  // Discover or reconnect Google Sheet after Google Sign-In
  useEffect(() => {
    if (backendMode !== 'workspace' || !accessToken || sheetMeta) return;

    let cancelled = false;
    const discover = async () => {
      setIsSearchingSheet(true);
      setSheetSetupError(null);
      try {
        const rememberedId = sessionStorage.getItem(SESSION_SHEET_ID_KEY);
        if (rememberedId) {
          try {
            const connected = await connectExistingSpreadsheet(accessToken, rememberedId);
            if (!cancelled) {
              setSheetMeta(connected);
              const savedBt = sessionStorage.getItem(SESSION_BT_ID_KEY);
              if (savedBt && window.location.hash !== '#admin') {
                setStudentId(savedBt);
                setView('student');
              }
              return;
            }
          } catch {
            sessionStorage.removeItem(SESSION_SHEET_ID_KEY);
          }
        }

        const existing = await findCampusSpreadsheet(accessToken);
        if (!cancelled && existing) {
          sessionStorage.setItem(SESSION_SHEET_ID_KEY, existing.spreadsheetId);
          setSheetMeta(existing);
          const savedBt = sessionStorage.getItem(SESSION_BT_ID_KEY);
          if (savedBt && window.location.hash !== '#admin') {
            setStudentId(savedBt);
            setView('student');
          }
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof WorkspaceAuthError) {
          setAccessToken(null);
          setNeedsAuth(true);
          setAuthNotice(err.message);
        } else {
          setSheetSetupError(
            err instanceof Error ? err.message : 'Could not check Google Drive for spreadsheets.'
          );
        }
      } finally {
        if (!cancelled) setIsSearchingSheet(false);
      }
    };

    discover();
    return () => {
      cancelled = true;
    };
  }, [backendMode, accessToken, sheetMeta]);

  const handleWorkspaceAuthError = useCallback(
    (err: unknown): boolean => {
      if (err instanceof WorkspaceAuthError) {
        setAccessToken(null);
        setSheetMeta(null);
        setNeedsAuth(true);
        setAuthNotice(err.message);
        setView('login');
        pushToast('error', err.message);
        return true;
      }
      return false;
    },
    [pushToast]
  );

  // Fetch Student Feed (ignores stale responses)
  const fetchStudentItems = useCallback(
    async (opts: { background?: boolean } = {}) => {
      if (!studentId || (backendMode === 'workspace' && (!accessToken || !sheetMeta))) return;
      if (backendMode === 'apps_script' && !appsScriptUrl) return;

      studentAbortRef.current?.abort();
      const controller = new AbortController();
      studentAbortRef.current = controller;
      const seq = ++studentSeqRef.current;

      if (opts.background) {
        setStudentRefreshing(true);
      } else {
        setStudentLoading(true);
      }
      setStudentError(null);

      try {
        const list = await apiListItems(ctx, studentId, controller.signal);
        if (seq !== studentSeqRef.current) return; // Ignore stale response
        setStudentItems(list);

        if (pendingDeepLinkItemIdRef.current) {
          const targetId = pendingDeepLinkItemIdRef.current;
          pendingDeepLinkItemIdRef.current = null;
          const found = list.find((x) => x.id === targetId);
          if (found) {
            setSelectedItemId(found.id);
          } else {
            pushToast('info', 'That shared item could not be found or is no longer open.');
          }
        }
      } catch (err) {
        if (seq !== studentSeqRef.current) return;
        if ((err as Error).name === 'AbortError') return;
        if (handleWorkspaceAuthError(err)) return;
        setStudentError(err instanceof Error ? err.message : 'Failed to load items.');
      } finally {
        if (seq === studentSeqRef.current) {
          setStudentLoading(false);
          setStudentRefreshing(false);
        }
      }
    },
    [studentId, backendMode, accessToken, sheetMeta, appsScriptUrl, ctx, handleWorkspaceAuthError, pushToast]
  );

  // Fetch Admin List (ignores stale responses)
  const fetchAdminItems = useCallback(
    async (opts: { background?: boolean; keyOverride?: string } = {}) => {
      const activeKey = opts.keyOverride ?? adminKey;
      if (backendMode === 'apps_script' && !activeKey) return;
      if (backendMode === 'workspace' && (!accessToken || !sheetMeta)) return;

      adminAbortRef.current?.abort();
      const controller = new AbortController();
      adminAbortRef.current = controller;
      const seq = ++adminSeqRef.current;

      if (opts.background) {
        setAdminRefreshing(true);
      } else {
        setAdminLoading(true);
      }
      setAdminError(null);

      try {
        const list = await apiAdminList(ctx, activeKey, controller.signal);
        if (seq !== adminSeqRef.current) return;
        setAdminItems(list);
        setAdminLastUpdated(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        );
      } catch (err) {
        if (seq !== adminSeqRef.current) return;
        if ((err as Error).name === 'AbortError') return;
        if (handleWorkspaceAuthError(err)) return;
        setAdminError(err instanceof Error ? err.message : 'Failed to load admin list.');
      } finally {
        if (seq === adminSeqRef.current) {
          setAdminLoading(false);
          setAdminRefreshing(false);
        }
      }
    },
    [adminKey, backendMode, accessToken, sheetMeta, ctx, handleWorkspaceAuthError]
  );

  // Load items when entering Student view
  useEffect(() => {
    if (view === 'student' && studentId) {
      fetchStudentItems({ background: false });
    }
  }, [view, studentId, fetchStudentItems]);

  // 30-second auto-refresh ONLY while tab is visible
  useEffect(() => {
    if (view !== 'student' && view !== 'admin') return;
    if (isOffline) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (view === 'student') {
        fetchStudentItems({ background: true });
      } else if (view === 'admin') {
        fetchAdminItems({ background: true });
      }
    }, AUTO_REFRESH_MS);

    return () => window.clearInterval(timer);
  }, [view, isOffline, fetchStudentItems, fetchAdminItems]);

  // Google Sign-In handler
  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      sessionStorage.removeItem(SESSION_API_URL_KEY);
      setAppsScriptUrl('');
      setBackendMode('workspace');
      setGoogleUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      pushToast('success', 'Connected to Google Sheets and Google Drive.');
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.';
      setAuthNotice(message);
    } finally {
      setIsSigningIn(false);
    }
  };

  // Apps Script URL connect handler
  const handleConnectAppsScript = (url: string) => {
    sessionStorage.setItem(SESSION_API_URL_KEY, url);
    setAppsScriptUrl(url);
    setBackendMode('apps_script');
    setNeedsAuth(false);
    setAuthNotice(null);
    setView('login');
    pushToast('success', 'Connected to Apps Script Web App API.');
  };

  // Create new Google Sheet handler
  const handleCreateSheet = async () => {
    if (!accessToken) return;
    setIsSettingUpSheet(true);
    setSheetSetupError(null);
    try {
      const meta = await createCampusSpreadsheet(accessToken);
      sessionStorage.setItem(SESSION_SHEET_ID_KEY, meta.spreadsheetId);
      setSheetMeta(meta);
      pushToast('success', 'Created Campus Lost & Found DB in your Google Drive.');
    } catch (err) {
      if (handleWorkspaceAuthError(err)) return;
      setSheetSetupError(err instanceof Error ? err.message : 'Could not create Google Sheet.');
    } finally {
      setIsSettingUpSheet(false);
    }
  };

  // Connect existing Google Sheet ID
  const handleConnectSheetId = async (spreadsheetId: string) => {
    if (!accessToken) return;
    setIsSettingUpSheet(true);
    setSheetSetupError(null);
    try {
      const meta = await connectExistingSpreadsheet(accessToken, spreadsheetId);
      sessionStorage.setItem(SESSION_SHEET_ID_KEY, meta.spreadsheetId);
      setSheetMeta(meta);
      pushToast('success', `Connected to "${meta.title}".`);
    } catch (err) {
      if (handleWorkspaceAuthError(err)) return;
      setSheetSetupError(
        err instanceof Error
          ? err.message
          : 'Could not open that spreadsheet. Verify the ID and sharing permissions.'
      );
    } finally {
      setIsSettingUpSheet(false);
    }
  };

  const handleFullDisconnect = async () => {
    studentAbortRef.current?.abort();
    adminAbortRef.current?.abort();
    sessionStorage.removeItem(SESSION_BT_ID_KEY);
    sessionStorage.removeItem(SESSION_API_URL_KEY);
    sessionStorage.removeItem(SESSION_SHEET_ID_KEY);
    setStudentId('');
    setAdminKey('');
    setStudentItems([]);
    setAdminItems([]);
    setSheetMeta(null);
    setAppsScriptUrl(envApiUrl);
    setView('login');
    setForceAdminPrompt(false);
    if (backendMode === 'workspace') {
      await googleSignOut();
      setGoogleUser(null);
      setAccessToken(null);
    }
    setNeedsAuth(true);
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  // Student BT ID login
  const handleStudentLogin = async (rawBtId: string): Promise<boolean> => {
    const cleaned = normalizeBtId(rawBtId);
    setLoginBusy(true);
    setLoginError(null);
    try {
      const { isAdmin } = await apiLogin(ctx, cleaned);
      if (isAdmin) {
        return true;
      }
      sessionStorage.setItem(SESSION_BT_ID_KEY, cleaned);
      setStudentId(cleaned);
      setForceAdminPrompt(false);
      setView('student');
      if (window.location.hash === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return false;
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed. Please try again.');
      return false;
    } finally {
      setLoginBusy(false);
    }
  };

  // Admin login (password kept strictly in memory)
  const handleAdminLogin = async (password: string) => {
    setLoginBusy(true);
    setLoginError(null);
    try {
      const list = await apiAdminList(ctx, password);
      setAdminKey(password);
      setAdminItems(list);
      setAdminLastUpdated(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      );
      setView('admin');
      setForceAdminPrompt(false);
    } catch (err) {
      if (handleWorkspaceAuthError(err)) return;
      setLoginError(err instanceof Error ? err.message : 'Invalid admin password.');
    } finally {
      setLoginBusy(false);
    }
  };

  // Logout (student/admin)
  const handleLogout = () => {
    studentAbortRef.current?.abort();
    adminAbortRef.current?.abort();
    sessionStorage.removeItem(SESSION_BT_ID_KEY);
    setStudentId('');
    setAdminKey('');
    setStudentItems([]);
    setAdminItems([]);
    setSelectedItemId(null);
    setReportModalOpen(false);
    setForceAdminPrompt(false);
    setView('login');
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    pushToast('info', 'Signed out.');
  };

  // Student interactions
  const handleLike = async (item: LostFoundItem) => {
    if (likingIds.has(item.id)) return;
    setLikingIds((prev) => new Set(prev).add(item.id));

    // Optimistic UI update
    const nextLiked = !item.liked;
    const nextLikes = Math.max(0, item.likes + (nextLiked ? 1 : -1));
    setStudentItems((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, liked: nextLiked, likes: nextLikes } : x))
    );

    try {
      await apiToggleLike(ctx, studentId, item.id);
    } catch (err) {
      // Revert optimistic update on failure
      setStudentItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, liked: item.liked, likes: item.likes } : x))
      );
      if (!handleWorkspaceAuthError(err)) {
        pushToast('error', err instanceof Error ? err.message : 'Could not update like.');
      }
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleShare = async (item: LostFoundItem) => {
    const url = getShareUrl(item.id);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Campus Lost & Found: ${item.title}`,
          text: `${item.type === 'found' ? 'Found' : 'Lost'} at ${item.location}: ${item.title}`,
          url,
        });
        return;
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
    }

    try {
      await navigator.clipboard.writeText(url);
      pushToast('success', 'Link copied to clipboard.');
    } catch {
      pushToast('info', `Share link: ${url}`);
    }
  };

  const handleCreateReport = async (payload: CreateItemPayload) => {
    await apiCreateItem(ctx, studentId, payload);
    pushToast(
      'success',
      payload.type === 'found' ? 'Found item posted live.' : 'Lost item posted live.'
    );
    await fetchStudentItems({ background: true });
  };

  const handleAddComment = async (itemId: string, name: string, text: string) => {
    await apiAddComment(ctx, studentId, itemId, name, text);
    pushToast('success', 'Comment added.');
    await fetchStudentItems({ background: true });
  };

  const handleNotifyPoster = async (
    item: LostFoundItem,
    name: string,
    email: string,
    text: string
  ) => {
    const res = await apiNotifyPoster(ctx, studentId, item.id, name, email, text);
    if (res.sentViaEmail) {
      pushToast('success', 'Notification email sent to the poster.');
    } else {
      pushToast('success', 'Contact notice posted as a comment on this item.');
      await fetchStudentItems({ background: true });
    }
  };

  const handleResolveItem = async (item: LostFoundItem, pin: string) => {
    await apiResolveItem(ctx, studentId, item.id, pin);
    pushToast('success', 'Marked as returned. Thank you for updating the board!');
    await fetchStudentItems({ background: true });
  };

  const handleRequestReportPost = (item: LostFoundItem) => {
    setConfirmDialog({
      title: 'Report this post?',
      description: `Flag "${item.title}" for campus admin review? Use this only for spam, inaccurate details, or inappropriate content.`,
      confirmLabel: 'Report post',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await apiReportItem(ctx, studentId, item.id);
          pushToast('success', 'Post reported for admin review.');
        } catch (err) {
          if (!handleWorkspaceAuthError(err)) {
            pushToast('error', err instanceof Error ? err.message : 'Could not report post.');
          }
        }
      },
    });
  };

  // Admin moderation actions (all with explicit confirmation!)
  const handleAdminStatusChange = (item: LostFoundItem, nextStatus: ItemStatus) => {
    if (item.status === nextStatus) return;
    setConfirmDialog({
      title: `Change status to "${nextStatus}"?`,
      description: `Update "${item.title}" from ${item.status} to ${nextStatus} in your Google Sheet?`,
      confirmLabel: `Set ${nextStatus}`,
      variant: nextStatus === 'hidden' ? 'danger' : 'primary',
      onConfirm: async () => {
        try {
          await apiAdminStatus(ctx, adminKey, item.id, nextStatus);
          pushToast('success', `Status updated to ${nextStatus}.`);
          await fetchAdminItems({ background: true });
        } catch (err) {
          if (!handleWorkspaceAuthError(err)) {
            pushToast('error', err instanceof Error ? err.message : 'Could not update status.');
          }
        }
      },
    });
  };

  const handleAdminDeleteItem = (item: LostFoundItem) => {
    setConfirmDialog({
      title: 'Delete this post permanently?',
      description: `Delete "${item.title}", its ${item.comments.length} comment(s), and its Google Drive photo? This action cannot be undone.`,
      confirmLabel: 'Delete post',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await apiAdminDeleteItem(ctx, adminKey, item.id);
          pushToast('success', 'Post deleted.');
          await fetchAdminItems({ background: true });
        } catch (err) {
          if (!handleWorkspaceAuthError(err)) {
            pushToast('error', err instanceof Error ? err.message : 'Could not delete post.');
          }
        }
      },
    });
  };

  const handleAdminDeleteComment = (
    item: LostFoundItem,
    commentId: string,
    authorName: string
  ) => {
    setConfirmDialog({
      title: 'Delete this comment?',
      description: `Remove ${authorName}'s comment from "${item.title}" in Google Sheets? This cannot be undone.`,
      confirmLabel: 'Delete comment',
      variant: 'danger',
      onConfirm: async () => {
        try {
          await apiAdminDeleteComment(ctx, adminKey, commentId);
          pushToast('success', 'Comment deleted.');
          await fetchAdminItems({ background: true });
        } catch (err) {
          if (!handleWorkspaceAuthError(err)) {
            pushToast('error', err instanceof Error ? err.message : 'Could not delete comment.');
          }
        }
      },
    });
  };

  const selectedItem = useMemo(
    () => studentItems.find((x) => x.id === selectedItemId) ?? null,
    [studentItems, selectedItemId]
  );

  // Initial auth check spinner
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-[#F6F7FA] flex flex-col items-center justify-center gap-3 text-sm text-[#556275]">
        <Loader2 className="h-7 w-7 animate-spin text-[#4C6B8A]" />
        <span>Checking connection...</span>
      </div>
    );
  }

  // Signed-out connect screen (zero fake data)
  if (needsAuth) {
    return (
      <>
        <ConnectScreen
          envApiUrl={envApiUrl}
          initialApiUrl={appsScriptUrl}
          isSigningIn={isSigningIn}
          authNotice={authNotice}
          onGoogleSignIn={handleGoogleSignIn}
          onConnectAppsScript={handleConnectAppsScript}
        />
        <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Google Workspace sheet setup (only in Workspace mode if no sheet connected yet)
  if (backendMode === 'workspace' && !sheetMeta) {
    return (
      <>
        <WorkspaceSetupScreen
          userEmail={googleUser?.email || 'your Google account'}
          isSearching={isSearchingSheet}
          isWorking={isSettingUpSheet}
          error={sheetSetupError}
          onCreateSheet={handleCreateSheet}
          onConnectSheetId={handleConnectSheetId}
          onSignOut={handleFullDisconnect}
        />
        <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Student / Admin Login Screen
  if (view === 'login') {
    return (
      <>
        <LoginScreen
          mode={backendMode}
          sheetMeta={sheetMeta}
          forceAdminPrompt={forceAdminPrompt}
          isSubmitting={loginBusy}
          error={loginError}
          onStudentLogin={handleStudentLogin}
          onAdminLogin={handleAdminLogin}
          onSwitchConnection={() => {
            if (backendMode === 'workspace') {
              sessionStorage.removeItem(SESSION_SHEET_ID_KEY);
              setSheetMeta(null);
            } else {
              handleFullDisconnect();
            }
          }}
          onClearError={() => setLoginError(null)}
          onCancelAdminHash={() => {
            setForceAdminPrompt(false);
            if (window.location.hash === '#admin') {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }
          }}
        />
        <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Admin Panel
  if (view === 'admin') {
    return (
      <>
        <AdminPanel
          items={adminItems}
          loading={adminLoading}
          refreshing={adminRefreshing}
          error={adminError}
          isOffline={isOffline}
          lastUpdatedLabel={adminLastUpdated}
          sheetMeta={sheetMeta}
          onRefresh={() => fetchAdminItems({ background: true })}
          onZoomPhoto={(src, alt) => setLightbox({ src, alt })}
          onStatusChange={handleAdminStatusChange}
          onDeleteItem={handleAdminDeleteItem}
          onDeleteComment={handleAdminDeleteComment}
          onBackToFeed={() => {
            if (studentId) {
              setView('student');
            } else {
              setView('login');
            }
          }}
          onLogout={handleLogout}
        />
        <ConfirmModal dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
        <PhotoLightbox
          src={lightbox?.src ?? null}
          alt={lightbox?.alt ?? ''}
          onClose={() => setLightbox(null)}
        />
        <ToastHost toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  // Student Home & Modals
  return (
    <>
      <StudentHome
        items={studentItems}
        loading={studentLoading}
        refreshing={studentRefreshing}
        error={studentError}
        isOffline={isOffline}
        sheetMeta={sheetMeta}
        likingIds={likingIds}
        onRefresh={() => fetchStudentItems({ background: true })}
        onRetry={() => fetchStudentItems({ background: false })}
        onOpenReport={(type) => {
          setReportInitialType(type);
          setReportModalOpen(true);
        }}
        onOpenDetails={(item, shouldFocusComments = false) => {
          setFocusComments(shouldFocusComments);
          setSelectedItemId(item.id);
        }}
        onLike={handleLike}
        onShare={handleShare}
        onOpenAdmin={() => {
          setForceAdminPrompt(true);
          setLoginError(null);
          setView('login');
          window.location.hash = '#admin';
        }}
        onLogout={handleLogout}
      />

      <ReportFormModal
        isOpen={reportModalOpen}
        initialType={reportInitialType}
        allItems={studentItems}
        mode={backendMode}
        onClose={() => setReportModalOpen(false)}
        onSubmit={handleCreateReport}
        onSelectMatch={(matchItem) => {
          setReportModalOpen(false);
          setFocusComments(false);
          setSelectedItemId(matchItem.id);
        }}
      />

      <ItemDetailsModal
        item={selectedItem}
        allItems={studentItems}
        mode={backendMode}
        focusComments={focusComments}
        isLiking={selectedItem ? likingIds.has(selectedItem.id) : false}
        onClose={() => {
          setSelectedItemId(null);
          setFocusComments(false);
          if (window.location.hash.startsWith('#item-')) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
        }}
        onZoomPhoto={(src, alt) => setLightbox({ src, alt })}
        onLike={handleLike}
        onShare={handleShare}
        onComment={handleAddComment}
        onNotify={handleNotifyPoster}
        onResolve={handleResolveItem}
        onRequestReport={handleRequestReportPost}
        onSelectMatch={(matchItem) => {
          setFocusComments(false);
          setSelectedItemId(matchItem.id);
        }}
      />

      <ConfirmModal dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />
      <PhotoLightbox
        src={lightbox?.src ?? null}
        alt={lightbox?.alt ?? ''}
        onClose={() => setLightbox(null)}
      />
      <ToastHost toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
