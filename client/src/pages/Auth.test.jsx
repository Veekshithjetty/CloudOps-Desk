import { Route, Routes } from 'react-router-dom';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Login from './Login';
import Register from './Register';
import ProtectedRoute from '../components/ProtectedRoute';
import { renderWithProviders } from '../test/utils';
import { authService } from '../services';

vi.mock('../services', () => ({
  authService: { login: vi.fn(), register: vi.fn(), me: vi.fn() },
}));

const session = { data: { token: 'tok', user: { _id: 'u1', name: 'Test', email: 't@x.co', role: 'engineer' } } };
const withRoutes = (el) => (
  <Routes>
    <Route path="/login" element={el} />
    <Route path="/register" element={el} />
    <Route path="/dashboard" element={<p>DASHBOARD PAGE</p>} />
  </Routes>
);
const protectedRoutes = (
  <Routes>
    <Route path="/login" element={<p>LOGIN PAGE</p>} />
    <Route element={<ProtectedRoute />}>
      <Route path="/secret" element={<p>SECRET PAGE</p>} />
    </Route>
  </Routes>
);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('Login', () => {
  test('shows validation messages and does not call the API', async () => {
    renderWithProviders(withRoutes(<Login />), { route: '/login' });
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(authService.login).not.toHaveBeenCalled();
  });

  test('labels are associated with inputs', () => {
    renderWithProviders(withRoutes(<Login />), { route: '/login' });
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('type', 'email');
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('required');
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('aria-required', 'true');
  });

  describe('session restoration', () => {
    test('keeps the token and offers retry after a transient restoration failure', async () => {
      localStorage.setItem('cloudops_token', 'existing-token');
      authService.me.mockRejectedValueOnce({ request: {} }).mockResolvedValueOnce(session);
      renderWithProviders(protectedRoutes, { route: '/secret' });

      expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
      expect(localStorage.getItem('cloudops_token')).toBe('existing-token');
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(await screen.findByText('SECRET PAGE')).toBeInTheDocument();
      expect(authService.me).toHaveBeenCalledTimes(2);
    });

    test('clears invalid credentials and redirects after a confirmed 401', async () => {
      localStorage.setItem('cloudops_token', 'expired-token');
      authService.me.mockRejectedValueOnce({
        response: { status: 401, data: { error: { message: 'Session expired' } } },
      });
      renderWithProviders(protectedRoutes, { route: '/secret' });

      expect(await screen.findByText('LOGIN PAGE')).toBeInTheDocument();
      expect(localStorage.getItem('cloudops_token')).toBeNull();
    });
  });

  test('submits credentials, stores the token and navigates', async () => {
    authService.login.mockResolvedValue(session);
    renderWithProviders(withRoutes(<Login />), { route: '/login' });
    await userEvent.type(screen.getByLabelText(/^Email/), 't@x.co');
    await userEvent.type(screen.getByLabelText(/^Password/), 'Passw0rd1');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('DASHBOARD PAGE')).toBeInTheDocument();
    expect(authService.login).toHaveBeenCalledWith({ email: 't@x.co', password: 'Passw0rd1' });
    expect(localStorage.getItem('cloudops_token')).toBe('tok');
  });

  test('shows the server error for bad credentials', async () => {
    authService.login.mockRejectedValue({
      response: { status: 401, data: { error: { message: 'Invalid email or password' } } },
    });
    renderWithProviders(withRoutes(<Login />), { route: '/login' });
    await userEvent.type(screen.getByLabelText(/^Email/), 't@x.co');
    await userEvent.type(screen.getByLabelText(/^Password/), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(localStorage.getItem('cloudops_token')).toBeNull();
  });

  test('shows a friendly message on network failure', async () => {
    authService.login.mockRejectedValue({ request: {} });
    renderWithProviders(withRoutes(<Login />), { route: '/login' });
    await userEvent.type(screen.getByLabelText(/^Email/), 't@x.co');
    await userEvent.type(screen.getByLabelText(/^Password/), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Cannot reach the server/);
  });
});

describe('Register', () => {
  test('validates every field, including password confirmation', async () => {
    renderWithProviders(withRoutes(<Register />), { route: '/register' });
    await userEvent.type(screen.getByLabelText(/^Password/), 'weak');
    await userEvent.type(screen.getByLabelText(/^Confirm password/), 'different');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    expect(authService.register).not.toHaveBeenCalled();
  });

  test('registers without sending a role and shows duplicate-email errors', async () => {
    authService.register.mockRejectedValue({
      response: { data: { error: { message: 'An account with this email already exists' } } },
    });
    renderWithProviders(withRoutes(<Register />), { route: '/register' });
    await userEvent.type(screen.getByLabelText(/^Full name/), 'New User');
    await userEvent.type(screen.getByLabelText(/^Email/), 'new@x.co');
    await userEvent.type(screen.getByLabelText(/^Password/), 'Passw0rdOK');
    await userEvent.type(screen.getByLabelText(/^Confirm password/), 'Passw0rdOK');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already exists');
    expect(authService.register).toHaveBeenCalledWith({ name: 'New User', email: 'new@x.co', password: 'Passw0rdOK' });
  });

  test('successful registration signs in', async () => {
    authService.register.mockResolvedValue(session);
    renderWithProviders(withRoutes(<Register />), { route: '/register' });
    await userEvent.type(screen.getByLabelText(/^Full name/), 'New User');
    await userEvent.type(screen.getByLabelText(/^Email/), 'new@x.co');
    await userEvent.type(screen.getByLabelText(/^Password/), 'Passw0rdOK');
    await userEvent.type(screen.getByLabelText(/^Confirm password/), 'Passw0rdOK');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(screen.getByText('DASHBOARD PAGE')).toBeInTheDocument());
  });
});
