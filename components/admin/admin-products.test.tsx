import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminProduct } from "@/lib/hooks/useAdminProducts";
import { AdminProducts } from "./admin-products";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  refetch: vi.fn(),
  params: vi.fn(),
  toast: vi.fn(),
}));
const state = vi.hoisted(() => ({
  loading: false,
  fetching: false,
  error: false,
  empty: false,
  total: 30,
  creating: false,
  updating: false,
  removing: false,
  withImage: false,
}));
const products: AdminProduct[] = [
  {
    id: "p1",
    name: "Áo gây quỹ",
    description: "Áo đồng hành",
    is_donation_item: false,
    variants: [
      { id: "v1", sku: "AO-S", price_vnd: 50000, stock: 4, price_version: 1 },
      { id: "v2", sku: "AO-L", price_vnd: 70000, stock: 2, price_version: 1 },
    ],
  },
  {
    id: "p2",
    name: "Sổ tay",
    description: null,
    is_donation_item: true,
    variants: [{ id: "v3", sku: "SO", price_vnd: 30000, stock: 0, price_version: 1 }],
  },
  { id: "p3", name: "Sản phẩm mới", description: null, is_donation_item: false, variants: [] },
];
vi.mock("@/lib/hooks/useAdminProducts", () => ({
  useAdminProductsList: (params: { page: number }) => {
    mocks.params(params);
    return {
      products: state.empty
        ? []
        : state.withImage
          ? [{ ...products[0], image_url: "https://cdn.example.com/ao.jpg" }, ...products.slice(1)]
          : products,
      pagination: { total: state.total, page: params.page, limit: 10 },
      isLoading: state.loading,
      isFetching: state.fetching,
      isError: state.error,
      refetch: mocks.refetch,
    };
  },
  useAdminProductCreate: () => ({ createProduct: mocks.create, isPending: state.creating }),
  useAdminProductUpdate: () => ({ updateProduct: mocks.update, isPending: state.updating }),
  useAdminProductDelete: () => ({ deleteProduct: mocks.remove, isPending: state.removing }),
}));
vi.mock("@/components/ui/use-toast", () => ({ toast: mocks.toast }));
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(state, {
    loading: false,
    fetching: false,
    error: false,
    empty: false,
    total: 30,
    creating: false,
    updating: false,
    removing: false,
    withImage: false,
  });
  mocks.create.mockReset().mockResolvedValue(undefined);
  mocks.update.mockReset().mockResolvedValue(undefined);
  mocks.remove.mockReset().mockResolvedValue(undefined);
});
function openEdit() {
  fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết Áo gây quỹ" }));
  return screen.getByRole("dialog", { name: "Chỉnh sửa sản phẩm" });
}
function openMenu() {
  fireEvent.keyDown(screen.getByRole("button", { name: "Thao tác với Áo gây quỹ" }), {
    key: "Enter",
  });
}

