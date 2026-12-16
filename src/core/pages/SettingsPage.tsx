import { useState } from 'react';
import { Modal } from '../ui/ui';
import { useDocTitle } from '../hooks';
import { useSettings } from '../settings';
import { useToast } from '../toast';
import { useAuth } from '../auth';
import { modules } from '../../modules/registry';

export function SettingsPage() {
  useDocTitle('Settings');
  const { settings, update } = useSettings();
  const { user } = useAuth();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);

  function resetAll() {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (k && k.startsWith('torqueworks:v1:')) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    toast.push('Demo data restored. Reloading…');
    setTimeout(() => window.location.reload(), 600);
  }

  return (
    <div className="settings">
      <h1>Settings</h1>
      <div className="card">
        <h3>Appearance</h3>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="theme">Theme</label>
            <select id="theme" value={settings.theme} onChange={(e) => update({ theme: e.target.value as 'light' | 'dark' })}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="density">Density</label>
            <select id="density" value={settings.density} onChange={(e) => update({ density: e.target.value as 'comfortable' | 'compact' })}>
              <option value="comfortable">Comfortable</option>
              <option value="compact">Compact</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="pageSize">Default rows per page</label>
            <select id="pageSize" value={settings.pageSize} onChange={(e) => update({ pageSize: Number(e.target.value) })}>
              {[10, 15, 25, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <div className="card">
        <h3>Account</h3>
        <p>
          {user?.name} · {user?.email} · {user?.role}
        </p>
      </div>
      <div className="card">
        <h3>Demo data</h3>
        <p className="muted">All {modules.length} modules store your edits in this browser only. Restoring clears those edits and reloads the original seed data.</p>
        <button className="btn btn-danger" onClick={() => setConfirm(true)}>
          Restore original demo data
        </button>
      </div>
      {confirm && (
        <Modal
          title="Restore demo data"
          onClose={() => setConfirm(false)}
          footer={
            <>
              <button className="btn btn-ghost" onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={resetAll}>
                Restore
              </button>
            </>
          }
        >
          <p>This discards every record you created, edited or deleted in any module.</p>
        </Modal>
      )}
    </div>
  );
}
