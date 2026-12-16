import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { groups, modules } from '../../modules/registry';
import { Icon } from '../ui/Icon';

interface Item {
  key: string;
  label: string;
  hint: string;
  to: string;
}

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const items = useMemo<Item[]>(() => {
    const term = q.trim().toLowerCase();
    const base: Item[] = [
      { key: 'home', label: 'Overview dashboard', hint: 'Go to', to: '/' },
      { key: 'settings', label: 'Settings', hint: 'Go to', to: '/settings' },
      ...groups.map((g) => ({ key: `g-${g.slug}`, label: g.name, hint: 'Group', to: `/g/${g.slug}` }))
    ];
    const mods: Item[] = modules.flatMap((m) => [
      { key: `m-${m.slug}`, label: m.plural, hint: m.group, to: `/m/${m.slug}` },
      { key: `n-${m.slug}`, label: `New ${m.name.toLowerCase()}`, hint: 'Create', to: `/m/${m.slug}/new` },
      { key: `a-${m.slug}`, label: `${m.plural} analytics`, hint: 'Analytics', to: `/m/${m.slug}/analytics` }
    ]);
    const all = [...base, ...mods];
    if (!term) return all.slice(0, 10);
    return all.filter((i) => i.label.toLowerCase().includes(term) || i.hint.toLowerCase().includes(term)).slice(0, 14);
  }, [q]);

  function go(item: Item | undefined) {
    if (!item) return;
    navigate(item.to);
    onClose();
  }

  return (
    <div className="modal-backdrop top" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="Command palette">
        <div className="palette-input">
          <Icon name="search" />
          <input
            ref={input}
            value={q}
            placeholder="Jump to a module, create a record, open analytics…"
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(items.length - 1, a + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(0, a - 1));
              } else if (e.key === 'Enter') {
                go(items[active]);
              }
            }}
          />
        </div>
        <ul className="palette-list">
          {items.length === 0 && <li className="muted pad">Nothing found</li>}
          {items.map((it, i) => (
            <li key={it.key}>
              <button className={i === active ? 'palette-item active' : 'palette-item'} onMouseEnter={() => setActive(i)} onClick={() => go(it)}>
                {it.label}
                <small>{it.hint}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