describe("catalog product cards", () => {
  it("shows real variant price range, availability and stock in a semantic catalog", () => {
    render(<AdminProducts />);
    const list = screen.getByRole("list", { name: "Danh mục sản phẩm" });
    const card = within(list).getByRole("article", { name: "Áo gây quỹ" });
    expect(within(card).getByText("50.000 – 70.000 đ")).toBeInTheDocument();
    expect(within(card).getByText("Còn hàng")).toBeInTheDocument();
    expect(within(card).getByText("6")).toBeInTheDocument();
    expect(within(list).getByText("Hết hàng")).toBeInTheDocument();
    expect(within(list).getByText("Chưa có biến thể")).toBeInTheDocument();
    expect(list.querySelector("img")).not.toBeInTheDocument();
    expect(within(card).getByRole("img", { name: "Chưa có ảnh Áo gây quỹ" })).toBeInTheDocument();
  });

  it("opens structured information with read-only variant prices and stock", () => {
    render(<AdminProducts />);
    const dialog = openEdit();
    expect(within(dialog).getByRole("textbox", { name: /Tên sản phẩm/ })).toHaveValue("Áo gây quỹ");
    expect(within(dialog).getByRole("textbox", { name: "Mô tả" })).toHaveValue("Áo đồng hành");
    expect(within(dialog).getByText("Giá & tồn kho")).toBeInTheDocument();
    expect(within(dialog).getByText("Chỉ xem")).toBeInTheDocument();
    expect(within(dialog).getByText("AO-S")).toBeInTheDocument();
    expect(within(dialog).getByText("50.000 đ")).toBeInTheDocument();
    expect(within(dialog).queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it("creates metadata with the supported flag and announces success", async () => {
    render(<AdminProducts />);
    fireEvent.click(screen.getByRole("button", { name: "Thêm sản phẩm" }));
    const dialog = screen.getByRole("dialog", { name: "Thêm sản phẩm" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Tên sản phẩm/ }), {
      target: { value: "  Móc khóa  " },
    });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Sản phẩm quyên góp" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu sản phẩm" }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith({
        data: { name: "Móc khóa", description: "", isDonationItem: true },
      }),
    );
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "success" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("preserves input and explains a failed write", async () => {
    mocks.update.mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { message: "Tên sản phẩm đã tồn tại" } },
    });
    render(<AdminProducts />);
    const dialog = openEdit();
    fireEvent.change(within(dialog).getByRole("textbox", { name: /Tên sản phẩm/ }), {
      target: { value: "Tên mới" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Lưu sản phẩm" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Tên sản phẩm đã tồn tại");
    expect(within(dialog).getByRole("textbox", { name: /Tên sản phẩm/ })).toHaveValue("Tên mới");
  });

  it("supports keyboard actions and confirms deletion before changing data", async () => {
    render(<AdminProducts />);
    openMenu();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Xóa sản phẩm" }));
    const dialog = screen.getByRole("alertdialog", { name: "Xóa sản phẩm?" });
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Xóa sản phẩm" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith({ id: "p1" }));
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ variant: "success" }));
  });

  it("keeps deletion open on a server rejection", async () => {
    mocks.remove.mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { message: "Đang được dùng trong combo" } },
    });
    render(<AdminProducts />);
    openMenu();
    fireEvent.click(await screen.findByRole("menuitem", { name: "Xóa sản phẩm" }));
    const dialog = screen.getByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xóa sản phẩm" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Đang được dùng trong combo",
    );
  });

  it("resets pagination on search and clamps after results shrink", async () => {
    const view = render(<AdminProducts />);
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    expect(mocks.params).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm sản phẩm" }), {
      target: { value: "áo" },
    });
    expect(mocks.params).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: "áo" }));
    fireEvent.click(screen.getByRole("button", { name: "Sau" }));
    state.total = 1;
    view.rerender(<AdminProducts />);
    await waitFor(() =>
      expect(mocks.params).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1 })),
    );
  });

  it("provides useful error, loading and filtered empty recovery", () => {
    state.error = true;
    const view = render(<AdminProducts />);
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(mocks.refetch).toHaveBeenCalled();
    state.error = false;
    state.loading = true;
    view.rerender(<AdminProducts />);
    expect(screen.getByRole("status")).toHaveTextContent("Đang tải sản phẩm");
    state.loading = false;
    state.empty = true;
    view.rerender(<AdminProducts />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Tìm sản phẩm" }), {
      target: { value: "không tồn tại" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Xóa tìm kiếm" }));
    expect(screen.getByRole("searchbox", { name: "Tìm sản phẩm" })).toHaveValue("");
  });
});

it("opens editing from the keyboard menu and restores focus after cancelling", async () => {
  render(<AdminProducts />);
  const trigger = screen.getByRole("button", { name: "Thao tác với Áo gây quỹ" });
  trigger.focus();
  openMenu();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Chỉnh sửa sản phẩm" }));
  const dialog = screen.getByRole("dialog", { name: "Chỉnh sửa sản phẩm" });
  fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(mocks.update).not.toHaveBeenCalled();
});

