import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { render } from '@testing-library/react';
import Dashboard from './Dashboard';
import { dashboardService } from '../services';
import { incidentFixture } from '../test/utils';

vi.mock('../services', () => ({ dashboardService: { stats: vi.fn() } }));

const stats = (o = {}) => ({
  data: {
    totals: { total: 12, open: 4, inProgress: 3, resolved: 5, critical: 2, openCritical: 1, assignedToMe: 1 },
    averageResolution: { milliseconds: 9000000, hours: 2.5, resolvedCount: 5 },
    bySeverity: [
      { name: 'Low', count: 3 },
      { name: 'Medium', count: 4 },
      { name: 'High', count: 3 },
      { name: 'Critical', count: 2 },
    ],
    byStatus: [
      { name: 'Open', count: 4 },
      { name: 'In Progress', count: 3 },
      { name: 'Resolved', count: 5 },
    ],
    byEnvironment: [
      { name: 'Development', count: 2 },
      { name: 'Staging', count: 4 },
      { name: 'Production', count: 6 },
    ],
    trend: [{ date: '2026-01-01', created: 2, resolved: 1 }],
    recent: [incidentFixture({ title: 'Recent one here' })],
    recentlyResolved: [incidentFixture({ _id: 'b'.repeat(24), title: 'Resolved one here', status: 'Resolved' })],
    ...o,
  },
});
const view = () =>
  render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>
  );

test('shows a loading indicator, then real values from the API', async () => {
  dashboardService.stats.mockResolvedValue(stats());
  view();
  expect(screen.getByRole('status')).toHaveTextContent(/Loading dashboard/);
  expect(await screen.findByTestId('stat-Total incidents')).toHaveTextContent('12');
  expect(screen.getByTestId('stat-Open')).toHaveTextContent('4');
  expect(screen.getByTestId('stat-In progress')).toHaveTextContent('3');
  expect(screen.getByTestId('stat-Resolved')).toHaveTextContent('5');
  expect(screen.getByTestId('stat-Critical')).toHaveTextContent('2');
  expect(screen.getByTestId('stat-Avg. resolution')).toHaveTextContent('2.5 h');
  expect(
    screen.getByRole('img', { name: /Severity distribution: Low 3, Medium 4, High 3, Critical 2/ })
  ).toBeInTheDocument();
  expect(screen.getAllByText('Recent one here')[0]).toBeInTheDocument();
  expect(screen.getAllByText('Resolved one here')[0]).toBeInTheDocument();
});

test('empty database shows an empty state instead of charts', async () => {
  dashboardService.stats.mockResolvedValue(
    stats({
      totals: { total: 0, open: 0, inProgress: 0, resolved: 0, critical: 0, openCritical: 0, assignedToMe: 0 },
      averageResolution: { milliseconds: null, hours: null, resolvedCount: 0 },
      recent: [],
      recentlyResolved: [],
    })
  );
  view();
  expect(await screen.findByText('No incidents yet')).toBeInTheDocument();
  expect(screen.getByTestId('stat-Avg. resolution')).toHaveTextContent('—');
  expect(screen.queryByText('Severity distribution')).not.toBeInTheDocument();
});

test('shows an error with retry when the API fails, and recovers', async () => {
  dashboardService.stats.mockRejectedValueOnce({ request: {} }).mockResolvedValueOnce(stats());
  view();
  expect(await screen.findByRole('alert')).toHaveTextContent(/Cannot reach the server/);
  await userEvent.click(screen.getByRole('button', { name: /Try again/ }));
  expect(await screen.findByTestId('stat-Total incidents')).toHaveTextContent('12');
});
