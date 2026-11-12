import { apiClient } from './api';
import {
  AuthResponse,
  RegisterInput,
  LoginInput,
  OnboardingInput,
} from '../types/auth';

export const authApi = {
  /**
   * Register a new student account
   */
  async register(data: RegisterInput): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/register', data);
    return res.data;
  },

  /**
   * Log in an existing student
   */
  async login(data: LoginInput): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/login', data);
    return res.data;
  },

  /**
   * Log out current session and clear HttpOnly cookie
   */
  async logout(): Promise<{ success: boolean; message: string }> {
    const res = await apiClient.post<{ success: boolean; message: string }>('/auth/logout');
    return res.data;
  },

  /**
   * Get current authenticated student profile
   */
  async getMe(): Promise<AuthResponse> {
    const res = await apiClient.get<AuthResponse>('/auth/me');
    return res.data;
  },

  /**
   * Complete student onboarding profile
   */
  async completeOnboarding(data: OnboardingInput): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/onboarding', data);
    return res.data;
  },
};
