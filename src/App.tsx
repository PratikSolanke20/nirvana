import React, { useCallback, useEffect, useState } from 'react';
import { AdminPortal } from './components/admin/AdminPortal';
import { CustomerView } from './components/customer/CustomerView';
import {
  checkDeveloperLicense,
  loadState,
  NirvanaState,
  subscribeToStateChanges,
  syncFromClientSheet,
} from './services/dataStore';

export function App() {
  const [state, setState] = useState<NirvanaState>(() => loadState());
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);
  const [tableToken, setTableToken] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('t');
  });

  const refreshState = useCallback(() => {
    setState(loadState());
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToStateChanges((nextState) => {
      setState(nextState);
    });

    const onPopState = () => {
      setPathname(window.location.pathname);
      const params = new URLSearchParams(window.location.search);
      setTableToken(params.get('t'));
    };

    window.addEventListener('popstate', onPopState);

    // Check remote license & sync client Google Sheet on startup if configured
    void checkDeveloperLicense().then(() => refreshState());
    void syncFromClientSheet().then(() => refreshState());

    return () => {
      unsubscribe();
      window.removeEventListener('popstate', onPopState);
    };
  }, [refreshState]);

  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    document.title = isAdminRoute
      ? 'Cafe Nirvana — Admin Portal'
      : 'Cafe Nirvana — Order & Smart Billing';
  }, [isAdminRoute]);

  const handleSelectDemoToken = (token: string) => {
    const nextUrl = `${window.location.pathname}?t=${encodeURIComponent(token)}`;
    window.history.pushState({}, '', nextUrl);
    setTableToken(token);
  };

  if (isAdminRoute) {
    return <AdminPortal state={state} onRefreshState={refreshState} />;
  }

  return (
    <CustomerView
      state={state}
      tableToken={tableToken}
      onSelectDemoToken={handleSelectDemoToken}
    />
  );
}

export default App;
