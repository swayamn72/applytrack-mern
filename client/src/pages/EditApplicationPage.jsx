import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ApplicationForm from '../components/ApplicationForm';
import Alert from '../components/Alert';
import { getApplication, updateApplication } from '../api/applications';
import { parseApiError } from '../api/client';

export default function EditApplicationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [app, setApp] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getApplication(id).then(setApp).catch((err) => setError(parseApiError(err).message));
  }, [id]);

  if (error) return <><Alert>{error}</Alert><Link to="/">← Back to dashboard</Link></>;
  if (!app) return <p className="muted center">Loading…</p>;

  return (
    <>
      <h1>Edit {app.company}</h1>
      <ApplicationForm
        initial={app}
        submitLabel="Save changes"
        onSubmit={async (values) => { await updateApplication(id, values); navigate('/'); }}
        onCancel={() => navigate('/')}
      />
    </>
  );
}
