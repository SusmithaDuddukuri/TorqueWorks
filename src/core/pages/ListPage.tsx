import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Icon } from '../ui/Icon';
import { EmptyState, Modal, Pagination, Spinner } from '../ui/ui';
import { useRows } from '../hooks';
import { useSettings } from '../settings';
import { useToast } from '../toast';
import { download, parseCsv, toCsv } from '../csv';
import type { FilterDef, FilterValue, ModuleBundle, Primitive, Row } from '../types';

function isActive(v: FilterValue | undefined): v is FilterValue {
  if (!v) return false;
  return !!(v.text || v.selected || v.min !== undefined || v.max !== undefined || v.from || v.to || v.bool !== undefined);
}

function FilterControl({ def, value, onChange }: { def: FilterDef; value: FilterValue; onChange: (v: FilterValue) => void }) {
  const id = `f-${def.key}`;
  switch (def.kind) {
    case 'select':
      return (
        <select id={id} value={value.selected ?? ''} onChange={(e) => onChange({ selected: e.target.value || undefined })}>
          <option value="">Any</option>
          {def.options?.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    case 'range':
      return (
        <div className="range">
          <input id={id} type="number" placeholder="Min" value={value.min ?? ''} onChange={(e) => onChange({ ...value, min: e.target.value === '' ? undefined : Number(e.target.value) })} />
          <input type="number" aria-label={`${def.label} maximum`} placeholder="Max" value={value.max ?? ''} onChange={(e) => onChange({ ...value, max: e.target.value === '' ? undefined : Number(e.target.value) })} />
        </div>
      );
    case 'dates':
      return (
        <div className="range">
          <input id={id} type="date" value={value.from ?? ''} onChange={(e) => onChange({ ...value, from: e.target.value || undefined })} />
          <input type="date" aria-label={`${def.label} to`} value={value.to ?? ''} onChange={(e) => onChange({ ...value, to: e.target.value || undefined })} />
        </div>
      );
    case 'bool':
      return (
        <select id={id} value={value.bool === undefined ? '' : value.bool ? 'yes' : 'no'} onChange={(e) => onChange({ bool: e.target.value === '' ? undefined : e.target.value === 'yes' })}>
          <option value="">Any</option>
          <option value="yes">Yes</option>
          <option value="no">No</option>
        </select>
      );
    default:
      return <input id={id} type="text" placeholder="Contains…" value={value.text ?? ''} onChange={(e) => onChange({ text: e.target.value || undefined })} />;
  }
}

export function ListPage({ bundle }: { bundle: ModuleBundle }) {
  const { meta, collection, columns, filters } = bundle;
  const snap = useRows(collection);
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const base = `/m/${meta.slug}`;

  const [q, setQ] = useState('');
  const [fv, setFv] = useState<Record<string, FilterValue>>({});
  const [showFilters, setShowFilters] = useState(false);
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(settings.pageSize);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [visible, setVisible] = useState<Set<string>>(() => new Set(columns.filter((c) => c.defaultVisible).map((c) => c.key)));
  const [colMenu, setColMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);

  const activeFilters = filters.filter((f) => isActive(fv[f.key]));

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    let out = snap.rows.filter((r) => {
      if (term && !bundle.searchText(r).toLowerCase().includes(term)) return false;
      return activeFilters.every((f) => f.test(r, fv[f.key]!));
    });
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col) {
        const dir = sort.dir === 'asc' ? 1 : -1;
        out = [...out].sort((a, b) => {
          const av = col.sortValue(a);
          const bv = col.sortValue(b);
          if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
          return String(av).localeCompare(String(bv)) * dir;
        });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.rows, q, fv, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages);
  const pageRows = rows.slice((current - 1) * pageSize, current * pageSize);
  const shownColumns = columns.filter((c) => visible.has(c.key));
  const allOnPage = pageRows.length > 0 && pageRows.every((r) => selected.has(r.id));

  function toggleSort(key: string) {
    setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));
  }

  function exportCsv() {
    const csv = toCsv(
      columns.map((c) => c.header),
      rows.map((r) => columns.map((c) => c.csvValue(r)))
    );
    download(`${meta.slug}.csv`, csv);
    toast.push(`Exported ${rows.length} ${meta.plural.toLowerCase()}`);
  }

  if (!snap.loaded) return <Spinner label={`Loading ${meta.plural.toLowerCase()}`} />;

  return (
    <section>
      <div className="toolbar">
        <div className="search-box">
          <Icon name="search" size={16} />
          <input
            type="search"
            value={q}
            placeholder={`Search ${meta.plural.toLowerCase()}`}
            aria-label={`Search ${meta.plural}`}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <button className="btn btn-ghost" aria-pressed={showFilters} onClick={() => setShowFilters((v) => !v)}>
          <Icon name="filter" size={16} /> Filters{activeFilters.length ? ` (${activeFilters.length})` : ''}
        </button>
        <div className="menu-wrap">
          <button className="btn btn-ghost" aria-expanded={colMenu} onClick={() => setColMenu((v) => !v)}>
            <Icon name="columns" size={16} /> Columns
          </button>
          {colMenu && (
            <div className="popover wide">
              {columns.map((c) => (
                <label key={c.key} className="check-row">
                  <input
                    type="checkbox"
                    checked={visible.has(c.key)}
                    onChange={() =>
                      setVisible((v) => {
                        const n = new Set(v);
                        if (n.has(c.key)) n.delete(c.key);
                        else n.add(c.key);
                        return n;
                      })
                    }
                  />
                  {c.header}
                </label>
              ))}
            </div>
          )}
        </div>
        <button className="btn btn-ghost" onClick={() => setDocsOpen(true)}>
          <Icon name="info" size={16} /> Schema
        </button>
        <button className="btn btn-ghost" onClick={() => setImportOpen(true)}>
          <Icon name="upload" size={16} /> Import
        </button>
        <button className="btn btn-ghost" onClick={exportCsv} disabled={rows.length === 0}>
          <Icon name="download" size={16} /> Export
        </button>
        <Link className="btn" to={`${base}/new`}>
          <Icon name="plus" size={16} /> New {meta.name.toLowerCase()}
        </Link>
      </div>

      {showFilters && (
        <div className="filters" role="group" aria-label="Filters">
          {filters.map((f) => (
            <div className="filter" key={f.key}>
              <label htmlFor={`f-${f.key}`}>{f.label}</label>
              <FilterControl
                def={f as FilterDef<Row>}
                value={fv[f.key] ?? {}}
                onChange={(v) => {
                  setFv((cur) => ({ ...cur, [f.key]: v }));
                  setPage(1);
                }}
              />
            </div>
          ))}
          <button
            className="btn btn-ghost"
            onClick={() => {
              setFv({});
              setPage(1);
            }}
          >
            Clear all
          </button>
        </div>
      )}

      {selected.size > 0 && (
        <div className="bulkbar" role="status">
          <strong>{selected.size} selected</strong>
          <select
            aria-label="Set status for selected"
            defaultValue=""
            onChange={(e) => {
              if (!e.target.value) return;
              collection.bulkPatch([...selected], { [meta.statusField]: e.target.value } as never);
              toast.push(`Updated ${selected.size} records to ${e.target.value}`);
              e.target.value = '';
            }}
          >
            <option value="">Set {meta.statusField}…</option>
            {meta.statusOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <button className="btn btn-danger" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash" size={16} /> Delete
          </button>
          <button className="btn btn-ghost" onClick={() => setSelected(new Set())}>
            Clear selection
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title="No records match"
          hint={snap.rows.length === 0 ? 'This list is empty. Create the first record.' : 'Try clearing the search or filters.'}
          action={
            <Link className="btn" to={`${base}/new`}>
              Create {meta.name.toLowerCase()}
            </Link>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="check">
                  <input
                    type="checkbox"
                    aria-label="Select all on page"
                    checked={allOnPage}
                    onChange={() =>
                      setSelected((s) => {
                        const n = new Set(s);
                        if (allOnPage) pageRows.forEach((r) => n.delete(r.id));
                        else pageRows.forEach((r) => n.add(r.id));
                        return n;
                      })
                    }
                  />
                </th>
                {shownColumns.map((c) => (
                  <th key={c.key} className={c.align === 'right' ? 'right' : ''} aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    {c.sortable ? (
                      <button className="th-btn" onClick={() => toggleSort(c.key)}>
                        {c.header}
                        {sort?.key === c.key ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                ))}
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id} className={selected.has(r.id) ? 'selected' : ''}>
                  <td className="check">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.id}`}
                      checked={selected.has(r.id)}
                      onChange={() =>
                        setSelected((s) => {
                          const n = new Set(s);
                          if (n.has(r.id)) n.delete(r.id);
                          else n.add(r.id);
                          return n;
                        })
                      }
                    />
                  </td>
                  {shownColumns.map((c) => (
                    <td key={c.key} className={c.align === 'right' ? 'right' : ''}>
                      {c.render(r)}
                    </td>
                  ))}
                  <td className="right actions">
                    <button className="icon-btn" aria-label={`Edit ${r.id}`} onClick={() => navigate(`${base}/${r.id}/edit`)}>
                      <Icon name="edit" size={16} />
                    </button>
                    <button className="icon-btn" aria-label={`Open ${r.id}`} onClick={() => navigate(`${base}/${r.id}`)}>
                      <Icon name="arrowRight" size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="table-foot">
        <span className="muted">
          {rows.length} of {snap.rows.length} records
        </span>
        <label className="inline">
          Rows
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 15, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <Pagination page={current} pages={pages} onChange={setPage} />
      </div>

      {confirmDelete && (
        <Modal
          title="Delete selected records"
          onClose={() => setConfirmDelete(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={() => {
                  collection.bulkRemove([...selected]);
                  toast.push(`Deleted ${selected.size} records`);
                  setSelected(new Set());
                  setConfirmDelete(false);
                }}
              >
                Delete {selected.size}
              </button>
            </>
          }
        >
          <p>This removes {selected.size} records from this browser's demo data. You can restore everything from Settings.</p>
        </Modal>
      )}
      {importOpen && <ImportModal bundle={bundle} onClose={() => setImportOpen(false)} />}
      {docsOpen && (
        <Modal title={`${meta.name} schema`} onClose={() => setDocsOpen(false)}>
          <table className="table compact">
            <thead>
              <tr>
                <th>Field</th>
                <th>Type</th>
                <th>Meaning</th>
                <th>Example</th>
              </tr>
            </thead>
            <tbody>
              {bundle.docs.map((d) => (
                <tr key={d.key}>
                  <td>
                    <strong>{d.label}</strong>
                    <div className="muted mono">{d.key}</div>
                  </td>
                  <td>{d.type}</td>
                  <td>{d.description}</td>
                  <td className="mono">{d.example}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Modal>
      )}
    </section>
  );
}

function ImportModal({ bundle, onClose }: { bundle: ModuleBundle; onClose: () => void }) {
  const { meta, formFields, collection } = bundle;
  const toast = useToast();
  const [text, setText] = useState('');

  const parsed = useMemo(() => {
    const table = parseCsv(text);
    if (table.length < 2) return { valid: [] as Record<string, Primitive>[], invalid: 0 };
    const header = table[0]!.map((h) => h.trim().toLowerCase());
    const valid: Record<string, Primitive>[] = [];
    let invalid = 0;
    for (const cells of table.slice(1)) {
      const values: Record<string, Primitive | undefined> = {};
      for (const f of formFields) {
        const idx = header.findIndex((h) => h === f.key.toLowerCase() || h === f.label.toLowerCase());
        const raw = idx >= 0 ? (cells[idx] ?? '').trim() : '';
        values[f.key] = f.toValue(f.type === 'bool' ? /^(true|yes|1)$/i.test(raw) : raw);
      }
      if (Object.keys(bundle.validate(values)).length === 0) {
        const clean: Record<string, Primitive> = {};
        for (const [k, v] of Object.entries(values)) if (v !== undefined) clean[k] = v;
        valid.push(clean);
      } else invalid += 1;
    }
    return { valid, invalid };
  }, [text, formFields, bundle]);

  function sample() {
    setText(toCsv(formFields.map((f) => f.key), []));
  }

  return (
    <Modal
      title={`Import ${meta.plural.toLowerCase()} from CSV`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn"
            disabled={parsed.valid.length === 0}
            onClick={() => {
              const n = collection.importRows(parsed.valid as never);
              toast.push(`Imported ${n} records`);
              onClose();
            }}
          >
            Import {parsed.valid.length} valid rows
          </button>
        </>
      }
    >
      <p className="muted">Paste CSV text or choose a file. The first row must contain field keys or labels. Invalid rows are skipped.</p>
      <div className="row-gap">
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void file.text().then(setText);
          }}
        />
        <button className="btn btn-ghost" onClick={sample}>
          Insert header row
        </button>
      </div>
      <textarea rows={8} className="mono" aria-label="CSV text" value={text} onChange={(e) => setText(e.target.value)} />
      <p>
        <strong>{parsed.valid.length}</strong> valid, <strong>{parsed.invalid}</strong> invalid
      </p>
    </Modal>
  );
}
