'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useAuthControllerLogin } from '@/lib/api/generated/endpoints/orderITYouthAdminAPI';
import type { LoginDto } from '@/lib/api/generated/models';
import { parseLoginResponse, saveAuth } from '@/src/lib/auth-storage';

export function useLogin() {
  const mutation = useAuthControllerLogin();
  const queryClient = useQueryClient();
  return {
    ...mutation,
    mutateAsync: async (data: LoginDto) => {
      const result = await mutation.mutateAsync({ data });
      const response = parseLoginResponse(result);
      saveAuth(response.access_token, response.user);
      queryClient.clear();
      return response;
    },
  };
}
