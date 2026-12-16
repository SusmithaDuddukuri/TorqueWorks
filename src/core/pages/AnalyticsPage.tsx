import { useMemo } from 'react';
import { BarChart, Donut, LineChart } from '../charts';
import { Badge, Spinner } from '../ui/ui';
import { useRows } from '../hooks';
import { fmtNumber } from '../format';
import type { MetricResult, ModuleBundle } from '../types';

function Result({ result }: { result: MetricResult }) {
  switch (result.kind) {
    case 'distribution':
      return <Donut data={result.data} />;
    case 'histogram':
      return <BarChart data={result.data} />;
    case 'timeseries':
      return <LineChart data={result.data} />;
    case 'stats':
      return (
        <dl className="stat-grid">
          {result.stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
      );
  }
}

export function AnalyticsPage({ bundle }: { bundle: ModuleBundle }) {
  const { meta, collection } = bundle;
  const snap = useRows(collection);

  const computed = useMemo(() => bundle.metrics.map((m) => ({ metric: m, result: m.compute(snap.rows) })), [bundle.metrics, snap.rows]);
  const ruleHits = useMemo(
    () =>
      bundle.rules.map((rule) => ({
        rule,
        count: snap.rows.reduce((n, r) => (rule.test(r) ? n + 1 : n), 0)
      })),
    [bundle.rules, snap.rows]
  );

  if (!snap.loaded) return <Spinner label="Crunching numbers" />;

  const statusCounts = new Map<string, number>();
  for (const r of snap.rows) statusCounts.set(String(r[meta.statusField]), (statusCounts.get(String(r[meta.statusField])) ?? 0) + 1);

  return (
    <section>
      <div className="kpis">
        <div className="kpi">
          <span>Total records</span>
          <strong>{fmtNumber(snap.rows.length)}</strong>
        </div>
        {meta.statusOptions.map((s) => (
          <div className="kpi" key={s}>
            <span>
              <Badge value={s} />
            </span>
            <strong>{fmtNumber(statusCounts.get(s) ?? 0)}</strong>
          </div>
        ))}
      </div>

      {ruleHits.length > 0 && (
        <div className="card">
          <h3>Rule checks</h3>
          <ul className="rule-list">
            {ruleHits.map(({ rule, count }) => (
              <li key={rule.key}>
                <Badge value={rule.severity} tone={rule.severity === 'critical' ? 'bad' : rule.severity === 'warn' ? 'warn' : 'info'} />
                <span>{rule.label}</span>
                <strong>{count} records</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="metric-grid">
        {computed.map(({ metric, result }) => (
          <div className="card" key={metric.key}>
            <h3>{metric.label}</h3>
            <Result result={result} />
          </div>
        ))}
      </div>
    </section>
  );
}