it("updates the supported metadata and permits clearing a description", async () => {
  render(<AdminProducts />);
  const dialog = openEdit();
  fireEvent.change(within(dialog).getByRole("textbox", { name: "Mô tả" }), {
    target: { value: "" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Lưu sản phẩm" }));
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledWith({
      id: "p1",
      data: { name: "Áo gây quỹ", description: "", isDonationItem: false },
    }),
  );
  expect(mocks.toast).toHaveBeenCalledWith(
    expect.objectContaining({ title: "Đã cập nhật sản phẩm", variant: "success" }),
  );
  expect(screen.getByRole("status")).toHaveTextContent("Đã lưu thông tin sản phẩm.");
});

it("locks submission and dismissal for a pending create", async () => {
  let finish: ((value: undefined) => void) | undefined;
  mocks.create.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = render(<AdminProducts />);
  fireEvent.click(screen.getByRole("button", { name: "Thêm sản phẩm" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByRole("button", { name: "Lưu sản phẩm" })).toBeDisabled();
  fireEvent.change(within(dialog).getByRole("textbox", { name: /Tên sản phẩm/ }), {
    target: { value: "Móc khóa" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Lưu sản phẩm" }));
  state.creating = true;
  view.rerender(<AdminProducts />);
  const save = within(dialog).getByRole("button", { name: "Đang lưu…" });
  expect(save).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Hủy" })).toBeDisabled();
  expect(within(dialog).queryByRole("button", { name: "Đóng" })).not.toBeInTheDocument();
  fireEvent.click(save);
  expect(mocks.create).toHaveBeenCalledTimes(1);
  state.creating = false;
  await act(async () => {
    finish?.(undefined);
  });
});

it("keeps delete confirmation locked during deletion and supports declining it", async () => {
  let finish: ((value: undefined) => void) | undefined;
  mocks.remove.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const view = render(<AdminProducts />);
  openMenu();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Xóa sản phẩm" }));
  let dialog = screen.getByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Giữ lại" }));
  expect(mocks.remove).not.toHaveBeenCalled();
  openMenu();
  fireEvent.click(await screen.findByRole("menuitem", { name: "Xóa sản phẩm" }));
  dialog = screen.getByRole("alertdialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Xóa sản phẩm" }));
  state.removing = true;
  view.rerender(<AdminProducts />);
  expect(within(dialog).getByRole("button", { name: "Giữ lại" })).toBeDisabled();
  expect(within(dialog).getByRole("button", { name: "Đang xóa…" })).toBeDisabled();
  state.removing = false;
  await act(async () => {
    finish?.(undefined);
  });
});

it("provides a first-product action and keeps pagination safe during refresh", () => {
  state.empty = true;
  state.total = 0;
  const view = render(<AdminProducts />);
  fireEvent.click(screen.getByRole("button", { name: "Thêm sản phẩm đầu tiên" }));
  expect(screen.getByRole("dialog", { name: "Thêm sản phẩm" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
  state.empty = false;
  state.total = 30;
  state.fetching = true;
  view.rerender(<AdminProducts />);
  expect(screen.getByRole("button", { name: "Sau" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Làm mới" })).toBeDisabled();
  expect(screen.getByRole("status")).toHaveTextContent("Đang cập nhật danh mục");
});

it("uses a real supplied product image and falls back honestly if it cannot load", () => {
  state.withImage = true;
  render(<AdminProducts />);
  const card = screen.getByRole("article", { name: "Áo gây quỹ" });
  const image = within(card).getByRole("img", { name: "Áo gây quỹ" });
  expect(image).toHaveAttribute("src", "https://cdn.example.com/ao.jpg");
  fireEvent.error(image);
  expect(within(card).queryByRole("img", { name: "Áo gây quỹ" })).not.toBeInTheDocument();
  expect(within(card).getByRole("img", { name: "Chưa có ảnh Áo gây quỹ" })).toBeInTheDocument();
  expect(within(card).getByText("Ảnh chưa sẵn sàng")).toBeInTheDocument();
});
