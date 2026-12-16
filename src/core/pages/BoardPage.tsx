import { useState } from 'react';
import { Link } from 'react-router';
import { Badge, Spinner } from '../ui/ui';
import { useRows } from '../hooks';
import { useToast } from '../toast';
import type { ModuleBundle } from '../types';

export function BoardPage({ bundle }: { bundle: ModuleBundle }) {
  const { meta, collection } = bundle;
  const snap = useRows(collection);
  const toast = useToast();
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const base = `/m/${meta.slug}`;

  if (!snap.loaded) return <Spinner label="Loading board" />;

  function move(id: string, status: string) {
    const row = collection.get(id);
    if (!row || row[meta.statusField] === status) return;
    collection.update(id, { [meta.statusField]: status } as never);
    toast.push(`Moved to ${status}`);
  }

  return (
    <section>
      <p className="muted">Drag cards between columns, or use the menu on each card. Each lane shows up to 30 cards.</p>
      <div className="board">
        {meta.statusOptions.map((status) => {
          const cards = snap.rows.filter((r) => r[meta.statusField] === status);
          return (
            <div
              key={status}
              className={over === status ? 'lane over' : 'lane'}
              data-lane={status}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={() => setOver((o) => (o === status ? null : o))}
              onDrop={() => {
                if (dragId) move(dragId, status);
                setDragId(null);
                setOver(null);
              }}
            >
              <div className="lane-head">
                <Badge value={status} />
                <span className="muted">{cards.length}</span>
              </div>
              {cards.slice(0, 30).map((r) => (
                <article key={r.id} className="card-item" draggable onDragStart={() => setDragId(r.id)} onDragEnd={() => setDragId(null)}>
                  <Link to={`${base}/${r.id}`}>{String(r.name ?? r.id)}</Link>
                  <div className="muted mono">{r.id}</div>
                  {r.priority !== undefined && <Badge value={String(r.priority)} />}
                  <select aria-label={`Move ${r.id}`} value={status} onChange={(e) => move(r.id, e.target.value)}>
                    {meta.statusOptions.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </article>
              ))}
              {cards.length > 30 && <p className="muted">+ {cards.length - 30} more in the list view</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
