'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { customInstance } from '@/lib/api/custom-instance';

export type Campaign2027DonationStatus = 'PENDING' | 'CONFIRMED';

export interface Campaign2027Donation {
  id: string;
  transferCode: string;
  transferContent?: string | null;
  amount: number;
  status: Campaign2027DonationStatus;
  donorType: 'student' | 'guest';
  fullName: string | null;
  studentId: string | null;
  studentClass: string | null;
  studentEmail?: string | null;
  createdAt: string;
  confirmedAt: string | null;
  bankTransactionRef: string | null;
}

interface DonationQuery {
  page: number;
  limit: number;
  search?: string;
  status?: Campaign2027DonationStatus;
}

export interface Campaign2027DonationSummary {
  totalCount: number;
  confirmedCount: number;
  confirmedAmount: number;
  pendingCount: number;
  pendingAmount: number;
}

interface DonationList {
  data: Campaign2027Donation[];
  meta: { page: number; limit: number; total: number; pages: number };
  summary?: Campaign2027DonationSummary;
}

export type Campaign2027DonationAction = 'confirm' | 'delete';

const endpoint = '/api/admin/campaigns/2027/donations';
const queryKey = ['admin-campaign-2027-donations'];

export function exportCampaign2027Donations(status?: Campaign2027DonationStatus) {
  return customInstance<Blob>({
    url: `${endpoint}/export.xlsx`,
    params: status ? { status } : undefined,
    responseType: 'blob',
  });
}

export function useAdminCampaign2027Donations(params: DonationQuery) {
  return useQuery({
    queryKey: [...queryKey, params],
    queryFn: ({ signal }) => customInstance<DonationList>({ url: endpoint, method: 'GET', params, signal }),
    retry: false,
    gcTime: 0,
  });
}

export function useCampaign2027DonationAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: Campaign2027DonationAction }) => {
      const url = `${endpoint}/${encodeURIComponent(id)}`;
      return customInstance({
        url: action === 'confirm' ? `${url}/confirm` : url,
        method: action === 'confirm' ? 'POST' : 'DELETE',
        timeout: 15_000,
      });
    },
    gcTime: 0,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function getReconciliationError(error: unknown, action: 'list' | Campaign2027DonationAction) {
  const status = isAxiosError(error) ? error.response?.status : undefined;

  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  if (status === 403) {
    return action === 'delete'
      ? 'Bạn không có quyền xóa khoản ủng hộ.'
      : 'Bạn không có quyền đối soát khoản ủng hộ.';
  }
  if (action === 'list' && (status === 404 || status === 503)) {
    return 'Hệ thống đối soát 2027 chưa sẵn sàng. Hãy thử lại sau.';
  }
  if (action !== 'list' && status === 409) {
    return 'Khoản ủng hộ đã thay đổi. Hãy làm mới danh sách.';
  }
  if (action !== 'list' && status === 404) return 'Không tìm thấy khoản ủng hộ này. Hãy làm mới danh sách.';

  if (action === 'list') return 'Không thể tải danh sách ủng hộ 2027. Hãy thử lại.';
  if (action === 'delete') return 'Chưa nhận được kết quả xóa. Hãy kiểm tra lại danh sách.';
  return 'Chưa nhận được kết quả xác nhận. Hãy kiểm tra lại danh sách.';
}
