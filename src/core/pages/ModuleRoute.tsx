import { Link, NavLink, useParams } from 'react-router';
import { Icon } from '../ui/Icon';
import { EmptyState, Spinner } from '../ui/ui';
import { useBundle, useDocTitle } from '../hooks';
import type { ModuleBundle } from '../types';
import { ListPage } from './ListPage';
import { DetailPage } from './DetailPage';
import { FormPage } from './FormPage';
import { AnalyticsPage } from './AnalyticsPage';
import { BoardPage } from './BoardPage';
import { AuditPage } from './AuditPage';

export type RouteKind = 'list' | 'new' | 'detail' | 'edit' | 'analytics' | 'board' | 'audit';

export function ModuleRoute({ kind }: { kind: RouteKind }) {
  const { slug, id } = useParams();
  const state = useBundle(slug);
  useDocTitle(state.bundle ? state.bundle.meta.plural : 'Loading');
  if (state.loading) return <Spinner label="Loading module" />;
  if (state.error || !state.bundle) {
    return <EmptyState title="Module not found" hint={state.error ?? 'This module does not exist.'} action={<Link className="btn" to="/">Back to overview</Link>} />;
  }
  return <ModuleFrame bundle={state.bundle} kind={kind} id={id} />;
}

function ModuleFrame({ bundle, kind, id }: { bundle: ModuleBundle; kind: RouteKind; id?: string }) {
  const { meta } = bundle;
  const base = `/m/${meta.slug}`;
  return (
    <div className="module">
      <div className="module-head">
        <div className="module-title">
          <span className="module-icon">
            <Icon name={meta.icon} size={22} />
          </span>
          <div>
            <h1>{meta.plural}</h1>
            <p className="muted">{meta.description}</p>
          </div>
        </div>
        <nav className="subnav" aria-label={`${meta.plural} sections`}>
          <NavLink to={base} end>
            <Icon name="list" size={15} /> Records
          </NavLink>
          <NavLink to={`${base}/board`}>
            <Icon name="board" size={15} /> Board
          </NavLink>
          <NavLink to={`${base}/analytics`}>
            <Icon name="chart" size={15} /> Analytics
          </NavLink>
          <NavLink to={`${base}/audit`}>
            <Icon name="history" size={15} /> Audit log
          </NavLink>
        </nav>
      </div>
      {kind === 'list' && <ListPage bundle={bundle} />}
      {kind === 'new' && <FormPage bundle={bundle} mode="new" />}
      {kind === 'edit' && id && <FormPage bundle={bundle} mode="edit" id={id} />}
      {kind === 'detail' && id && <DetailPage bundle={bundle} id={id} />}
      {kind === 'analytics' && <AnalyticsPage bundle={bundle} />}
      {kind === 'board' && <BoardPage bundle={bundle} />}
      {kind === 'audit' && <AuditPage bundle={bundle} />}
    </div>
  );
}
