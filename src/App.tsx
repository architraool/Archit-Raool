import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiAdminList, apiList, isApiConfigured } from './api';
import { AdminPanel } from './components/AdminPanel';
import { LoginScreen } from './components/LoginScreen';
import { SetupScreen } from './components/SetupScreen';
import { StudentApp } from './components/StudentApp';
import { ToastContainer } from './components/Toast';
import { POLL_INTERVAL_MS, SESSION_BT_ID_KEY, parseHashRoute } from './constants';
import type { Item, ToastMessage } from './types';

function readStoredStudentId(): string | null {
  try {
    const val = window.sessionStorage.getItem(SESSION_BT_ID_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

function writeStoredStudentId(studentId: string | null): void {
  try {
    if (studentId) {
      window.sessionStorage.setItem(SESSION_BT_ID_KEY, studentId);
    } else {
      window.sessionStorage.removeItem(SESSION_BT_ID_KEY);
    }
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

export default function App() {
  const configured = isApiConfigured();

  const [studentId, setStudentId] = useState<string | null>(() => readStoredStudentId());
  // Admin password lives strictly in memory, never in sessionStorage/localStorage.
  const [adminKey, setAdminKey] = useState<string | null>(null);
  const [adminRouteRequested, setAdminRouteRequested] = useState<boolean>(
    () => parseHashRoute(window.location.hash).mode === 'admin'
  );
  const [pendingSharedItemId, setPendingSharedItemId] = useState<string | null>(() => {
    const route = parseHashRoute(window.location.hash);
    return route.mode === 'item' ? route.itemId : null;
  });

  const [studentItems, setStudentItems] = useState<Item[]>([]);
  const [studentLoading, setStudentLoading] = useState(false);
  const [studentRefreshing, setStudentRefreshing] = useState(false);
  const [studentError, setStudentError] = useState('');

  const [adminItems, setAdminItems] = useState<Item[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminRefreshing, setAdminRefreshing] = useState(false);
  const [adminError, setAdminError] = useState('');

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastSeqRef = useRef(0);
  const studentReqSeqRef = useRef(0);
  const adminReqSeqRef = useRef(0);
  const studentAbortRef = useRef<AbortController | null>(null);
  const adminAbortRef = useRef<AbortController | null>(null);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = ++toastSeqRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, tone === 'error' ? 5000 : 3400);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Track online / offline transitions
  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Watch hash routes (#admin and #item-ID)
  useEffect(() => {
    const onHashChange = () => {
      const route = parseHashRoute(window.location.hash);
      if (route.mode === 'admin') {
        setAdminRouteRequested(true);
      } else if (route.mode === 'item') {
        setPendingSharedItemId(route.itemId);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Fetch student items with stale-response protection
  const fetchStudentItems = useCallback(
    async (sid: string, mode: 'initial' | 'refresh' = 'refresh') => {
      studentAbortRef.current?.abort();
      const controller = new AbortController();
      studentAbortRef.current = controller;
      const reqSeq = ++studentReqSeqRef.current;

      if (mode === 'initial') {
        setStudentLoading(true);
      } else {
        setStudentRefreshing(true);
      }
      setStudentError('');

      try {
        const list = await apiList(sid, controller.signal);
        if (reqSeq !== studentReqSeqRef.current) return;
        setStudentItems(list);
      } catch (err) {
        if (err instanceof ApiError && err.isAborted) return;
        if (reqSeq !== studentReqSeqRef.current) return;
        const msg = err instanceof Error ? err.message : 'Failed to load items.';
        setStudentError(msg);
        if (mode === 'refresh') {
          pushToast(msg, 'error');
        }
      } finally {
        if (reqSeq === studentReqSeqRef.current) {
          setStudentLoading(false);
          setStudentRefreshing(false);
        }
      }
    },
    [pushToast]
  );

  // Fetch admin items with stale-response protection
  const fetchAdminItems = useCallback(
    async (key: string, mode: 'initial' | 'refresh' = 'refresh') => {
      adminAbortRef.current?.abort();
      const controller = new AbortController();
      adminAbortRef.current = controller;
      const reqSeq = ++adminReqSeqRef.current;

      if (mode === 'initial') {
        setAdminLoading(true);
      } else {
        setAdminRefreshing(true);
      }
      setAdminError('');

      try {
        const list = await apiAdminList(key, controller.signal);
        if (reqSeq !== adminReqSeqRef.current) return;
        setAdminItems(list);
      } catch (err) {
        if (err instanceof ApiError && err.isAborted) return;
        if (reqSeq !== adminReqSeqRef.current) return;
        const msg = err instanceof Error ? err.message : 'Failed to refresh admin data.';
        setAdminError(msg);
        if (mode === 'refresh') {
          pushToast(msg, 'error');
        }
      } finally {
        if (reqSeq === adminReqSeqRef.current) {
          setAdminLoading(false);
          setAdminRefreshing(false);
        }
      }
    },
    [pushToast]
  );

  // Load student items when signed in as student
  useEffect(() => {
    if (!configured || adminKey || !studentId) return;
    fetchStudentItems(studentId, 'initial');
    return () => {
      studentAbortRef.current?.abort();
    };
  }, [configured, adminKey, studentId, fetchStudentItems]);

  // 30-second polling only while the tab is visible (Student view)
  useEffect(() => {
    if (!configured || adminKey || !studentId) return;
    const tick = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchStudentItems(studentId, 'refresh');
      }
    };
    const timer = window.setInterval(tick, POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchStudentItems(studentId, 'refresh');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [configured, adminKey, studentId, fetchStudentItems]);

  // 30-second polling only while the tab is visible (Admin view)
  useEffect(() => {
    if (!configured || !adminKey) return;
    const tick = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchAdminItems(adminKey, 'refresh');
      }
    };
    const timer = window.setInterval(tick, POLL_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchAdminItems(adminKey, 'refresh');
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [configured, adminKey, fetchAdminItems]);

  const handleStudentLogin = (sid: string) => {
    writeStoredStudentId(sid);
    setAdminKey(null);
    setAdminRouteRequested(false);
    setStudentId(sid);
    setStudentItems([]);
    setStudentError('');
    if (window.location.hash === '#admin') {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // ignore
      }
    }
  };

  const handleAdminLogin = (key: string, initialItems: Item[]) => {
    setAdminKey(key);
    setAdminItems(initialItems);
    setAdminLoading(false);
    setAdminError('');
    setAdminRouteRequested(false);
  };

  const handleStudentLogout = () => {
    studentAbortRef.current?.abort();
    studentReqSeqRef.current += 1;
    writeStoredStudentId(null);
    setStudentId(null);
    setStudentItems([]);
    setStudentError('');
    setAdminRouteRequested(false);
    pushToast('Signed out.', 'info');
  };

  const handleAdminLogout = () => {
    adminAbortRef.current?.abort();
    adminReqSeqRef.current += 1;
    setAdminKey(null);
    setAdminItems([]);
    setAdminError('');
    setAdminRouteRequested(false);
    if (window.location.hash === '#admin') {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // ignore
      }
    }
    pushToast('Signed out of Admin Panel.', 'info');
  };

  const handleLoginModeChange = (adminMode: boolean) => {
    setAdminRouteRequested(adminMode);
    try {
      if (adminMode) {
        window.history.replaceState(null, '', '#admin');
      } else if (window.location.hash === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch {
      // ignore
    }
  };

  if (!configured) {
    return (
      <>
        <SetupScreen />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      {adminKey ? (
        <AdminPanel
          adminKey={adminKey}
          items={adminItems}
          loading={adminLoading}
          refreshing={adminRefreshing}
          error={adminError}
          isOffline={isOffline}
          onRefresh={() => fetchAdminItems(adminKey, 'refresh')}
          onLogout={handleAdminLogout}
          onToast={pushToast}
        />
      ) : studentId && !adminRouteRequested ? (
        <StudentApp
          studentId={studentId}
          items={studentItems}
          loading={studentLoading}
          refreshing={studentRefreshing}
          error={studentError}
          isOffline={isOffline}
          pendingSharedItemId={pendingSharedItemId}
          onClearPendingSharedItem={() => setPendingSharedItemId(null)}
          onItemsChange={setStudentItems}
          onRefresh={() => fetchStudentItems(studentId, 'refresh')}
          onLogout={handleStudentLogout}
          onToast={pushToast}
        />
      ) : (
        <LoginScreen
          initialAdminMode={adminRouteRequested}
          hasPendingSharedItem={Boolean(pendingSharedItemId)}
          isOffline={isOffline}
          onStudentLogin={handleStudentLogin}
          onAdminLogin={handleAdminLogin}
          onModeChange={handleLoginModeChange}
        />
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
