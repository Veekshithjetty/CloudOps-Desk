import { useNavigate, useParams } from 'react-router-dom';
import { incidentService } from '../services';
import useFetch from '../hooks/useFetch';
import { useToast } from '../context/ToastContext';
import { ErrorState, PageHeader, Spinner } from '../components/Feedback';
import IncidentForm from '../components/IncidentForm';

export default function EditIncident() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch(() => incidentService.get(id), [id]);

  if (loading && !data) return <Spinner label="Loading incident…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  const incident = data.data;

  async function submit(values) {
    const { title, description, service, environment, severity } = values;
    await incidentService.update(id, { title, description, service, environment, severity });
    toast.success('Incident updated');
    navigate(`/incidents/${id}`);
  }

  return (
    <>
      <PageHeader
        title={`Edit ${incident.incidentId}`}
        subtitle="Status and assignment are managed from the incident page."
      />
      <div className="card max-w-3xl p-6">
        <IncidentForm
          initial={incident}
          submitLabel="Save changes"
          onSubmit={submit}
          onCancel={() => navigate(`/incidents/${id}`)}
        />
      </div>
    </>
  );
}
