import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import IncidentDetails from './IncidentDetails';
import { incidentService, userService } from '../services';
import { incidentFixture } from '../test/utils';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

vi.mock('../services', () => ({
  incidentService: {
    get: vi.fn(),
    activity: vi.fn(),
    changeStatus: vi.fn(),
    assign: vi.fn(),
    remove: vi.fn(),
  },
  userService: { engineers: vi.fn() },
}));
vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../context/ToastContext', () => ({ useToast: vi.fn() }));

const response = (data) => ({ data });
const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const concurrentError = {
  response: {
    status: 409,
    data: { error: { code: 'CONCURRENT_MODIFICATION', message: 'Incident was modified by another request' } },
  },
};

function Navigation() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/incidents/b')}>Open incident B</button>;
}

function view(route = '/incidents/a') {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <Navigation />
      <Routes>
        <Route path="/incidents/:id" element={<IncidentDetails />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuth.mockReturnValue({ user: { _id: 'admin' }, isAdmin: true });
  useToast.mockReturnValue({ success: vi.fn(), error: vi.fn() });
  userService.engineers.mockResolvedValue(response([{ _id: 'engineer', name: 'Engineer' }]));
  incidentService.activity.mockResolvedValue(response([]));
});

test('hides previous incident while a route change is loading and ignores late responses', async () => {
  const a = deferred();
  const b = deferred();
  incidentService.get.mockImplementation((id) => (id === 'a' ? a.promise : b.promise));
  view();
  await userEvent.click(screen.getByRole('button', { name: 'Open incident B' }));
  expect(screen.getByRole('status')).toHaveTextContent('Loading incident');
  expect(screen.queryByText('Database connection pool exhausted')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();

  const incidentB = incidentFixture({ _id: 'b'.repeat(24), title: 'Incident B details', incidentId: 'INC-B' });
  await act(async () => b.resolve(response(incidentB)));
  expect(await screen.findByRole('heading', { name: 'Incident B details' })).toBeInTheDocument();
  await act(async () => a.resolve(response(incidentFixture())));
  expect(screen.queryByText('Database connection pool exhausted')).not.toBeInTheDocument();
});

test('shows a route-specific 404 after a previously loaded incident', async () => {
  incidentService.get.mockImplementation((id) =>
    id === 'a'
      ? Promise.resolve(response(incidentFixture()))
      : Promise.reject({ response: { status: 404, data: { error: { message: 'Incident not found' } } } })
  );
  view();
  expect(await screen.findByRole('heading', { name: 'Database connection pool exhausted' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Open incident B' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Incident not found');
  expect(screen.queryByText('Database connection pool exhausted')).not.toBeInTheDocument();
});

test('409 refreshes incident/activity and requires review before another status action', async () => {
  const updated = incidentFixture({ title: 'Changed by another engineer', updatedAt: new Date().toISOString() });
  incidentService.get
    .mockResolvedValueOnce(response(incidentFixture()))
    .mockResolvedValueOnce(response(updated));
  incidentService.changeStatus.mockRejectedValueOnce(concurrentError).mockResolvedValueOnce({});
  view();
  await userEvent.click(await screen.findByRole('button', { name: 'Start work' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('changed elsewhere');
  expect(await screen.findByRole('heading', { name: 'Changed by another engineer' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Start work' })).toBeDisabled();
  expect(incidentService.changeStatus).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: 'I reviewed the latest incident' }));
  await userEvent.click(screen.getByRole('button', { name: 'Start work' }));
  await waitFor(() => expect(incidentService.changeStatus).toHaveBeenCalledTimes(2));
});

test('409 on deletion refreshes data and never retries until explicit review and confirmation', async () => {
  incidentService.get
    .mockResolvedValueOnce(response(incidentFixture()))
    .mockResolvedValueOnce(response(incidentFixture({ title: 'Fresh deletion target' })));
  incidentService.remove.mockRejectedValueOnce(concurrentError).mockResolvedValueOnce({});
  view();
  await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  await userEvent.click(screen.getByRole('button', { name: 'Delete incident' }));

  expect(await screen.findByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Fresh deletion target' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete incident' })).toBeDisabled();
  expect(incidentService.remove).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: /I reviewed the latest incident/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Delete incident' }));
  await waitFor(() => expect(incidentService.remove).toHaveBeenCalledTimes(2));
});

test('shows recoverable engineer-option loading and failure states', async () => {
  userService.engineers.mockRejectedValueOnce({
    response: { data: { error: { message: 'Engineer service unavailable' } } },
  });
  view();
  expect(await screen.findByText('Engineer service unavailable')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  userService.engineers.mockResolvedValueOnce(response([{ _id: 'engineer', name: 'Engineer' }]));
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByLabelText('Engineer')).toBeInTheDocument();
});
