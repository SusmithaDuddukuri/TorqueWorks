import type { ReactNode } from 'react';

export type Primitive = string | number | boolean;
export type Row = { id: string } & Record<string, Primitive | undefined>;

export type FieldType =
  | 'text' | 'longtext' | 'number' | 'money' | 'percent' | 'enum' | 'date'
  | 'bool' | 'email' | 'phone' | 'url';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: readonly string[];
  required?: boolean;
  unit?: string;
  min?: number;
  max?: number;
}

export interface ModuleMeta {
  slug: string;
  name: string;
  plural: string;
  group: string;
  groupSlug: string;
  icon: string;
  description: string;
  statusField: string;
  statusOptions: readonly string[];
  fields: FieldDef[];
}

export interface Column<T extends Row = Row> {
  key: string;
  header: string;
  sortable: boolean;
  align?: 'left' | 'right' | 'center';
  defaultVisible: boolean;
  render(row: T): ReactNode;
  sortValue(row: T): string | number;
  csvValue(row: T): string;
}

export interface FilterValue {
  text?: string;
  selected?: string;
  min?: number;
  max?: number;
  from?: string;
  to?: string;
  bool?: boolean;
}

export interface FilterDef<T extends Row = Row> {
  key: string;
  label: string;
  kind: 'select' | 'range' | 'text' | 'bool' | 'dates';
  options?: readonly string[];
  test(row: T, value: FilterValue): boolean;
}

export interface FormFieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: readonly string[];
  required: boolean;
  placeholder: string;
  help: string;
  min?: number;
  max?: number;
  step?: number;
  initial(): string | boolean;
  toValue(raw: string | boolean): Primitive | undefined;
}

export type MetricResult =
  | { kind: 'distribution'; data: { label: string; value: number }[] }
  | { kind: 'histogram'; data: { label: string; value: number }[] }
  | { kind: 'timeseries'; data: { label: string; value: number }[] }
  | { kind: 'stats'; stats: { label: string; value: string }[] };

export interface Metric<T extends Row = Row> {
  key: string;
  label: string;
  compute(rows: T[]): MetricResult;
}

export interface Rule<T extends Row = Row> {
  key: string;
  label: string;
  severity: 'info' | 'warn' | 'critical';
  test(row: T): string | null;
}

export interface FieldDoc {
  key: string;
  label: string;
  type: FieldType;
  description: string;
  example: string;
}

export type Validator = (value: unknown) => string | null;

export interface AuditEntry {
  at: string;
  action: 'create' | 'update' | 'delete' | 'import' | 'bulk';
  id: string;
  summary: string;
}

export interface Snapshot<T extends Row> {
  rows: T[];
  loaded: boolean;
  version: number;
}

export interface Collection<T extends Row = Row> {
  slug: string;
  ready(): Promise<void>;
  getSnapshot(): Snapshot<T>;
  subscribe(cb: () => void): () => void;
  get(id: string): T | undefined;
  create(values: Omit<T, 'id'>): T;
  update(id: string, values: Partial<T>): T | undefined;
  remove(id: string): void;
  bulkRemove(ids: string[]): void;
  bulkPatch(ids: string[], patch: Partial<T>): void;
  importRows(rows: Partial<T>[]): number;
  history(): AuditEntry[];
  reset(): void;
}

export interface ModuleBundle<T extends Row = Row> {
  meta: ModuleMeta;
  collection: Collection<T>;
  columns: Column<T>[];
  filters: FilterDef<T>[];
  formFields: FormFieldDef[];
  validate(values: Record<string, Primitive | undefined>): Record<string, string>;
  metrics: Metric<T>[];
  rules: Rule<T>[];
  docs: FieldDoc[];
  searchText(row: T): string;
}
