import { apiClient } from './api';
import {
  DashboardOverviewResponse,
  UpdateProfilePayload,
} from '../types/dashboard';
import { AuthResponse } from '../types/auth';

export const studentApi = {
  /**
   * Fetch authenticated student dashboard overview
   */
  async getDashboardOverview(): Promise<DashboardOverviewResponse> {
    const res = await apiClient.get<DashboardOverviewResponse>('/student/dashboard');
    return res.data;
  },

  /**
   * Fetch authenticated student profile
   */
  async getProfile(): Promise<AuthResponse> {
    const res = await apiClient.get<AuthResponse>('/student/profile');
    return res.data;
  },

  /**
   * Update student profile fields
   */
  async updateProfile(payload: UpdateProfilePayload): Promise<AuthResponse> {
    const res = await apiClient.patch<AuthResponse>('/student/profile', payload);
    return res.data;
  },
};
