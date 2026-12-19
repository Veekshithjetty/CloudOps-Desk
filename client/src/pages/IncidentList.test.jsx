import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import IncidentList from './IncidentList';
import { incidentService, userService } from '../services';
import { incidentFixture } from '../test/utils';

vi.mock('../services', () => ({ incidentService: { list: vi.fn() }, userService: { engineers: vi.fn() } }));

const page = (items, total = items.length) => ({
  data: items,
  meta: { page: 1, limit: 10, total, totalPages: Math.max(1, Math.ceil(total / 10)) },
});
const view = (props, route = '/incidents') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <IncidentList {...props} />
    </MemoryRouter>
  );
function HistoryControls() {
  const navigate = useNavigate();
  return <button onClick={() => navigate(-1)}>Browser back</button>;
}

beforeEach(() => {
  vi.clearAllMocks();
  userEvent.setup();
  userService.engineers.mockResolvedValue({ data: [{ _id: 'e1', name: 'Ravi Kumar' }] });
});

test('lists incidents with pagination info', async () => {
  incidentService.list.mockResolvedValue(page([incidentFixture()], 25));
  view();
  expect((await screen.findAllByText('Database connection pool exhausted')).length).toBeGreaterThan(0);
  expect(screen.getByText(/of/, { selector: 'p' })).toHaveTextContent('Showing 1–10 of 25');
  expect(screen.getByRole('button', { name: 'Next page' })).toBeEnabled();
});

test('requests filters, sorting and paging from the API', async () => {
  incidentService.list.mockResolvedValue(page([incidentFixture()], 25));
  view();
  await screen.findAllByText('Database connection pool exhausted');
  await userEvent.selectOptions(screen.getByLabelText('Severity'), 'Critical');
  await waitFor(() =>
    expect(incidentService.list).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'Critical', page: 1 }))
  );
  await userEvent.selectOptions(screen.getByLabelText('Sort by'), 'priority');
  await waitFor(() =>
    expect(incidentService.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ severity: 'Critical', sort: 'priority' })
    )
  );
  await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await waitFor(() => expect(incidentService.list).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 })));
});

test('empty result with active filters offers a reset', async () => {
  incidentService.list.mockResolvedValue(page([]));
  view({}, '/incidents?severity=Low');
  expect(await screen.findByText('No incidents match your filters')).toBeInTheDocument();
  incidentService.list.mockResolvedValue(page([incidentFixture()]));
  await userEvent.click(screen.getAllByRole('button', { name: 'Reset filters' })[1]);
  expect((await screen.findAllByText('Database connection pool exhausted')).length).toBeGreaterThan(0);
  expect(incidentService.list).toHaveBeenLastCalledWith(expect.objectContaining({ severity: undefined }));
});

test('"my incidents" always filters by the current user and has its own empty state', async () => {
  incidentService.list.mockResolvedValue(page([]));
  view({ mine: true }, '/my-incidents');
  expect(await screen.findByText('Nothing assigned to you')).toBeInTheDocument();
  expect(incidentService.list).toHaveBeenCalledWith(expect.objectContaining({ assignee: 'me' }));
  expect(screen.queryByLabelText('Assignee')).not.toBeInTheDocument();
});

test('shows an error state when loading fails', async () => {
  incidentService.list.mockRejectedValue({ response: { data: { error: { message: 'Server exploded' } } } });
  view();
  expect(await screen.findByRole('alert')).toHaveTextContent('Server exploded');
});

test('search draft and filters follow browser back navigation without overwriting the URL', async () => {
  incidentService.list.mockResolvedValue(page([incidentFixture()]));
  render(
    <MemoryRouter
      initialEntries={['/incidents?q=first&severity=Critical', '/incidents?q=second&severity=Low']}
      initialIndex={1}
    >
      <HistoryControls />
      <IncidentList />
    </MemoryRouter>
  );
  expect(await screen.findByLabelText('Search')).toHaveValue('second');
  await userEvent.click(screen.getByRole('button', { name: 'Browser back' }));

  await waitFor(() => {
    expect(screen.getByLabelText('Search')).toHaveValue('first');
    expect(screen.getByLabelText('Severity')).toHaveValue('Critical');
    expect(incidentService.list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'first', severity: 'Critical' }));
  });
});

test('shows loading and recoverable errors for engineer options', async () => {
  let rejectEngineers;
  userService.engineers
    .mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectEngineers = reject;
        })
    )
    .mockResolvedValueOnce({ data: [{ _id: 'e1', name: 'Ravi Kumar' }] });
  incidentService.list.mockResolvedValue(page([]));
  view();
  expect(screen.getByText('Loading assignees…')).toBeInTheDocument();
  await act(async () =>
    rejectEngineers({ response: { data: { error: { message: 'Engineer service unavailable' } } } })
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load assignees');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(userService.engineers).toHaveBeenCalledTimes(2);
});
