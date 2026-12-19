import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ConfirmDialog from './ConfirmDialog';
import ProtectedRoute from './ProtectedRoute';
import ActivityTimeline from './ActivityTimeline';
import { SeverityBadge } from './Badges';
import { AuthProvider } from '../context/AuthContext';

vi.mock('../services', () => ({
  authService: { me: vi.fn().mockResolvedValue({ data: { user: { _id: '1', name: 'A B', role: 'admin' } } }) },
}));

describe('ConfirmDialog', () => {
  test('confirm and cancel callbacks; Escape cancels', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        open
        danger
        title="Delete INC-1?"
        confirmLabel="Delete incident"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    expect(screen.getByRole('dialog', { name: 'Delete INC-1?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete incident' }));
    expect(onConfirm).toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalled();
  });
  test('renders nothing when closed', () => {
    render(<ConfirmDialog open={false} title="x" onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  test('traps keyboard focus and restores focus to the trigger when closed', async () => {
    function DialogHarness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open dialog</button>
          <ConfirmDialog
            open={open}
            title="Confirm action"
            onConfirm={() => {}}
            onCancel={() => setOpen(false)}
          />
        </>
      );
    }

    render(<DialogHarness />);
    const trigger = screen.getByRole('button', { name: 'Open dialog' });
    await userEvent.click(trigger);
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const confirm = screen.getByRole('button', { name: 'Confirm' });
    expect(cancel).toHaveFocus();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(confirm).toHaveFocus();
    await userEvent.keyboard('{Tab}');
    expect(cancel).toHaveFocus();
    await userEvent.click(cancel);
    expect(trigger).toHaveFocus();
  });
});

describe('ProtectedRoute', () => {
  const tree = () => (
    <MemoryRouter initialEntries={['/secret']}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<p>LOGIN</p>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/secret" element={<p>SECRET</p>} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
  test('redirects anonymous users to login', async () => {
    localStorage.clear();
    render(tree());
    expect(await screen.findByText('LOGIN')).toBeInTheDocument();
  });
  test('lets authenticated users through', async () => {
    localStorage.setItem('cloudops_token', 't');
    render(tree());
    expect(await screen.findByText('SECRET')).toBeInTheDocument();
  });
});

test('ActivityTimeline renders each event type with actor and details', () => {
  const at = '2026-01-01T10:00:00Z';
  render(
    <ActivityTimeline
      activities={[
        {
          _id: '1',
          type: 'created',
          details: { severity: 'High', environment: 'Production', service: 'api' },
          user: { name: 'Ava' },
          createdAt: at,
        },
        {
          _id: '2',
          type: 'assigned',
          details: { from: null, to: { name: 'Ravi' } },
          user: { name: 'Ava' },
          createdAt: at,
        },
        {
          _id: '3',
          type: 'severity_changed',
          details: { from: 'High', to: 'Critical' },
          user: { name: 'Ravi' },
          createdAt: at,
        },
        {
          _id: '4',
          type: 'resolved',
          details: { from: 'In Progress', to: 'Resolved', resolutionNotes: 'Rolled back deploy' },
          user: { name: 'Ravi' },
          createdAt: at,
        },
      ]}
    />
  );
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  expect(screen.getByText('Incident resolved')).toBeInTheDocument();
  expect(screen.getByText('Rolled back deploy')).toBeInTheDocument();
  expect(screen.getByText('Severity changed')).toBeInTheDocument();
});

test('SeverityBadge shows the level as text (not colour only)', () => {
  render(<SeverityBadge severity="Critical" />);
  expect(screen.getByText('Critical')).toBeInTheDocument();
});
