import { Link } from 'react-router';
import { Badge, EmptyState, Spinner } from '../ui/ui';
import { useRows } from '../hooks';
import { fmtDateTime } from '../format';
import type { ModuleBundle } from '../types';

export function AuditPage({ bundle }: { bundle: ModuleBundle }) {
  const { meta, collection } = bundle;
  const snap = useRows(collection);
  if (!snap.loaded) return <Spinner label="Loading audit log" />;
  const entries = collection.history();
  if (!entries.length) {
    return <EmptyState title="No changes recorded" hint={`Create, edit, import or delete a ${meta.name.toLowerCase()} and the change shows up here.`} />;
  }
  return (
    <section>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>When</th>
              <th>Action</th>
              <th>Record</th>
              <th>Summary</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={`${e.at}-${i}`}>
                <td>{fmtDateTime(e.at)}</td>
                <td>
                  <Badge value={e.action} tone="info" />
                </td>
                <td>{collection.get(e.id) ? <Link to={`/m/${meta.slug}/${e.id}`}>{e.id}</Link> : <span className="mono">{e.id}</span>}</td>
                <td>{e.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
