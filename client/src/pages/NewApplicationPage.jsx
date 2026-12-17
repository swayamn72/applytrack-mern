import { useNavigate } from 'react-router-dom';
import ApplicationForm from '../components/ApplicationForm';
import { createApplication } from '../api/applications';

export default function NewApplicationPage() {
  const navigate = useNavigate();
  return (
    <>
      <h1>Add application</h1>
      <ApplicationForm
        submitLabel="Add application"
        onSubmit={async (values) => { await createApplication(values); navigate('/'); }}
        onCancel={() => navigate('/')}
      />
    </>
  );
}
