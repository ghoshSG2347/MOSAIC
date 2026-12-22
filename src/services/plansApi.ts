import { apiRequest } from './api';

export interface PlanDefinition {
  id: 'free' | 'plus' | 'team';
  name: string;
  tagline: string;
  features: string[];
  selectable: boolean;
  paymentsComingSoon: boolean;
  priceLabel: string | null;
}

export interface SelectPlanResponse {
  plan: string;
  message: string;
}

export const plansApi = {
  list() {
    return apiRequest<PlanDefinition[]>('/api/plans', { method: 'GET' });
  },

  select(plan: string) {
    return apiRequest<SelectPlanResponse>('/api/plans/select', {
      method: 'POST',
      body: { plan },
    });
  },

  dismiss() {
    return apiRequest<{ dismissed: boolean }>('/api/plans/dismiss', {
      method: 'POST',
    });
  },
};
