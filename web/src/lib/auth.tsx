import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getAccessToken, setAccessToken } from './api';
import type { SetupStatus, User, Workspace, WorkspaceMembership } from '@/types';

type AuthContextValue = {
  ready: boolean;
  setup: SetupStatus | null;
  user: User | null;
  memberships: WorkspaceMembership[];
  currentWorkspace: Workspace | null;
  currentWorkspaceId: string | null;
  authenticated: boolean;
  login: (email: string, password: string) => Promise<Workspace | null>;
  bootstrap: (input: { email: string; password: string; name: string; bootstrapToken?: string }) => Promise<Workspace>;
  logout: () => void;
  refresh: () => Promise<void>;
  selectWorkspace: (workspaceId: string) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [setup, setSetup] = useState<SetupStatus | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [memberships, setMemberships] = useState<WorkspaceMembership[]>([]);
  const [currentWorkspaceId, setCurrentWorkspaceId] = useState<string | null>(() => localStorage.getItem('searchweave.workspaceId'));

  const clear = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setMemberships([]);
    setCurrentWorkspaceId(null);
    localStorage.removeItem('searchweave.workspaceId');
  }, []);

  const loadSession = useCallback(async () => {
    if (!getAccessToken()) {
      setUser(null);
      setMemberships([]);
      return;
    }
    const [nextUser, nextMemberships] = await Promise.all([
      api.get<User>('/auth/me'),
      api.get<WorkspaceMembership[]>('/workspaces'),
    ]);
    setUser(nextUser);
    setMemberships(nextMemberships);
    const stored = localStorage.getItem('searchweave.workspaceId');
    const validStored = nextMemberships.some((item) => item.workspace.id === stored);
    const nextWorkspaceId = validStored ? stored : nextMemberships[0]?.workspace.id ?? null;
    setCurrentWorkspaceId(nextWorkspaceId);
    if (nextWorkspaceId) localStorage.setItem('searchweave.workspaceId', nextWorkspaceId);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const setupStatus = await api.get<SetupStatus>('/setup/status');
      setSetup(setupStatus);
      if (setupStatus.initialized && getAccessToken()) await loadSession();
    } catch {
      setSetup(null);
      if (getAccessToken()) await loadSession().catch(clear);
    }
  }, [clear, loadSession]);

  useEffect(() => {
    void refresh().finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    const handler = () => clear();
    window.addEventListener('searchweave:unauthorized', handler);
    return () => window.removeEventListener('searchweave:unauthorized', handler);
  }, [clear]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.post<{ user: User; accessToken: string }>('/auth/login', { email, password });
    setAccessToken(result.accessToken);
    setUser(result.user);
    await loadSession();
    const items = await api.get<WorkspaceMembership[]>('/workspaces');
    setMemberships(items);
    const workspace = items[0]?.workspace ?? null;
    if (workspace) {
      setCurrentWorkspaceId(workspace.id);
      localStorage.setItem('searchweave.workspaceId', workspace.id);
    }
    return workspace;
  }, [loadSession]);

  const bootstrap = useCallback(async (input: { email: string; password: string; name: string; bootstrapToken?: string }) => {
    const result = await api.post<{ user: User; workspace: Workspace; accessToken: string }>('/auth/bootstrap', input);
    setAccessToken(result.accessToken);
    setUser(result.user);
    setMemberships([{ role: 'OWNER', workspace: result.workspace }]);
    setCurrentWorkspaceId(result.workspace.id);
    localStorage.setItem('searchweave.workspaceId', result.workspace.id);
    setSetup((current) => current ? { ...current, initialized: true, next: 'login' } : current);
    return result.workspace;
  }, []);

  const logout = useCallback(() => clear(), [clear]);
  const selectWorkspace = useCallback((workspaceId: string) => {
    setCurrentWorkspaceId(workspaceId);
    localStorage.setItem('searchweave.workspaceId', workspaceId);
  }, []);

  const currentWorkspace = memberships.find((item) => item.workspace.id === currentWorkspaceId)?.workspace ?? memberships[0]?.workspace ?? null;

  const value = useMemo<AuthContextValue>(() => ({
    ready,
    setup,
    user,
    memberships,
    currentWorkspace,
    currentWorkspaceId: currentWorkspace?.id ?? null,
    authenticated: Boolean(user && getAccessToken()),
    login,
    bootstrap,
    logout,
    refresh,
    selectWorkspace,
  }), [ready, setup, user, memberships, currentWorkspace, login, bootstrap, logout, refresh, selectWorkspace]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
