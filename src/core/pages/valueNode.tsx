import type { ReactNode } from 'react';
import { Badge } from '../ui/ui';
import { fmtDate, fmtMoney, fmtNumber, fmtPercent } from '../format';
import type { FieldDef, Row } from '../types';

export function valueNode(field: FieldDef, row: Row): ReactNode {
  const v = row[field.key];
  if (v === undefined || v === '') return <span className="muted">-</span>;
  switch (field.type) {
    case 'enum':
      return <Badge value={String(v)} />;
    case 'bool':
      return <Badge value={v ? 'Yes' : 'No'} tone={v ? 'good' : 'neutral'} />;
    case 'money':
      return fmtMoney(Number(v));
    case 'percent':
      return fmtPercent(Number(v));
    case 'number':
      return `${fmtNumber(Number(v), 2)}${field.unit ? ` ${field.unit}` : ''}`;
    case 'date':
      return fmtDate(String(v));
    case 'email':
      return <a href={`mailto:${String(v)}`}>{String(v)}</a>;
    case 'url':
      return (
        <a href={String(v)} target="_blank" rel="noreferrer">
          {String(v)}
        </a>
      );
    default:
      return String(v);
  }
}
