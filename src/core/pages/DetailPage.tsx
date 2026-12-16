import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../ui/Icon';
import { Badge, EmptyState, Modal, Spinner, Tabs } from '../ui/ui';
import { useRows } from '../hooks';
import { useToast } from '../toast';
import { fmtDateTime } from '../format';
import type { ModuleBundle } from '../types';
import { valueNode } from './valueNode';

type Tab = 'overview' | 'activity' | 'related' | 'raw';

export function DetailPage({ bundle, id }: { bundle: ModuleBundle; id: string }) {
  const { meta, collection } = bundle;
  const snap = useRows(collection);
  const navigate = useNavigate();
  const toast = useToast();
  const base = `/m/${meta.slug}`;
  const [tab, setTab] = useState<Tab>('overview');
  const [confirm, setConfirm] = useState(false);

  const index = snap.rows.findIndex((r) => r.id === id);
  const row = index >= 0 ? snap.rows[index] : undefined;

  const alerts = useMemo(() => {
    if (!row) return [];
    return bundle.rules.flatMap((rule) => {
      const msg = rule.test(row);
      return msg ? [{ key: rule.key, severity: rule.severity, label: rule.label, message: msg }] : [];
    });
  }, [row, bundle.rules]);

  const related = useMemo(() => {
    if (!row) return [];
    const key = meta.fields.find((f) => f.key === 'region') ? 'region' : meta.statusField;
    return snap.rows.filter((r) => r.id !== row.id && r[key] === row[key]).slice(0, 8);
  }, [row, snap.rows, meta]);

  if (!snap.loaded) return <Spinner label="Loading record" />;
  if (!row) {
    return (
      <EmptyState
        title="Record not found"
        hint={`No ${meta.name.toLowerCase()} with id ${id}. It may have been deleted.`}
        action={
          <Link className="btn" to={base}>
            Back to {meta.plural.toLowerCase()}
          </Link>
        }
      />
    );
  }

  const prev = index > 0 ? snap.rows[index - 1] : undefined;
  const next = index < snap.rows.length - 1 ? snap.rows[index + 1] : undefined;
  const title = String(row.name ?? row.id);
  const history = collection.history().filter((h) => h.id === id);

  return (
    <section>
      <div className="detail-head">
        <div>
          <Link to={base} className="back-link">
            <Icon name="arrowLeft" size={14} /> {meta.plural}
          </Link>
          <h2>{title}</h2>
          <div className="row-gap">
            <span className="mono muted">{row.id}</span>
            <Badge value={String(row[meta.statusField])} />
          </div>
        </div>
        <div className="row-gap wrap">
          <button className="btn btn-ghost" disabled={!prev} onClick={() => prev && navigate(`${base}/${prev.id}`)}>
            <Icon name="arrowLeft" size={16} /> Prev
          </button>
          <button className="btn btn-ghost" disabled={!next} onClick={() => next && navigate(`${base}/${next.id}`)}>
            Next <Icon name="arrowRight" size={16} />
          </button>
          <button className="btn btn-ghost" onClick={() => navigate(`${base}/new?from=${row.id}`)}>
            <Icon name="copy" size={16} /> Duplicate
          </button>
          <Link className="btn" to={`${base}/${row.id}/edit`}>
            <Icon name="edit" size={16} /> Edit
          </Link>
          <button className="btn btn-danger" onClick={() => setConfirm(true)}>
            <Icon name="trash" size={16} /> Delete
          </button>
        </div>
      </div>

      {alerts.length > 0 && (
        <div className="alerts" role="region" aria-label="Alerts">
          {alerts.map((a) => (
            <div key={a.key} className={`alert alert-${a.severity}`}>
              <Icon name="alert" size={16} />
              <div>
                <strong>{a.label}</strong>
                <span>{a.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'activity', label: `Activity (${history.length})` },
          { id: 'related', label: `Related (${related.length})` },
          { id: 'raw', label: 'Raw data' }
        ]}
      />

      {tab === 'overview' && (
        <dl className="fields">
          {meta.fields.map((f) => (
            <div key={f.key} className="field-item">
              <dt>{f.label}</dt>
              <dd>{valueNode(f, row)}</dd>
            </div>
          ))}
        </dl>
      )}
      {tab === 'activity' &&
        (history.length === 0 ? (
          <EmptyState title="No activity yet" hint="Edits made in this browser appear here." />
        ) : (
          <ul className="timeline">
            {history.map((h, i) => (
              <li key={`${h.at}-${i}`}>
                <Badge value={h.action} tone="info" /> {h.summary} <span className="muted">{fmtDateTime(h.at)}</span>
              </li>
            ))}
          </ul>
        ))}
      {tab === 'related' &&
        (related.length === 0 ? (
          <EmptyState title="Nothing related" hint="No other records share this region or status." />
        ) : (
          <ul className="related">
            {related.map((r) => (
              <li key={r.id}>
                <Link to={`${base}/${r.id}`}>{String(r.name ?? r.id)}</Link>
                <span className="muted mono">{r.id}</span>
                <Badge value={String(r[meta.statusField])} />
              </li>
            ))}
          </ul>
        ))}
      {tab === 'raw' && <pre className="raw">{JSON.stringify(row, null, 2)}</pre>}

      {confirm && (
        <Modal
          title={`Delete ${meta.name.toLowerCase()}`}
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  collection.remove(row.id);
                  toast.push(`Deleted ${title}`);
                  navigate(base);
                }}
              >
                Delete
              </button>
            </>
          }
        >
          <p>
            Delete <strong>{title}</strong>? This cannot be undone, but demo data can be restored from Settings.
          </p>
        </Modal>
      )}
    </section>
  );
}
