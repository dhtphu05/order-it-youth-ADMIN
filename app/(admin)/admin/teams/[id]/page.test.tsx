import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TeamDetailPage from './page';

const mocks = vi.hoisted(() => ({ detail: vi.fn(), users: vi.fn(), add: vi.fn(), remove: vi.fn(), toast: vi.fn(), adding: false }));
vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'team-a' }) }));
vi.mock('@/src/lib/hooks/useAdminTeams', () => ({ useAdminTeamDetail: mocks.detail, useAddTeamMember: () => ({ mutateAsync: mocks.add, isPending: mocks.adding }), useRemoveTeamMember: () => ({ mutateAsync: mocks.remove, isPending: false }) }));
vi.mock('@/src/lib/hooks/useAdminUsers', () => ({ useAdminUsersList: mocks.users }));
vi.mock('@/components/ui/use-toast', () => ({ toast: mocks.toast }));
vi.mock('@/components/admin/team-sales-codes', () => ({ TeamSalesCodes: () => <section aria-label="Mã bán hàng TNV">Mã bán hàng TNV</section> }));

const team = {
  id: 'team-a', name: 'Đội Ánh Dương', code: 'ANH-DUONG', isActive: true,
  createdAt: '2026-12-03T01:00:00Z', updatedAt: '2026-12-03T02:00:00Z',
  members: [
    { id: 'member-a', userId: 'user-a', fullName: 'Nguyễn An', email: 'an@example.invalid', role: 'MANAGER' },
    { id: 'member-b', userId: 'user-b', fullName: 'Trần Bình', email: 'binh@example.invalid', role: 'STAFF' },
    { id: 'member-c', userId: 'user-c', fullName: 'Lê Chi', email: 'chi@example.invalid', role: 'STAFF' },
  ],
};
const state = () => ({ data: team, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() });
const userState = () => ({ data: { data: [{ id: 'user-a', full_name: 'Nguyễn An', email: 'an@example.invalid', role: 'STAFF' }, { id: 'new-user', full_name: 'Thành viên mới', email: 'new@example.invalid', role: 'STAFF' }] }, isLoading: false, isError: false, isFetching: false, refetch: vi.fn() });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.adding = false;
  mocks.detail.mockReturnValue(state());
  mocks.users.mockReturnValue(userState());
  mocks.add.mockReset().mockResolvedValue(team);
  mocks.remove.mockReset().mockResolvedValue({ ok: true });
});

async function chooseNewMember() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Thêm thành viên' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('radio', { name: /Thành viên mới/ }));
  return { user, dialog };
}

describe('admin team workspace', () => {
  it('shows a real team profile and counts based on current memberships', () => {
    render(<TeamDetailPage />);
    expect(screen.getByRole('heading', { name: team.name })).toBeInTheDocument();
    expect(screen.getByText('1 trưởng đội')).toBeInTheDocument();
    expect(screen.getByText('2 nhân viên')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Danh sách đội' })).toHaveAttribute('href', '/admin/teams');
    expect(screen.getByRole('region', { name: 'Mã bán hàng TNV' })).toBeInTheDocument();
  });

  it('adds an available account with the selected team role and confirms success', async () => {
    render(<TeamDetailPage />);
    const { user, dialog } = await chooseNewMember();
    expect(within(dialog).getByRole('radio', { name: /Nguyễn An/ })).toBeDisabled();
    const roleSelect = within(dialog).getByLabelText('Vai trò trong đội');
    expect(within(roleSelect).getAllByRole('option').map((option) => (option as HTMLOptionElement).value)).toEqual(['STAFF', 'MANAGER']);
    expect(within(roleSelect).queryByRole('option', { name: 'Người giao hàng' })).not.toBeInTheDocument();
    await user.selectOptions(roleSelect, 'MANAGER');
    await user.click(within(dialog).getByRole('button', { name: 'Thêm thành viên' }));
    await waitFor(() => expect(mocks.add).toHaveBeenCalledWith({ id: 'team-a', data: { userId: 'new-user', role: 'MANAGER' } }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
  });

  it('presents legacy delivery memberships as staff during migration without counting them as a separate role', () => {
    mocks.detail.mockReturnValue({ ...state(), data: { ...team, members: [{ ...team.members[2], role: 'SHIPPER' }] } });
    render(<TeamDetailPage />);
    expect(screen.getAllByText('Nhân viên')).toHaveLength(2);
    expect(screen.queryByText('Người giao hàng')).not.toBeInTheDocument();
    expect(screen.getByText('0 nhân viên')).toBeInTheDocument();
  });

  it('keeps the member form open if membership already exists', async () => {
    mocks.add.mockRejectedValueOnce({ isAxiosError: true, response: { status: 409 } });
    render(<TeamDetailPage />);
    const { user, dialog } = await chooseNewMember();
    await user.click(within(dialog).getByRole('button', { name: 'Thêm thành viên' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Tài khoản này đã là thành viên');
    expect(within(dialog).getByRole('radio', { name: /Thành viên mới/ })).toBeChecked();
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it('requires confirmation before removing a team membership', async () => {
    const user = userEvent.setup();
    render(<TeamDetailPage />);
    await user.click(screen.getAllByRole('button', { name: 'Xóa Nguyễn An khỏi đội' })[0]);
    const dialog = screen.getByRole('alertdialog');
    expect(mocks.remove).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Xóa khỏi đội' }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith({ id: 'team-a', memberId: 'member-a' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('leaves a failed removal recoverable in the confirmation dialog', async () => {
    mocks.remove.mockRejectedValueOnce(new Error('offline'));
    const user = userEvent.setup();
    render(<TeamDetailPage />);
    await user.click(screen.getAllByRole('button', { name: 'Xóa Nguyễn An khỏi đội' })[0]);
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Xóa khỏi đội' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Không thể xóa thành viên');
    expect(within(dialog).getByRole('button', { name: 'Xóa khỏi đội' })).toBeEnabled();
  });

  it('does not close or permit edits while a member is being added', async () => {
    mocks.add.mockImplementationOnce(() => new Promise(() => {}));
    render(<TeamDetailPage />);
    const { user, dialog } = await chooseNewMember();
    await user.click(within(dialog).getByRole('button', { name: 'Thêm thành viên' }));
    expect(within(dialog).getByLabelText('Vai trò trong đội')).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(mocks.add).toHaveBeenCalledOnce();
  });

  it('shows order-independent loading and retry states for the team profile', () => {
    const failed = { ...state(), isError: true };
    mocks.detail.mockReturnValue(failed);
    const view = render(<TeamDetailPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(failed.refetch).toHaveBeenCalledOnce();
    mocks.detail.mockReturnValue({ ...state(), isLoading: true });
    view.rerender(<TeamDetailPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải thông tin đội');
  });

  it('allows cancelling membership removal without sending a request', async () => {
    const user = userEvent.setup();
    render(<TeamDetailPage />);
    await user.click(screen.getAllByRole('button', { name: 'Xóa Nguyễn An khỏi đội' })[0]);
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mocks.remove).not.toHaveBeenCalled();
  });
});
