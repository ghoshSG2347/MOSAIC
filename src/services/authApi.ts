import { apiRequest } from './api';
import type { User, UserPreferences } from '../types';

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ProfilePatchPayload {
  fullName?: string;
  username?: string;
  bio?: string;
  interests?: string[];
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface VerifyEmailPayload {
  token: string;
}

/**
 * Auth, profile, and preferences API layer prepared for MOSAIC's FastAPI endpoints.
 * All requests send session cookies via `credentials: "include"`.
 */
export const authApi = {
  register(payload: RegisterPayload) {
    return apiRequest<User>('/api/auth/register', {
      method: 'POST',
      body: {
        full_name: payload.fullName,
        email: payload.email,
        password: payload.password,
      },
    });
  },

  login(payload: LoginPayload) {
    return apiRequest<User>('/api/auth/login', {
      method: 'POST',
      body: payload,
    });
  },

  logout() {
    return apiRequest<void>('/api/auth/logout', { method: 'POST' });
  },

  logoutAll() {
    return apiRequest<void>('/api/auth/logout-all', { method: 'POST' });
  },

  me() {
    return apiRequest<User>('/api/auth/me', { method: 'GET', timeoutMs: 10000 });
  },

  forgotPassword(payload: ForgotPasswordPayload) {
    return apiRequest<{ message: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: payload,
    });
  },

  resetPassword(payload: ResetPasswordPayload) {
    return apiRequest<{ message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: payload.token,
        new_password: payload.newPassword,
      },
    });
  },

  verifyEmail(payload: VerifyEmailPayload) {
    return apiRequest<{ message: string }>('/api/auth/verify-email', {
      method: 'POST',
      body: payload,
    });
  },

  getProfile() {
    return apiRequest<User>('/api/profile', { method: 'GET' });
  },

  updateProfile(payload: ProfilePatchPayload) {
    return apiRequest<User>('/api/profile', {
      method: 'PATCH',
      body: {
        full_name: payload.fullName,
        username: payload.username,
        bio: payload.bio,
        interests: payload.interests,
      },
    });
  },

  getPreferences() {
    return apiRequest<UserPreferences>('/api/preferences', { method: 'GET' });
  },

  updatePreferences(payload: Partial<UserPreferences>) {
    return apiRequest<UserPreferences>('/api/preferences', {
      method: 'PATCH',
      body: payload,
    });
  },

  changePassword(payload: { currentPassword: string; newPassword: string }) {
    return apiRequest<{ message: string }>('/api/auth/change-password', {
      method: 'POST',
      body: {
        current_password: payload.currentPassword,
        new_password: payload.newPassword,
      },
    });
  },

  exportAccountData() {
    return apiRequest<Record<string, unknown>>('/api/account/export', {
      method: 'GET',
    });
  },

  deleteAccount() {
    return apiRequest<void>('/api/account', {
      method: 'DELETE',
    });
  },
};
