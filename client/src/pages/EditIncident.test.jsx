import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import EditIncident from './EditIncident';
import { incidentService } from '../services';
import { useToast } from '../context/ToastContext';
import { incidentFixture } from '../test/utils';

vi.mock('../services', () => ({ incidentService: { get: vi.fn(), update: vi.fn() } }));
vi.mock('../context/ToastContext', () => ({ useToast: vi.fn() }));

const response = (data) => ({ data });
const conflict = {
  response: {
    status: 409,
    data: { error: { code: 'CONCURRENT_MODIFICATION', message: 'Conflict' } },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  useToast.mockReturnValue({ success: vi.fn(), error: vi.fn() });
});

test('refreshes current incident after 409 while preserving the unsaved draft for explicit retry', async () => {
  incidentService.get
    .mockResolvedValueOnce(response(incidentFixture()))
    .mockResolvedValueOnce(response(incidentFixture({ title: 'Latest server title' })));
  incidentService.update.mockRejectedValueOnce(conflict).mockResolvedValueOnce({});
  render(
    <MemoryRouter initialEntries={['/incidents/a/edit']}>
      <Routes>
        <Route path="/incidents/:id/edit" element={<EditIncident />} />
      </Routes>
    </MemoryRouter>
  );
  const title = await screen.findByLabelText(/^Title/);
  await userEvent.clear(title);
  await userEvent.type(title, 'My preserved unsaved title');
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('draft is preserved');
  await waitFor(() => expect(incidentService.get).toHaveBeenCalledTimes(2));
  expect(title).toHaveValue('My preserved unsaved title');
  expect(await screen.findByText('Latest server title')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: /I reviewed the conflict/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await waitFor(() => expect(incidentService.update).toHaveBeenCalledTimes(2));
});
