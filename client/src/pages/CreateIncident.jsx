import { useNavigate } from 'react-router-dom';
import { incidentService, userService } from '../services';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader } from '../components/Feedback';
import IncidentForm from '../components/IncidentForm';

export default function CreateIncident() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const { data, loading, error, reload } = useFetch(() => userService.engineers(), []);
  // Engineers may only assign to themselves; admins may assign anyone.
  const candidates = (data?.data || []).filter((u) => isAdmin || u._id === user._id);

  async function submit(values) {
    const body = { ...values, assignedTo: values.assignedTo || undefined };
    const res = await incidentService.create(body);
    toast.success(`${res.data.incidentId} reported`);
    navigate(`/incidents/${res.data._id}`);
  }

  return (
    <>
      <PageHeader title="Report an incident" subtitle="Describe the problem so the right engineer can pick it up." />
      <div className="card max-w-3xl p-6">
        <IncidentForm
          showAssignee
          engineers={candidates}
          engineersLoading={loading}
          engineersError={error}
          onRetryEngineers={reload}
          submitLabel="Report incident"
          onSubmit={submit}
          onCancel={() => navigate(-1)}
        />
      </div>
    </>
  );
}
