import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import IncidentForm from './IncidentForm';

const fill = async () => {
  await userEvent.type(screen.getByLabelText(/Title/), 'Checkout API returning 502');
  await userEvent.type(screen.getByLabelText(/Description/), 'Load balancer shows elevated 502 errors.');
  await userEvent.type(screen.getByLabelText(/Affected service/), 'checkout-api');
};

test('blocks submission and shows messages when fields are invalid', async () => {
  const onSubmit = vi.fn();
  render(<IncidentForm submitLabel="Report incident" onSubmit={onSubmit} onCancel={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: 'Report incident' }));
  expect(screen.getByText('Title must be at least 5 characters')).toBeInTheDocument();
  expect(screen.getByText('Description must be at least 10 characters')).toBeInTheDocument();
  expect(screen.getByText('Affected service is required')).toBeInTheDocument();
  expect(screen.getByLabelText(/Title/)).toHaveAttribute('aria-invalid', 'true');
  expect(onSubmit).not.toHaveBeenCalled();
});

test('exposes required semantics to controls', () => {
  render(<IncidentForm submitLabel="Report incident" onSubmit={() => {}} onCancel={() => {}} />);
  expect(screen.getByLabelText(/Title/)).toHaveAttribute('required');
  expect(screen.getByLabelText(/Title/)).toHaveAttribute('aria-required', 'true');
});

test('submits the entered values', async () => {
  const onSubmit = vi.fn().mockResolvedValue();
  render(<IncidentForm submitLabel="Report incident" onSubmit={onSubmit} onCancel={() => {}} />);
  await fill();
  await userEvent.selectOptions(screen.getByLabelText(/Severity/), 'Critical');
  await userEvent.selectOptions(screen.getByLabelText(/Environment/), 'Staging');
  await userEvent.click(screen.getByRole('button', { name: 'Report incident' }));
  expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({
      title: 'Checkout API returning 502',
      service: 'checkout-api',
      severity: 'Critical',
      environment: 'Staging',
    })
  );
});

test('shows server errors and maps field errors, re-enabling the form', async () => {
  const err = {
    response: {
      data: {
        error: { message: 'Validation failed', details: [{ field: 'service', message: 'Service is not allowed' }] },
      },
    },
  };
  render(<IncidentForm submitLabel="Save" onSubmit={vi.fn().mockRejectedValue(err)} onCancel={() => {}} />);
  await fill();
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
  expect(screen.getByText('Service is not allowed')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
});

test('409 refreshes the incident, preserves the draft and requires review before a manual retry', async () => {
  const conflict = {
    response: {
      status: 409,
      data: { error: { code: 'CONCURRENT_MODIFICATION', message: 'Conflict' } },
    },
  };
  const onSubmit = vi.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce();
  const onConflict = vi.fn().mockResolvedValue();
  render(
    <IncidentForm
      initial={{ title: 'Initial title', description: 'Initial description with enough length.', service: 'api' }}
      submitLabel="Save"
      onSubmit={onSubmit}
      onConflict={onConflict}
      onCancel={() => {}}
    />
  );
  const title = screen.getByLabelText(/Title/);
  await userEvent.clear(title);
  await userEvent.type(title, 'My unsaved draft title');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('draft is preserved');
  expect(onConflict).toHaveBeenCalledTimes(1);
  expect(title).toHaveValue('My unsaved draft title');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  expect(onSubmit).toHaveBeenCalledTimes(1);
  fireEvent.submit(screen.getByRole('form', { name: 'Incident form' }));
  expect(onSubmit).toHaveBeenCalledTimes(1);

  await userEvent.click(screen.getByRole('button', { name: /I reviewed the conflict/ }));
  expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(2));
  expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'My unsaved draft title' }));
});

test('assignee select is offered only when requested', () => {
  const { rerender } = render(<IncidentForm submitLabel="Save" onSubmit={() => {}} onCancel={() => {}} />);
  expect(screen.queryByLabelText('Assign to')).not.toBeInTheDocument();
  rerender(
    <IncidentForm
      showAssignee
      engineers={[{ _id: '1', name: 'Ravi' }]}
      submitLabel="Save"
      onSubmit={() => {}}
      onCancel={() => {}}
    />
  );
  expect(screen.getByLabelText('Assign to')).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Ravi' })).toBeInTheDocument();
});

test('shows engineer loading and failure states with retry', async () => {
  const retry = vi.fn();
  const { rerender } = render(
    <IncidentForm
      showAssignee
      engineersLoading
      submitLabel="Save"
      onSubmit={() => {}}
      onCancel={() => {}}
      onRetryEngineers={retry}
    />
  );
  expect(screen.getByRole('option', { name: 'Loading engineers…' })).toBeInTheDocument();
  rerender(
    <IncidentForm
      showAssignee
      engineersError="Cannot reach the server"
      submitLabel="Save"
      onSubmit={() => {}}
      onCancel={() => {}}
      onRetryEngineers={retry}
    />
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Could not load engineers');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(retry).toHaveBeenCalled();
});
