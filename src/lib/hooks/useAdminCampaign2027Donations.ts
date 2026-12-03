'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { customInstance } from '@/lib/api/custom-instance';

export type Campaign2027DonationStatus = 'PENDING' | 'CONFIRMED';

export interface Campaign2027Donation {
  id: string;
  transferCode: string;
  amount: number;
  status: Campaign2027DonationStatus;
  donorType: 'student' | 'guest';
  fullName: string | null;
  studentId: string | null;
  studentClass: string | null;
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

interface DonationList {
  data: Campaign2027Donation[];
  meta: { page: number; limit: number; total: number; pages: number };
}

export interface BankStatementDetails {
  amount: number;
  transferCode: string;
  bankTransactionRef: string;
}

const endpoint = '/api/admin/campaigns/2027/donations';
const queryKey = ['admin-campaign-2027-donations'];

export function useAdminCampaign2027Donations(params: DonationQuery) {
  return useQuery({
    queryKey: [...queryKey, params],
    queryFn: ({ signal }) => customInstance<DonationList>({ url: endpoint, method: 'GET', params, signal }),
    retry: false,
    gcTime: 0,
  });
}

export function useConfirmCampaign2027Donation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, details }: { id: string; details: BankStatementDetails }) =>
      customInstance<Campaign2027Donation>({
        url: `${endpoint}/${encodeURIComponent(id)}/confirm`,
        method: 'POST',
        data: details,
      }),
    gcTime: 0,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
    },
  });
}

export function getReconciliationError(error: unknown, action: 'list' | 'confirm') {
  const status = isAxiosError(error) ? error.response?.status : undefined;

  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  if (status === 403) return 'Bạn không có quyền đối soát khoản ủng hộ.';
  if (action === 'list' && (status === 404 || status === 503)) {
    return 'Hệ thống đối soát 2027 chưa sẵn sàng. Hãy thử lại sau.';
  }
  if (action === 'confirm' && status === 409) {
    return 'Mã giao dịch có thể đã được dùng hoặc khoản ủng hộ đã được xử lý. Kiểm tra sao kê và làm mới danh sách.';
  }
  if (action === 'confirm' && (status === 400 || status === 422)) {
    return 'Thông tin sao kê chưa hợp lệ. Hãy kiểm tra lại số tiền và mã giao dịch.';
  }
  if (action === 'confirm' && status === 404) return 'Không tìm thấy khoản ủng hộ này. Hãy làm mới danh sách.';

  return action === 'list'
    ? 'Không thể tải danh sách ủng hộ 2027. Hãy thử lại.'
    : 'Chưa nhận được kết quả xác nhận. Kiểm tra danh sách trước khi đối soát giao dịch khác.';
}
