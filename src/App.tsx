import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { AuthProvider, useAuth } from './core/auth';
import { SettingsProvider } from './core/settings';
import { ToastProvider } from './core/toast';
import { Shell } from './core/layout/Shell';
import { Dashboard } from './core/pages/Dashboard';
import { GroupPage } from './core/pages/GroupPage';
import { LoginPage } from './core/pages/LoginPage';
import { ModuleRoute } from './core/pages/ModuleRoute';
import { NotFound } from './core/pages/NotFound';
import { SettingsPage } from './core/pages/SettingsPage';

function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

export default function App() {
  return (
    <SettingsProvider>
      <AuthProvider>
        <ToastProvider>
          <HashRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<RequireAuth />}>
                <Route element={<Shell />}>
                  <Route index element={<Dashboard />} />
                  <Route path="g/:groupSlug" element={<GroupPage />} />
                  <Route path="m/:slug" element={<ModuleRoute kind="list" />} />
                  <Route path="m/:slug/new" element={<ModuleRoute kind="new" />} />
                  <Route path="m/:slug/analytics" element={<ModuleRoute kind="analytics" />} />
                  <Route path="m/:slug/board" element={<ModuleRoute kind="board" />} />
                  <Route path="m/:slug/audit" element={<ModuleRoute kind="audit" />} />
                  <Route path="m/:slug/:id" element={<ModuleRoute kind="detail" />} />
                  <Route path="m/:slug/:id/edit" element={<ModuleRoute kind="edit" />} />
                  <Route path="settings" element={<SettingsPage />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Route>
            </Routes>
          </HashRouter>
        </ToastProvider>
      </AuthProvider>
    </SettingsProvider>
  );
}
