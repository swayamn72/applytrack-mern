import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { validateAuth } from '../utils/validation';
import { parseApiError } from '../api/client';
import Alert from '../components/Alert';

/** Login and register share one page; `mode` switches the extra name field and wording. */
export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateAuth(values, { isRegister });
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length) return;

    setSubmitting(true);
    setFormError('');
    try {
      await (isRegister ? register(values) : login({ email: values.email, password: values.password }));
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setFormError(message);
      setSubmitting(false);
    }
  }

  const field = (name, label, type = 'text') => (
    <label className="field">
      <span>{label}</span>
      <input name={name} type={type} value={values[name]} onChange={set(name)} aria-invalid={Boolean(errors[name])} />
      {errors[name] && <small className="field-error">{errors[name]}</small>}
    </label>
  );

  return (
    <div className="auth-wrap">
      <form className="card form" onSubmit={handleSubmit} noValidate>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">Track every job application in one place.</p>
        <Alert>{formError}</Alert>
        {isRegister && field('name', 'Name')}
        {field('email', 'Email', 'email')}
        {field('password', 'Password', 'password')}
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? 'Please wait…' : isRegister ? 'Sign up' : 'Log in'}
        </button>
        <p className="muted center">
          {isRegister ? 'Already have an account? ' : 'New here? '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link>
        </p>
      </form>
    </div>
  );
}
