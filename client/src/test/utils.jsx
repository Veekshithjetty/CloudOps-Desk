import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

export function renderWithProviders(ui, { route = '/' } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthProvider>{ui}</AuthProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

export const incidentFixture = (o = {}) => ({
  _id: 'a'.repeat(24),
  incidentId: 'INC-0001',
  title: 'Database connection pool exhausted',
  description: 'Orders service cannot obtain connections.',
  service: 'orders-db',
  environment: 'Production',
  severity: 'Critical',
  status: 'Open',
  assignedTo: null,
  reporter: { _id: 'u1', name: 'Ava Admin' },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...o,
});
