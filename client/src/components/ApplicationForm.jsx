import { useState } from 'react';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { validateApplication } from '../utils/validation';
import { toDateInput } from '../utils/format';
import { parseApiError } from '../api/client';
import Alert from './Alert';

const EMPTY = {
  company: '', role: '', status: 'wishlist', location: '', jobUrl: '',
  appliedDate: '', followUpDate: '', notes: '',
};

const fromApi = (app) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, app[k] ?? ''])),
  appliedDate: toDateInput(app.appliedDate),
  followUpDate: toDateInput(app.followUpDate),
});

/** Shared by the "new" and "edit" pages. `onSubmit` receives clean form values. */
export default function ApplicationForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [values, setValues] = useState(() => (initial ? fromApi(initial) : EMPTY));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (field) => (e) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateApplication(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await onSubmit({ ...values, company: values.company.trim(), role: values.role.trim(), jobUrl: values.jobUrl.trim() });
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setFormError(message);
      setSubmitting(false);
    }
  }

  const field = (name, label, props = {}) => (
    <label className="field">
      <span>{label}</span>
      <input name={name} value={values[name]} onChange={set(name)} aria-invalid={Boolean(errors[name])} {...props} />
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  );

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <Alert>{formError}</Alert>
      <div className="grid-2">
        {field('company', 'Company *', { autoFocus: true })}
        {field('role', 'Role *')}
        <label className="field">
          <span>Status</span>
          <select name="status" value={values.status} onChange={set('status')}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
        </label>
        {field('location', 'Location', { placeholder: 'Remote, Pune, …' })}
        {field('appliedDate', 'Applied on', { type: 'date' })}
        {field('followUpDate', 'Follow up on', { type: 'date' })}
      </div>
      {field('jobUrl', 'Job posting URL', { type: 'url', placeholder: 'https://' })}
      <label className="field">
        <span>Notes</span>
        <textarea name="notes" rows={4} value={values.notes} onChange={set('notes')} aria-invalid={Boolean(errors.notes)} />
        {errors.notes && <small className="field-error">{errors.notes}</small>}
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
