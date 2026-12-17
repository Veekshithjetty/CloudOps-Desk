import { render, screen } from '@testing-library/react';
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
