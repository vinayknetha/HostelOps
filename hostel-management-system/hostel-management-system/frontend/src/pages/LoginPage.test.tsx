import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '../test/test-utils';
import userEvent from '@testing-library/user-event';
import LoginPage from './LoginPage';
import { useAuthStore } from '../store';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
    mockNavigate.mockReset();
    useAuthStore.setState({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
    });
  });

  describe('Rendering', () => {
    it('should render login form', () => {
      render(<LoginPage />);

      expect(screen.getByText('Welcome back')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/you@nitc.ac.in/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/enter your password/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    it('should render remember me checkbox', () => {
      render(<LoginPage />);

      expect(screen.getByText('Remember me')).toBeInTheDocument();
    });

    it('should render forgot password link', () => {
      render(<LoginPage />);

      expect(screen.getByText('Forgot password?')).toBeInTheDocument();
    });

    it('should render demo credential buttons', () => {
      render(<LoginPage />);

      expect(screen.getByText('Staff')).toBeInTheDocument();
      expect(screen.getByText('Warden')).toBeInTheDocument();
      expect(screen.getByText('Admin')).toBeInTheDocument();
    });

    it('should render branding elements', () => {
      render(<LoginPage />);

      expect(screen.getAllByText('NITC Hostels').length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Form Validation', () => {
    it('should show error for invalid email', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'invalid-email');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
      });
    });

    it('should show error for short password', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, '12345');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/password must be at least 6 characters/i)).toBeInTheDocument();
      });
    });

    it('should not submit with empty fields', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const submitButton = screen.getByRole('button', { name: /sign in/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
      });

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('Login Flow', () => {
    it('should call login API on valid submission', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          accessToken: 'test-token',
          refreshToken: 'test-refresh',
          user: {
            id: 1,
            email: 'test@nitc.ac.in',
            firstName: 'Test',
            lastName: 'User',
            roles: ['STAFF'],
          },
        }),
      };
      mockFetch.mockResolvedValueOnce(mockResponse);

      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'test@nitc.ac.in', password: 'password123' }),
        });
      });
    });

    it('should navigate to dashboard on successful login', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          accessToken: 'test-token',
          refreshToken: 'test-refresh',
          user: {
            id: 1,
            email: 'test@nitc.ac.in',
            firstName: 'Test',
            lastName: 'User',
            roles: ['STAFF'],
          },
        }),
      };
      mockFetch.mockResolvedValueOnce(mockResponse);

      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
      });
    });

    it('should update auth store on successful login', async () => {
      const user = userEvent.setup();
      const mockUser = {
        id: 1,
        email: 'test@nitc.ac.in',
        firstName: 'Test',
        lastName: 'User',
        roles: ['STAFF'],
      };
      const mockResponse = {
        ok: true,
        json: () => Promise.resolve({
          accessToken: 'test-token',
          refreshToken: 'test-refresh',
          user: mockUser,
        }),
      };
      mockFetch.mockResolvedValueOnce(mockResponse);

      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      await waitFor(() => {
        const state = useAuthStore.getState();
        expect(state.isAuthenticated).toBe(true);
        expect(state.user).toEqual(mockUser);
      });
    });

    it('should show error message on failed login', async () => {
      const user = userEvent.setup();
      const mockResponse = {
        ok: false,
        json: () => Promise.resolve({
          error: 'Invalid email or password',
        }),
      };
      mockFetch.mockResolvedValueOnce(mockResponse);

      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, 'wrongpassword');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/invalid email or password/i)).toBeInTheDocument();
      });
    });

    it('should show error on network failure', async () => {
      const user = userEvent.setup();
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/network error|please try again/i)).toBeInTheDocument();
      });
    });
  });

  describe('Password Visibility Toggle', () => {
    it('should toggle password visibility', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      expect(passwordInput).toHaveAttribute('type', 'password');

      // Find and click the eye button
      const eyeButtons = screen.getAllByRole('button');
      const eyeButton = eyeButtons.find(btn => btn.querySelector('svg'));

      if (eyeButton) {
        await user.click(eyeButton);
        // After click, password should be visible
        expect(passwordInput).toHaveAttribute('type', 'text');
      }
    });
  });

  describe('Demo Credentials', () => {
    it('should fill Staff demo credentials when clicked', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const staffButton = screen.getByText('Staff').closest('button');
      expect(staffButton).toBeTruthy();

      if (staffButton) {
        await user.click(staffButton);

        const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i) as HTMLInputElement;
        const passwordInput = screen.getByPlaceholderText(/enter your password/i) as HTMLInputElement;

        await waitFor(() => {
          expect(emailInput.value).toBe('guesthouse@nitc.ac.in');
          expect(passwordInput.value).toBe('Admin@123');
        });
      }
    });

    it('should fill Admin demo credentials when clicked', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const adminButton = screen.getByText('Admin').closest('button');
      expect(adminButton).toBeTruthy();

      if (adminButton) {
        await user.click(adminButton);

        const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i) as HTMLInputElement;
        const passwordInput = screen.getByPlaceholderText(/enter your password/i) as HTMLInputElement;

        await waitFor(() => {
          expect(emailInput.value).toBe('admin@nitc.ac.in');
          expect(passwordInput.value).toBe('Admin@123');
        });
      }
    });

    it('should fill Warden demo credentials when clicked', async () => {
      const user = userEvent.setup();
      render(<LoginPage />);

      const wardenButton = screen.getByText('Warden').closest('button');
      expect(wardenButton).toBeTruthy();

      if (wardenButton) {
        await user.click(wardenButton);

        const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i) as HTMLInputElement;
        const passwordInput = screen.getByPlaceholderText(/enter your password/i) as HTMLInputElement;

        await waitFor(() => {
          expect(emailInput.value).toBe('lintu@nitc.ac.in');
          expect(passwordInput.value).toBe('Admin@123');
        });
      }
    });
  });

  describe('Loading State', () => {
    it('should show loading state during submission', async () => {
      const user = userEvent.setup();

      // Create a promise that we can control
      let resolveLogin: (value: any) => void;
      const loginPromise = new Promise((resolve) => {
        resolveLogin = resolve;
      });

      mockFetch.mockReturnValueOnce(loginPromise as any);

      render(<LoginPage />);

      const emailInput = screen.getByPlaceholderText(/you@nitc.ac.in/i);
      const passwordInput = screen.getByPlaceholderText(/enter your password/i);
      const submitButton = screen.getByRole('button', { name: /sign in/i });

      await user.type(emailInput, 'test@nitc.ac.in');
      await user.type(passwordInput, 'password123');
      await user.click(submitButton);

      // Button should show loading state
      await waitFor(() => {
        expect(submitButton).toBeDisabled();
      });

      // Resolve the promise
      resolveLogin!({
        ok: true,
        json: () => Promise.resolve({
          accessToken: 'test-token',
          refreshToken: 'test-refresh',
          user: { id: 1 },
        }),
      });
    });
  });
});
