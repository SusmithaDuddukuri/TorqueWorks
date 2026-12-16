import { Link, useParams } from 'react-router';
import { Icon } from '../ui/Icon';
import { EmptyState } from '../ui/ui';
import { useDocTitle } from '../hooks';
import { groups, modules } from '../../modules/registry';

export function GroupPage() {
  const { groupSlug } = useParams();
  const group = groups.find((g) => g.slug === groupSlug);
  useDocTitle(group?.name ?? 'Domain');
  if (!group) return <EmptyState title="Domain not found" action={<Link className="btn" to="/">Back to overview</Link>} />;
  const mods = modules.filter((m) => m.groupSlug === group.slug);
  return (
    <div>
      <div className="module-title">
        <span className="module-icon">
          <Icon name={group.icon} size={22} />
        </span>
        <div>
          <h1>{group.name}</h1>
          <p className="muted">{group.description}</p>
        </div>
      </div>
      <div className="mod-cards">
        {mods.map((m) => (
          <div className="card mod-card" key={m.slug}>
            <h3>
              <Link to={`/m/${m.slug}`}>{m.plural}</Link>
            </h3>
            <p className="muted">{m.description}</p>
            <small>{m.fieldCount} fields</small>
            <div className="row-gap wrap">
              <Link className="btn btn-ghost" to={`/m/${m.slug}`}>
                Records
              </Link>
              <Link className="btn btn-ghost" to={`/m/${m.slug}/board`}>
                Board
              </Link>
              <Link className="btn btn-ghost" to={`/m/${m.slug}/analytics`}>
                Analytics
              </Link>
              <Link className="btn" to={`/m/${m.slug}/new`}>
                New
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
