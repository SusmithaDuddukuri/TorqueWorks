import { Link } from 'react-router';
import { EmptyState } from '../ui/ui';
import { useDocTitle } from '../hooks';

export function NotFound() {
  useDocTitle('Not found');
  return <EmptyState title="Page not found" hint="The page you opened does not exist." action={<Link className="btn" to="/">Go to overview</Link>} />;
}
