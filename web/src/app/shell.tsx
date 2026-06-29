import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Bot, ChevronDown, Command, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Logo } from '@/components/logo';
import { AgentPanel } from '@/components/agent-panel';
import { IconButton } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/lib/theme';
import { operationsNavigation, primaryNavigation, systemNavigation } from './navigation';

export function AppShell() {
  const { currentWorkspace, memberships, selectWorkspace, user, logout } = useAuth();
  const { resolved, toggle } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [agentOpen, setAgentOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearchOpen(true); }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'j') { event.preventDefault(); setAgentOpen((current) => !current); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const allNavigation = useMemo(() => [...primaryNavigation, ...operationsNavigation, ...systemNavigation], []);
  const searchResults = query.trim() ? allNavigation.filter((item) => `${item.label} ${item.description}`.toLowerCase().includes(query.toLowerCase())) : allNavigation.slice(0, 6);

  const group = (label: string, items: typeof primaryNavigation) => (
    <div className="nav-group">
      <span className="nav-label">{label}</span>
      {items.map((item) => <NavLink key={item.path} to={item.path} end={item.path === '/'} className={({ isActive }) => clsx('nav-item', isActive && 'active')}><item.icon size={17} /><span><strong>{item.label}</strong><small>{item.description}</small></span></NavLink>)}
    </div>
  );

  return (
    <div className={clsx('app-frame', mobileOpen && 'sidebar-open', agentOpen && 'agent-open')}>
      <div className="mobile-overlay" onClick={() => setMobileOpen(false)} />
      <aside className="sidebar">
        <div className="sidebar-brand"><Logo /><IconButton className="mobile-close" label="Close menu" onClick={() => setMobileOpen(false)}><X size={18} /></IconButton></div>
        <div className="workspace-select-wrap">
          <label>Workspace</label>
          <div className="workspace-select"><select aria-label="Workspace" value={currentWorkspace?.id ?? ''} onChange={(event) => selectWorkspace(event.target.value)}>{memberships.map((item) => <option key={item.workspace.id} value={item.workspace.id}>{item.workspace.name}</option>)}</select><ChevronDown size={14} /></div>
        </div>
        <nav className="sidebar-nav">{group('Workspace', primaryNavigation)}{group('Operations', operationsNavigation)}{group('System', systemNavigation)}</nav>
        <div className="sidebar-footer">
          <div className="user-block"><span>{user?.name?.charAt(0).toUpperCase() || 'U'}</span><div><strong>{user?.name || 'User'}</strong><small>{user?.email}</small></div><button type="button" onClick={logout} aria-label="Sign out"><LogOut size={16} /></button></div>
          <p>SearchWeave OS v0.5.0<br />By Mohamed Yazeed Faumy</p>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <IconButton className="menu-button" label="Open menu" onClick={() => setMobileOpen(true)}><Menu size={19} /></IconButton>
          <button className="global-search" type="button" onClick={() => setSearchOpen(true)}><Search size={17} /><span>Search pages, sites, content…</span><kbd><Command size={12} />K</kbd></button>
          <div className="topbar-actions">
            <IconButton label={resolved === 'dark' ? 'Use light theme' : 'Use dark theme'} onClick={toggle}>{resolved === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</IconButton>
            <IconButton label="Notifications"><Bell size={18} /></IconButton>
            <button className="agent-trigger" type="button" onClick={() => setAgentOpen((current) => !current)}><Bot size={17} /><span>AI Agent</span><kbd>⌘J</kbd></button>
          </div>
        </header>
        <main className="page-content"><Outlet /></main>
      </div>
      <AgentPanel open={agentOpen} onClose={() => setAgentOpen(false)} />
      {searchOpen ? (
        <div className="command-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
          <section className="command-palette" role="dialog" aria-modal="true" aria-label="Global search">
            <div className="command-input"><Search size={18} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search SearchWeave OS…" /><button type="button" onClick={() => setSearchOpen(false)}>Esc</button></div>
            <div className="command-results">{searchResults.map((item) => <button type="button" key={item.path} onClick={() => { navigate(item.path); setSearchOpen(false); setQuery(''); }}><item.icon size={18} /><span><strong>{item.label}</strong><small>{item.description}</small></span></button>)}</div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
