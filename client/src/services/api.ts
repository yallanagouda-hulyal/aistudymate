import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface HealthResponse {
  success: boolean;
  data: {
    status: string;
    service: string;
    tagline: string;
    version: string;
    timestamp: string;
    uptime: string;
    environment: string;
    database: {
      status: string;
      host: string;
      name: string;
    };
    system: {
      memory: {
        rssMB: number;
        heapUsedMB: number;
      };
      nodeVersion: string;
    };
  };
}

export async function checkBackendHealth(): Promise<HealthResponse> {
  const res = await apiClient.get<HealthResponse>('/health');
  return res.data;
}
