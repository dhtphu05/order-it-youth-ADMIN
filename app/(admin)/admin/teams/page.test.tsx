import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TeamsPage from './page';

const mocks = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), toast: vi.fn(), pending: false }));
vi.mock('@/src/lib/hooks/useAdminTeams', () => ({ useAdminTeamsList: mocks.list, useCreateAdminTeam: () => ({ mutateAsync: mocks.create, isPending: mocks.pending }) }));
vi.mock('@/components/ui/use-toast', () => ({ toast: mocks.toast }));

const teams = [
  { id: 'team-a', name: 'Đội Ánh Dương', code: 'ANH-DUONG', isActive: true, createdAt: '2026-12-03T01:00:00Z', members: [{ id: 'member-a', fullName: 'Nguyễn An', role: 'MANAGER' }, { id: 'member-b', fullName: 'Trần Bình', role: 'STAFF' }] },
  { id: 'team-b', name: 'Đội Sao Mai', code: 'SAO-MAI', isActive: false, createdAt: '2026-11-03T01:00:00Z', members: [] },
];
const result = () => ({ data: { data: teams, total: 2, limit: 20, page: 1 }, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pending = false;
  mocks.list.mockReturnValue(result());
  mocks.create.mockResolvedValue(teams[0]);
});

describe('admin team directory', () => {
  it('shows real member counts and team status beside the correct detail link', () => {
    render(<TeamsPage />);
    expect(screen.getByText('2 thành viên')).toBeInTheDocument();
    expect(screen.getByText('Chưa có thành viên')).toBeInTheDocument();
    expect(screen.getByText('ANH-DUONG')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem đội Đội Ánh Dương' })).toHaveAttribute('href', '/admin/teams/team-a');
    expect(within(screen.getByRole('region', { name: 'Danh sách đội bán hàng' })).getByText('Ngừng hoạt động')).toBeInTheDocument();
  });

  it('passes search and active filters to the existing list query', () => {
    render(<TeamsPage />);
    fireEvent.change(screen.getByLabelText('Tìm đội'), { target: { value: ' Ánh Dương ' } });
    fireEvent.change(screen.getByLabelText('Trạng thái'), { target: { value: 'false' } });
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ q: 'Ánh Dương', isActive: false, page: 1 }));
  });

  it('creates a team through the existing form and shows confirmed success feedback', async () => {
    const user = userEvent.setup();
    render(<TeamsPage />);
    await user.click(screen.getByRole('button', { name: 'Thêm đội' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Tên đội/), '  Đội Mới  ');
    await user.type(within(dialog).getByLabelText(/Mã đội/), '  DOI-MOI  ');
    await user.click(within(dialog).getByRole('button', { name: 'Tạo đội' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({ name: 'Đội Mới', code: 'DOI-MOI' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
  });

  it('keeps form values and a useful error when the team code is already taken', async () => {
    mocks.create.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409 } });
    const user = userEvent.setup();
    render(<TeamsPage />);
    await user.click(screen.getByRole('button', { name: 'Thêm đội' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Tên đội/), 'Đội Mới');
    await user.type(within(dialog).getByLabelText(/Mã đội/), 'ANH-DUONG');
    await user.click(within(dialog).getByRole('button', { name: 'Tạo đội' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Mã đội này đã được sử dụng');
    expect(within(dialog).getByLabelText(/Mã đội/)).toHaveValue('ANH-DUONG');
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('validates required team name and code before sending a request', async () => {
    const user = userEvent.setup();
    render(<TeamsPage />);
    await user.click(screen.getByRole('button', { name: 'Thêm đội' }));
    await user.click(screen.getByRole('button', { name: 'Tạo đội' }));
    expect(await screen.findByText('Vui lòng nhập tên đội.')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập mã đội.')).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it('shows retry when loading fails', () => {
    const state = { ...result(), isError: true };
    mocks.list.mockReturnValue(state);
    render(<TeamsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });

  it('explains an empty filtered directory and clears its filters', () => {
    mocks.list.mockReturnValue({ ...result(), data: { data: [], total: 0, limit: 20, page: 1 } });
    render(<TeamsPage />);
    fireEvent.change(screen.getByLabelText('Tìm đội'), { target: { value: 'Missing' } });
    fireEvent.click(screen.getByRole('button', { name: 'Xóa bộ lọc' }));
    expect(screen.getByLabelText('Tìm đội')).toHaveValue('');
    expect(mocks.list).toHaveBeenLastCalledWith(expect.objectContaining({ q: undefined, isActive: undefined, page: 1 }));
  });
});
