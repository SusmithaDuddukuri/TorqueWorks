import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Icon } from '../ui/Icon';
import { ErrorBoundary } from '../ui/ui';
import { useAuth } from '../auth';
import { useSettings } from '../settings';
import { findModule, groups, modules } from '../../modules/registry';
import { CommandPalette } from './CommandPalette';

const WATCHLIST = ['service-appointment', 'job-card', 'customer-complaint', 'safety-incident', 'reorder-alert'];

function groupOfPath(pathname: string): string | null {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'g') return parts[1] ?? null;
  if (parts[0] === 'm') return findModule(parts[1] ?? '')?.groupSlug ?? null;
  return null;
}

export function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { settings, update } = useSettings();
  const [navOpen, setNavOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [watchOpen, setWatchOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const g = groupOfPath(location.pathname);
    if (g) setOpen((o) => ({ ...o, [g]: true }));
    setNavOpen(false);
    setWatchOpen(false);
    setUserOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const visibleModules = useMemo(() => {
    const f = filter.trim().toLowerCase();
    if (!f) return null;
    return modules.filter((m) => m.name.toLowerCase().includes(f) || m.group.toLowerCase().includes(f));
  }, [filter]);

  const crumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    const out: { label: string; to?: string }[] = [{ label: 'Home', to: '/' }];
    if (parts[0] === 'g') {
      const g = groups.find((x) => x.slug === parts[1]);
      out.push({ label: g?.name ?? 'Group' });
    } else if (parts[0] === 'm') {
      const m = findModule(parts[1] ?? '');
      if (m) {
        out.push({ label: m.group, to: `/g/${m.groupSlug}` });
        out.push({ label: m.plural, to: `/m/${m.slug}` });
        if (parts[2]) out.push({ label: parts[2] === 'new' ? 'New' : ['analytics', 'board', 'audit'].includes(parts[2]) ? parts[2][0]!.toUpperCase() + parts[2].slice(1) : parts[2] });
        if (parts[3]) out.push({ label: parts[3][0]!.toUpperCase() + parts[3].slice(1) });
      }
    } else if (parts[0] === 'settings') {
      out.push({ label: 'Settings' });
    }
    return out;
  }, [location.pathname]);

  return (
    <div className="shell">
      <aside className={navOpen ? 'sidebar open' : 'sidebar'} aria-label="Primary">
        <Link to="/" className="brand">
          <span className="brand-mark">
            <Icon name="wrench" size={20} />
          </span>
          <span>
            TorqueWorks
            <small>Repair network ops</small>
          </span>
        </Link>
        <div className="side-search">
          <Icon name="search" size={16} />
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter modules" aria-label="Filter modules" />
        </div>
        <nav className="side-nav">
          <NavLink to="/" end className="side-link">
            <Icon name="dashboard" /> Overview
          </NavLink>
          <NavLink to="/settings" className="side-link">
            <Icon name="settings" /> Settings
          </NavLink>
          <div className="side-sep" />
          {visibleModules ? (
            <div className="side-group-body flat">
              {visibleModules.length === 0 && <p className="muted pad">No modules match.</p>}
              {visibleModules.map((m) => (
                <NavLink key={m.slug} to={`/m/${m.slug}`} className="side-sub">
                  {m.name}
                </NavLink>
              ))}
            </div>
          ) : (
            groups.map((g) => {
              const isOpen = !!open[g.slug];
              const mods = modules.filter((m) => m.groupSlug === g.slug);
              return (
                <div key={g.slug} className="side-group">
                  <button className="side-group-head" aria-expanded={isOpen} onClick={() => setOpen((o) => ({ ...o, [g.slug]: !o[g.slug] }))}>
                    <Icon name={g.icon} />
                    <span>{g.name}</span>
                    <span className="count">{mods.length}</span>
                    <span className={isOpen ? 'caret open' : 'caret'}>
                      <Icon name="chevron" size={14} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="side-group-body">
                      <NavLink to={`/g/${g.slug}`} end className="side-sub strong">
                        All {g.name.toLowerCase()}
                      </NavLink>
                      {mods.map((m) => (
                        <NavLink key={m.slug} to={`/m/${m.slug}`} className="side-sub">
                          {m.name}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </nav>
      </aside>
      {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} />}
      <div className="main">
        <header className="topbar">
          <button className="icon-btn mobile-only" aria-label="Open navigation" onClick={() => setNavOpen(true)}>
            <Icon name="menu" />
          </button>
          <ol className="crumbs" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <li key={`${c.label}-${i}`}>{c.to && i < crumbs.length - 1 ? <Link to={c.to}>{c.label}</Link> : <span aria-current={i === crumbs.length - 1 ? 'page' : undefined}>{c.label}</span>}</li>
            ))}
          </ol>
          <div className="top-actions">
            <button className="btn btn-ghost search-btn" onClick={() => setPaletteOpen(true)}>
              <Icon name="search" size={16} /> Search <kbd>Ctrl K</kbd>
            </button>
            <div className="menu-wrap">
              <button className="icon-btn" aria-label="Watchlist" aria-expanded={watchOpen} onClick={() => setWatchOpen((v) => !v)}>
                <Icon name="bell" />
              </button>
              {watchOpen && (
                <div className="popover">
                  <strong>Watchlist</strong>
                  {WATCHLIST.map((slug) => {
                    const m = findModule(slug);
                    return m ? (
                      <button key={slug} className="pop-item" onClick={() => navigate(`/m/${slug}`)}>
                        {m.plural}
                        <small>{m.group}</small>
                      </button>
                    ) : null;
                  })}
                </div>
              )}
            </div>
            <button className="icon-btn" aria-label="Toggle theme" onClick={() => update({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}>
              <Icon name={settings.theme === 'dark' ? 'sun' : 'moon'} />
            </button>
            <div className="menu-wrap">
              <button className="avatar" aria-label="Account menu" aria-expanded={userOpen} onClick={() => setUserOpen((v) => !v)}>
                {user?.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')}
              </button>
              {userOpen && (
                <div className="popover right">
                  <strong>{user?.name}</strong>
                  <small>{user?.role}</small>
                  <button className="pop-item" onClick={() => navigate('/settings')}>
                    Settings
                  </button>
                  <button
                    className="pop-item"
                    onClick={() => {
                      logout();
                      navigate('/login');
                    }}
                  >
                    <Icon name="logout" size={14} /> Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content" id="main">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
