import { fmtCompact } from './format';

export interface Point {
  label: string;
  value: number;
}

const PALETTE = ['#c2410c', '#2563eb', '#d97706', '#7c3aed', '#dc2626', '#0891b2', '#65a30d', '#db2777'];

export function BarChart({ data, height = 180, color = PALETTE[0]! }: { data: Point[]; height?: number; color?: string }) {
  if (!data.length) return <p className="muted">No data</p>;
  const width = Math.max(320, data.length * 46);
  const pad = { t: 10, r: 8, b: 34, l: 38 };
  const max = Math.max(...data.map((d) => d.value), 1);
  const bw = (width - pad.l - pad.r) / data.length;
  return (
    <div className="chart-scroll">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" style={{ minWidth: Math.min(width, 640) }} role="img" aria-label="Bar chart">
        {[0, 0.5, 1].map((t) => {
          const y = pad.t + (height - pad.t - pad.b) * (1 - t);
          return (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} className="grid-line" />
              <text x={pad.l - 6} y={y + 4} textAnchor="end" className="axis-text">
                {fmtCompact(max * t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = ((height - pad.t - pad.b) * d.value) / max;
          const x = pad.l + i * bw + bw * 0.15;
          return (
            <g key={`${d.label}-${i}`}>
              <rect x={x} y={height - pad.b - h} width={bw * 0.7} height={h} rx="3" fill={color}>
                <title>{`${d.label}: ${d.value}`}</title>
              </rect>
              <text x={x + (bw * 0.7) / 2} y={height - pad.b + 14} textAnchor="middle" className="axis-text">
                {d.label.length > 7 ? `${d.label.slice(0, 6)}…` : d.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LineChart({ data, height = 180, color = PALETTE[1]! }: { data: Point[]; height?: number; color?: string }) {
  if (data.length < 2) return <p className="muted">Not enough points for a trend</p>;
  const width = 560;
  const pad = { t: 10, r: 10, b: 28, l: 38 };
  const max = Math.max(...data.map((d) => d.value), 1);
  const stepX = (width - pad.l - pad.r) / (data.length - 1);
  const pts = data.map((d, i) => [pad.l + i * stepX, pad.t + (height - pad.t - pad.b) * (1 - d.value / max)] as const);
  const path = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${path} L${pts[pts.length - 1]![0]},${height - pad.b} L${pts[0]![0]},${height - pad.b} Z`;
  const labelEvery = Math.ceil(data.length / 6);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Line chart">
      {[0, 0.5, 1].map((t) => {
        const y = pad.t + (height - pad.t - pad.b) * (1 - t);
        return (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} className="grid-line" />
            <text x={pad.l - 6} y={y + 4} textAnchor="end" className="axis-text">
              {fmtCompact(max * t)}
            </text>
          </g>
        );
      })}
      <path d={area} fill={color} opacity="0.12" />
      <path d={path} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="3" fill={color}>
            <title>{`${data[i]!.label}: ${data[i]!.value}`}</title>
          </circle>
          {i % labelEvery === 0 && (
            <text x={x} y={height - pad.b + 14} textAnchor="middle" className="axis-text">
              {data[i]!.label.slice(-5)}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

export function Donut({ data, size = 150 }: { data: Point[]; size?: number }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  if (!total) return <p className="muted">No data</p>;
  const r = size / 2 - 14;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Distribution">
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {data.slice(0, 8).map((d, i) => {
            const len = (d.value / total) * c;
            const el = (
              <circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={PALETTE[i % PALETTE.length]}
                strokeWidth="18"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
              >
                <title>{`${d.label}: ${d.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="50%" y="50%" textAnchor="middle" dy="0.35em" className="donut-total">
          {fmtCompact(total)}
        </text>
      </svg>
      <ul className="legend">
        {data.slice(0, 8).map((d, i) => (
          <li key={d.label}>
            <span className="dot" style={{ background: PALETTE[i % PALETTE.length] }} />
            {d.label} <strong>{d.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sparkline({ values, color = PALETTE[0]! }: { values: number[]; color?: string }) {
  if (values.length < 2) return null;
  const w = 120;
  const h = 32;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * w).toFixed(1)},${(h - ((v - min) / span) * (h - 4) - 2).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
