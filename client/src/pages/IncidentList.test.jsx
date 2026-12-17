import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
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
