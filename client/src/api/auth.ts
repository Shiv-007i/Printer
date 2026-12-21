import {
  meResponseSchema,
  shopStatusSchema,
  type LoginInput,
  type SignupInput,
} from '@campusprint/shared';
import { apiFetch, apiPost } from './client';

export const getMe = () => apiFetch('/api/auth/me', meResponseSchema);
export const login = (input: LoginInput) => apiPost('/api/auth/login', meResponseSchema, input);
export const signup = (input: SignupInput) => apiPost('/api/auth/signup', meResponseSchema, input);
export const logout = () => apiPost('/api/auth/logout', null);

export const getShopStatus = () => apiFetch('/api/shop/status', shopStatusSchema);
