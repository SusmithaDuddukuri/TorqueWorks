import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { BarChart, Donut, LineChart, Sparkline } from '../charts';
import { Icon } from '../ui/Icon';
import { Badge, Spinner } from '../ui/ui';
import { loadBundle, useDocTitle, useRows } from '../hooks';
import { useAuth } from '../auth';
import { fmtNumber } from '../format';
import { groups, modules } from '../../modules/registry';
import type { ModuleBundle } from '../types';

const FEATURED = ['workshop', 'job-card', 'service-appointment', 'invoice', 'spare-part', 'customer-complaint'];

function Featured({ bundle }: { bundle: ModuleBundle }) {
  const snap = useRows(bundle.collection);
  const { meta } = bundle;
  const dist = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of snap.rows) m.set(String(r[meta.statusField]), (m.get(String(r[meta.statusField])) ?? 0) + 1);
    return [...m.entries()].map(([label, value]) => ({ label, value }));
  }, [snap.rows, meta.statusField]);
  const recent = useMemo(() => [...snap.rows].sort((a, b) => String(b.createdOn ?? '').localeCompare(String(a.createdOn ?? ''))).slice(0, 4), [snap.rows]);
  return (
    <div className="card featured">
      <div className="card-head">
        <h3>
          <Link to={`/m/${meta.slug}`}>{meta.plural}</Link>
        </h3>
        <span className="big">{snap.loaded ? fmtNumber(snap.rows.length) : '…'}</span>
      </div>
      {snap.loaded ? (
        <>
          <Donut data={dist} size={110} />
          <ul className="related tight">
            {recent.map((r) => (
              <li key={r.id}>
                <Link to={`/m/${meta.slug}/${r.id}`}>{String(r.name ?? r.id)}</Link>
                <Badge value={String(r[meta.statusField])} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <Spinner />
      )}
    </div>
  );
}

function useLiveLoad() {
  const [series, setSeries] = useState<number[]>(() => Array.from({ length: 24 }, (_, i) => 38 + Math.round(14 * Math.sin(i / 3.2)) + ((i * 7) % 6)));
  useEffect(() => {
    const t = setInterval(() => {
      setSeries((s) => [...s.slice(1), Math.max(6, s[s.length - 1]! + Math.round((Math.random() - 0.5) * 8))]);
    }, 2500);
    return () => clearInterval(t);
  }, []);
  return series;
}

export function Dashboard() {
  useDocTitle('Overview');
  const { user } = useAuth();
  const live = useLiveLoad();
  const [bundles, setBundles] = useState<ModuleBundle[]>([]);

  useEffect(() => {
    let alive = true;
    void Promise.all(FEATURED.map((s) => loadBundle(s))).then((b) => alive && setBundles(b));
    return () => {
      alive = false;
    };
  }, []);

  const fieldCount = modules.reduce((n, m) => n + m.fieldCount, 0);
  const groupBars = groups.map((g) => ({ label: g.name.split(' ')[0]!, value: modules.filter((m) => m.groupSlug === g.slug).length }));
  const hours = live.map((v, i) => ({ label: `${String((i + 1) % 24).padStart(2, '0')}:00`, value: v }));

  return (
    <div className="dashboard">
      <div className="hero">
        <div>
          <h1>Welcome back, {user?.name.split(' ')[0]}</h1>
          <p>One control room for workshops, job cards, spare parts, customers, billing, mechanics and quality. Pick a domain below, or press Ctrl K to jump anywhere.</p>
        </div>
        <div className="hero-stats">
          <div>
            <strong>{modules.length}</strong>
            <span>modules</span>
          </div>
          <div>
            <strong>{groups.length}</strong>
            <span>domains</span>
          </div>
          <div>
            <strong>{fmtNumber(fieldCount)}</strong>
            <span>fields</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h3>Jobs in progress today (simulated)</h3>
            <Sparkline values={live} />
          </div>
          <LineChart data={hours} />
        </div>
        <div className="card">
          <h3>Modules per domain</h3>
          <BarChart data={groupBars} color="#c2410c" />
        </div>
      </div>

      <h2 className="section-title">Domains</h2>
      <div className="group-cards">
        {groups.map((g) => (
          <Link key={g.slug} className="group-card" to={`/g/${g.slug}`}>
            <span className="module-icon">
              <Icon name={g.icon} size={22} />
            </span>
            <div>
              <h3>{g.name}</h3>
              <p className="muted">{g.description}</p>
              <small>{modules.filter((m) => m.groupSlug === g.slug).length} modules</small>
            </div>
          </Link>
        ))}
      </div>

      <h2 className="section-title">Live snapshots</h2>
      <div className="grid-3">
        {bundles.length === 0 ? <Spinner label="Loading snapshots" /> : bundles.map((b) => <Featured key={b.meta.slug} bundle={b} />)}
      </div>
    </div>
  );
}
