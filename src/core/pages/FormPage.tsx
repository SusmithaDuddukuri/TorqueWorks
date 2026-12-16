import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { EmptyState, Spinner } from '../ui/ui';
import { useRows } from '../hooks';
import { useToast } from '../toast';
import type { FormFieldDef, ModuleBundle, Primitive, Row } from '../types';

type Raw = Record<string, string | boolean>;

function rawFrom(fields: FormFieldDef[], row?: Row): Raw {
  const out: Raw = {};
  for (const f of fields) {
    const v = row?.[f.key];
    if (v === undefined) out[f.key] = f.initial();
    else out[f.key] = f.type === 'bool' ? Boolean(v) : String(v);
  }
  return out;
}

export function FormPage({ bundle, mode, id }: { bundle: ModuleBundle; mode: 'new' | 'edit'; id?: string }) {
  const { meta, collection, formFields } = bundle;
  const snap = useRows(collection);
  const [params] = useSearchParams();
  const fromId = params.get('from') ?? undefined;
  if (!snap.loaded) return <Spinner label="Loading form" />;
  const source = mode === 'edit' ? snap.rows.find((r) => r.id === id) : fromId ? snap.rows.find((r) => r.id === fromId) : undefined;
  if (mode === 'edit' && !source) {
    return <EmptyState title="Record not found" hint={`No ${meta.name.toLowerCase()} with id ${id}.`} action={<Link className="btn" to={`/m/${meta.slug}`}>Back</Link>} />;
  }
  return <FormBody key={`${mode}-${id ?? fromId ?? 'blank'}`} bundle={bundle} mode={mode} source={source} duplicate={mode === 'new' && !!source} />;
}

function FormBody({ bundle, mode, source, duplicate }: { bundle: ModuleBundle; mode: 'new' | 'edit'; source?: Row; duplicate: boolean }) {
  const { meta, collection, formFields } = bundle;
  const navigate = useNavigate();
  const toast = useToast();
  const base = `/m/${meta.slug}`;
  const [values, setValues] = useState<Raw>(() => {
    const raw = rawFrom(formFields, source);
    if (duplicate && typeof raw.name === 'string') raw.name = `${raw.name} (copy)`;
    if (duplicate && typeof raw.code === 'string') raw.code = `${raw.code}-C`;
    return raw;
  });
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [submitted, setSubmitted] = useState(false);

  const parsed = useMemo(() => {
    const out: Record<string, Primitive | undefined> = {};
    for (const f of formFields) out[f.key] = f.toValue(values[f.key] ?? '');
    return out;
  }, [values, formFields]);
  const errors = useMemo(() => bundle.validate(parsed), [parsed, bundle]);
  const errorCount = Object.keys(errors).length;

  function setField(key: string, v: string | boolean) {
    setValues((cur) => ({ ...cur, [key]: v }));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (errorCount > 0) {
      toast.push(`Fix ${errorCount} field${errorCount === 1 ? '' : 's'} before saving`, 'bad');
      return;
    }
    const clean: Record<string, Primitive> = {};
    for (const [k, v] of Object.entries(parsed)) if (v !== undefined) clean[k] = v;
    if (mode === 'edit' && source) {
      collection.update(source.id, clean as never);
      toast.push('Changes saved');
      navigate(`${base}/${source.id}`);
    } else {
      const created = collection.create(clean as never);
      toast.push(`Created ${meta.name.toLowerCase()}`);
      navigate(`${base}/${created.id}`);
    }
  }

  return (
    <section>
      <h2>{mode === 'edit' ? `Edit ${String(source?.name ?? source?.id)}` : duplicate ? `Duplicate ${meta.name.toLowerCase()}` : `New ${meta.name.toLowerCase()}`}</h2>
      <form className="form-grid" onSubmit={onSubmit} noValidate>
        {formFields.map((f) => {
          const err = (touched.has(f.key) || submitted) && errors[f.key];
          const id = `field-${f.key}`;
          const v = values[f.key];
          return (
            <div key={f.key} className={`form-field ${err ? 'has-error' : ''} ${f.type === 'longtext' ? 'span-2' : ''}`}>
              {f.type === 'bool' ? (
                <label className="check-row" htmlFor={id}>
                  <input id={id} type="checkbox" checked={Boolean(v)} onChange={(e) => setField(f.key, e.target.checked)} />
                  {f.label}
                </label>
              ) : (
                <>
                  <label htmlFor={id}>
                    {f.label}
                    {f.required && <span className="req" aria-hidden="true"> *</span>}
                  </label>
                  {f.type === 'enum' ? (
                    <select id={id} value={String(v)} onChange={(e) => setField(f.key, e.target.value)} onBlur={() => setTouched((t) => new Set(t).add(f.key))}>
                      {f.options?.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'longtext' ? (
                    <textarea id={id} rows={3} value={String(v)} placeholder={f.placeholder} onChange={(e) => setField(f.key, e.target.value)} onBlur={() => setTouched((t) => new Set(t).add(f.key))} />
                  ) : (
                    <input
                      id={id}
                      type={f.type === 'date' ? 'date' : ['number', 'money', 'percent'].includes(f.type) ? 'number' : f.type === 'email' ? 'email' : 'text'}
                      step={f.step}
                      min={f.min}
                      max={f.max}
                      value={String(v)}
                      placeholder={f.placeholder}
                      onChange={(e) => setField(f.key, e.target.value)}
                      onBlur={() => setTouched((t) => new Set(t).add(f.key))}
                    />
                  )}
                </>
              )}
              {err ? <p className="error-text" role="alert">{err}</p> : <p className="help">{f.help}</p>}
            </div>
          );
        })}
        <div className="form-actions span-2">
          <button type="submit" className="btn">
            {mode === 'edit' ? 'Save changes' : `Create ${meta.name.toLowerCase()}`}
          </button>
          <Link className="btn btn-ghost" to={mode === 'edit' && source ? `${base}/${source.id}` : base}>
            Cancel
          </Link>
          {submitted && errorCount > 0 && <span className="error-text">{errorCount} field(s) need attention</span>}
        </div>
      </form>
    </section>
  );
}
