import { apiFetch } from '../lib/apiClient';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export interface SettingsData {
  recruitmentsActive: boolean;
  resultsActive: boolean;
  isRecruitmentStarted?: boolean;
  activeMembersCount?: number | null;
}

export const settingsServices = {
  getSettings: async () => {
    const response = await apiFetch(`${API_BASE_URL}/settings`, {
      skipAuthRefresh: true,
    });
    if (!response.ok) {
      throw new Error('Failed to fetch settings');
    }
    return response.json() as Promise<SettingsData>;
  },

  updateSettings: async (settings: Partial<SettingsData>) => {
    const response = await apiFetch(`${API_BASE_URL}/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || 'Failed to update settings');
    }
    return response.json() as Promise<SettingsData>;
  },
};
