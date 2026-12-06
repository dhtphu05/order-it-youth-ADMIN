import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { VolunteerSaleEntry } from "./volunteer-sale-entry";

const mocks = vi.hoisted(() => ({
  submit: vi.fn(),
  save: vi.fn(),
  push: vi.fn(),
  refetch: vi.fn(),
  price: 25000,
  version: 1,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/src/lib/public-sales", () => ({
  submitPublicSale: mocks.submit,
  savePublicSaleReceipt: mocks.save,
}));
vi.mock("@/src/lib/hooks/useStorefrontCatalog", () => ({
  useStorefrontCatalog: () => ({
    products: [
      {
        id: "p-1",
        name: "Trà đào",
        variants: [
          {
            id: "v-1",
            label: "Trà đào – Ly lớn",
            priceVnd: mocks.price,
            priceVersion: mocks.version,
            stock: 20,
          },
        ],
      },
    ],
    combos: [
      {
        id: "c-1",
        name: "Combo sẻ chia",
        priceVnd: 45000,
        priceVersion: 1,
        components: [],
      },
    ],
    isLoading: false,
    isFetching: false,
    error: null,
    refetch: mocks.refetch,
  }),
}));

const fillOrder = () => {
  fireEvent.change(screen.getByLabelText(/Tên khách hàng/), {
    target: { value: "Nguyễn Minh Anh" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Thêm Trà đào – Ly lớn" }),
  );
  fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), {
    target: { value: "AB123" },
  });
};
const submitButton = () =>
  screen.getByRole("button", { name: /Xác nhận & tạo QR|Thử lại đơn này/ });

beforeEach(() => {
  sessionStorage.clear();
  mocks.submit.mockReset();
  mocks.save.mockReset();
  mocks.push.mockReset();
  mocks.price = 25000;
  mocks.version = 1;
  mocks.refetch.mockResolvedValue([]);
  mocks.submit.mockResolvedValue({
    order: { code: "XTN-001", grand_total_vnd: 25000 },
    payment: {},
    seller: {},
  });
});

describe("public volunteer sale", () => {
  it("requires a customer and five-character seller code without login, team or shipping pickers", async () => {
    render(<VolunteerSaleEntry />);
    expect(submitButton()).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Thêm Trà đào – Ly lớn" }),
    );
    fireEvent.click(submitButton());
    expect(await screen.findByText("Nhập tên khách hàng.")).toBeVisible();
    expect(
      screen.getByText("Nhập mã TNV gồm 5 ký tự chữ hoặc số."),
    ).toBeVisible();
    expect(
      screen.queryByLabelText(
        /Đội phụ trách|Người giao/,
      ),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Đăng nhập/ })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("shows the approved order layout and keeps the public sale modes explicit", () => {
    render(<VolunteerSaleEntry />);
    const brand = screen.getByRole("link", { name: "Gây quỹ XTN 2027 — Trang tạo đơn" });
    expect(brand).toHaveTextContent("Gây quỹ XTN 2027");
    expect(within(brand).getByAltText("")).toHaveAttribute("src", "/campaign/xtn-2027-logo.webp");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Tạo đơn gây quỹ",
      }),
    ).toBeVisible();
    const order = screen.getByRole("complementary", {
      name: "Kiểm tra đơn",
    });
    expect(screen.getByLabelText(/Tên khách hàng/)).toBeVisible();
    expect(within(order).getByLabelText(/Mã tình nguyện viên/)).toBeVisible();
    expect(within(order).getByText("Giao cho khách")).toBeVisible();
    expect(within(order).getByRole("group", { name: "Phương thức thanh toán" })).toBeVisible();
    expect(within(order).getByRole("radio", { name: /Chuyển khoản/ })).toBeChecked();
    expect(within(order).getByRole("radio", { name: /Thanh toán khi nhận hàng/ })).not.toBeChecked();
    expect(within(order).getByText(/trước khi nhận hàng/)).toBeVisible();
    expect(within(order).getByText("Chưa có sản phẩm nào")).toBeVisible();
  });

  it("lets keyboard users enter the customer before choosing products", () => {
    render(<VolunteerSaleEntry />);
    const customer = screen.getByLabelText(/Tên khách hàng/);
    const search = screen.getByRole("searchbox", { name: "Tìm món hoặc combo" });
    expect(customer).toHaveAttribute("autocomplete", "name");
    expect(search).toHaveAttribute("autocomplete", "off");
    expect(
      customer.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("masks the personal code and lets the volunteer reveal it without submitting", () => {
    render(<VolunteerSaleEntry />);
    fillOrder();
    const code = screen.getByLabelText(/Mã tình nguyện viên/);
    expect(code).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Hiện mã TNV" }));
    expect(code).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Ẩn mã TNV" }));
    expect(code).toHaveAttribute("type", "password");
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(JSON.stringify(sessionStorage)).not.toContain("AB123");
  });

  it("distinguishes an open keyboard from pinch zoom when keeping checkout reachable", () => {
    const viewport = Object.assign(new EventTarget(), {
      height: window.innerHeight,
      offsetTop: 0,
      scale: 1,
    });
    const original = Object.getOwnPropertyDescriptor(window, "visualViewport");
    Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
    const view = render(<VolunteerSaleEntry />);
    try {
      screen.getByLabelText(/Mã tình nguyện viên/).focus();
      viewport.height = window.innerHeight - 300;
      viewport.dispatchEvent(new Event("resize"));
      expect(view.container.firstChild).toHaveAttribute("data-keyboard-open");
      viewport.scale = 2;
      viewport.dispatchEvent(new Event("resize"));
      expect(view.container.firstChild).not.toHaveAttribute("data-keyboard-open");
      viewport.scale = 1;
      screen.getByLabelText(/Mã tình nguyện viên/).blur();
      viewport.dispatchEvent(new Event("resize"));
      expect(view.container.firstChild).not.toHaveAttribute("data-keyboard-open");
    } finally {
      view.unmount();
      if (original) Object.defineProperty(window, "visualViewport", original);
      else Reflect.deleteProperty(window, "visualViewport");
    }
  });

  it("submits an entered customer phone and leaves an empty phone out of the request", async () => {
    const view = render(<VolunteerSaleEntry />);
    fillOrder();
    const phone = screen.getByLabelText(/Số điện thoại khách/);
    expect(phone).toHaveAttribute("type", "tel");
    expect(phone).not.toBeRequired();
    fireEvent.change(phone, { target: { value: " 090 123 4567 " } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledOnce());
    expect(mocks.submit.mock.calls[0][0].customer_phone).toBe("0901234567");

    view.unmount();
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(2));
    expect(mocks.submit.mock.calls[1][0]).not.toHaveProperty("customer_phone");
  });

  it("sends transfer by default and restores a cash draft before checkout", async () => {
    const view = render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledOnce());
    expect(mocks.submit.mock.calls[0][0].payment_method).toBe("VIETQR");
    view.unmount();

    const draftView = render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(screen.getByRole("radio", { name: /Thanh toán khi nhận hàng/ }));
    draftView.unmount();
    render(<VolunteerSaleEntry />);
    expect(screen.getByRole("radio", { name: /Thanh toán khi nhận hàng/ })).toBeChecked();
    expect(screen.getByText(/tiền mặt hoặc chuyển khoản khi nhận hàng/i)).toBeVisible();
    expect(screen.getByLabelText(/Tên khách hàng/)).toHaveValue("Nguyễn Minh Anh");
    fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), { target: { value: "AB123" } });
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(2));
    expect(mocks.submit.mock.calls[1][0].payment_method).toBe("CASH");
  });

  it("shows a field error for invalid phone input and returns to the field from review", async () => {
    render(<VolunteerSaleEntry />);
    fillOrder();
    const phone = screen.getByLabelText(/Số điện thoại khách/);
    fireEvent.change(phone, { target: { value: "090ABC" } });
    fireEvent.click(screen.getByRole("button", { name: /Xem đơn/ }));
    fireEvent.click(submitButton());

    expect(await screen.findByText("Số điện thoại không hợp lệ.")).toBeVisible();
    expect(phone).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(phone).toHaveFocus());
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("submits the quantities adjusted directly from the catalog", async () => {
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(screen.getByRole("button", {
      name: "Tăng số lượng trong danh mục Trà đào – Ly lớn",
    }));
    expect(screen.getByLabelText("Số lượng Trà đào – Ly lớn")).toHaveTextContent("2");
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledOnce());
    expect(mocks.submit.mock.calls[0][0].items).toEqual([
      expect.objectContaining({ variant_id: "v-1", quantity: 2 }),
    ]);
  });

  it("keeps the cart when a seller code is rejected and never persists the code", async () => {
    mocks.submit.mockRejectedValue({
      response: {
        status: 403,
        data: {
          error_code: "SALE_CODE_INVALID",
          message: "Mã TNV không hợp lệ.",
        },
      },
    });
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/Mã TNV/);
    const cart = within(
      screen.getByRole("complementary", { name: "Kiểm tra đơn" }),
    );
    expect(cart.getByText("Trà đào", { selector: "h3" })).toBeVisible();
    expect(cart.getByText("Ly lớn")).toBeVisible();
    expect(screen.getByLabelText(/Tên khách hàng/)).toHaveValue(
      "Nguyễn Minh Anh",
    );
    expect(screen.getByLabelText(/Mã tình nguyện viên/)).toHaveValue("");
    expect(JSON.stringify(sessionStorage)).not.toContain("AB123");
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("locks an uncertain order and retries with the same idempotency key", async () => {
    mocks.submit.mockRejectedValueOnce(new Error("offline"));
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(screen.getByRole("radio", { name: /Thanh toán khi nhận hàng/ }));
    fireEvent.click(submitButton());
    await screen.findByRole("alert");
    expect(screen.getByLabelText(/Tên khách hàng/)).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Thanh toán khi nhận hàng/ })).toBeDisabled();
    expect(screen.getByRole("radio", { name: /Chuyển khoản/ })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Thêm Combo sẻ chia" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), {
      target: { value: "AB123" },
    });
    fireEvent.click(submitButton());
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/orders/XTN-001/success"),
    );
    expect(mocks.submit.mock.calls[0][0].idem_key).toBe(
      mocks.submit.mock.calls[1][0].idem_key,
    );
    expect(mocks.submit.mock.calls.map(([input]) => input.payment_method)).toEqual(["CASH", "CASH"]);
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });

  it("blocks duplicate clicks while checkout is pending", async () => {
    mocks.submit.mockImplementation(() => new Promise(() => {}));
    render(<VolunteerSaleEntry />);
    fillOrder();
    const button = submitButton();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /Đang tạo QR/ })).toBeDisabled();
  });

  it("keeps the customer, cart and private code when reviewing and returning to the catalog", () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const view = render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(screen.getByRole("button", { name: /Xem đơn/ }));
    expect(view.container.firstChild).toHaveAttribute("data-reviewing", "true");
    expect(screen.getByLabelText("Số lượng Trà đào – Ly lớn")).toHaveTextContent("1");
    fireEvent.click(screen.getByRole("button", { name: /Chọn thêm món/ }));
    expect(view.container.firstChild).toHaveAttribute("data-reviewing", "false");
    expect(screen.getByLabelText(/Tên khách hàng/)).toHaveValue("Nguyễn Minh Anh");
    expect(screen.getByLabelText(/Mã tình nguyện viên/)).toHaveValue("AB123");
    expect(JSON.stringify(sessionStorage)).not.toContain("AB123");
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("allows reviewing a cart without a name and focuses the customer field on confirmation", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const view = render(<VolunteerSaleEntry />);
    const add = screen.getByRole("button", { name: "Thêm Combo sẻ chia" });
    add.focus();
    fireEvent.click(add);
    expect(screen.getByRole("button", { name: "Tăng số lượng trong danh mục Combo sẻ chia" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: /Xem đơn/ }));
    expect(view.container.firstChild).toHaveAttribute("data-reviewing", "true");
    expect(screen.getByRole("heading", { name: "Kiểm tra đơn" })).toHaveFocus();
    fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), { target: { value: "AB123" } });
    fireEvent.click(submitButton());
    expect(view.container.firstChild).toHaveAttribute("data-reviewing", "false");
    await waitFor(() => expect(screen.getByLabelText(/Tên khách hàng/)).toHaveFocus());
    expect(screen.getByLabelText("Số lượng Combo sẻ chia")).toHaveTextContent("1");
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("keeps a confirmed order locked while opening its QR without showing an uncertain retry", async () => {
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/orders/XTN-001/success"),
    );
    const opening = screen.getByRole("button", { name: "Đang mở QR…" });
    expect(opening).toBeDisabled();
    expect(screen.getByLabelText(/Mã tình nguyện viên/)).toBeDisabled();
    expect(
      screen.queryByText(/Đơn trước chưa có kết quả/),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Thử lại đơn này" }),
    ).not.toBeInTheDocument();
    fireEvent.submit(opening.closest("form")!);
    expect(mocks.submit).toHaveBeenCalledOnce();
  });

  it.each([403, 429])(
    "keeps an uncertain order locked after a retry returns %s",
    async (status) => {
      mocks.submit.mockRejectedValueOnce(new Error("offline"));
      mocks.submit.mockRejectedValueOnce({
        response: {
          status,
          data: {
            error_code:
              status === 403 ? "SALE_CODE_INVALID" : "TOO_MANY_REQUESTS",
          },
        },
      });
      render(<VolunteerSaleEntry />);
      fillOrder();
      fireEvent.click(submitButton());
      await screen.findByRole("alert");
      fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), {
        target: { value: "WRONG" },
      });
      fireEvent.click(submitButton());
      expect(await screen.findByRole("alert")).toHaveTextContent(
        status === 403 ? /Mã TNV/ : /hơi nhanh/,
      );
      expect(screen.getByLabelText(/Tên khách hàng/)).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Thêm Combo sẻ chia" }),
      ).toBeDisabled();
      await waitFor(() =>
        expect(screen.getByLabelText(/Mã tình nguyện viên/)).toHaveFocus(),
      );
      fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), {
        target: { value: "AB123" },
      });
      fireEvent.click(submitButton());
      await waitFor(() => expect(mocks.push).toHaveBeenCalled());
      expect(
        new Set(mocks.submit.mock.calls.map(([input]) => input.idem_key)).size,
      ).toBe(1);
    },
  );

  it("preserves the attempted cart across reload and requires re-entering the seller code", async () => {
    mocks.submit.mockRejectedValueOnce(new Error("offline"));
    const view = render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    await screen.findByRole("alert");
    const attemptedKey = mocks.submit.mock.calls[0][0].idem_key;
    view.unmount();
    render(<VolunteerSaleEntry />);
    expect(screen.getByLabelText(/Tên khách hàng/)).toHaveValue(
      "Nguyễn Minh Anh",
    );
    expect(screen.getByLabelText(/Tên khách hàng/)).toBeDisabled();
    expect(screen.getByLabelText(/Mã tình nguyện viên/)).toHaveValue("");
    fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), {
      target: { value: "AB123" },
    });
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(2));
    expect(mocks.submit.mock.calls[1][0].idem_key).toBe(attemptedKey);
  });

  it("asks for confirmation again after a price change instead of navigating to QR", async () => {
    mocks.submit.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error_code: "PRICE_CHANGED",
          message: "Giá đã thay đổi.",
          details: { items: [{ variant_id: "v-1", new_price_vnd: 30000 }] },
        },
      },
    });
    mocks.refetch.mockImplementation(async () => {
      mocks.price = 30000;
      mocks.version = 2;
      return [];
    });
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(/Giá/);
    expect(screen.getByLabelText(/Tên khách hàng/)).not.toBeDisabled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.refetch).toHaveBeenCalled();
    await waitFor(() => expect(submitButton()).toBeEnabled());
    fireEvent.change(screen.getByLabelText(/Mã tình nguyện viên/), {
      target: { value: "AB123" },
    });
    fireEvent.click(submitButton());
    await waitFor(() => expect(mocks.submit).toHaveBeenCalledTimes(2));
    expect(mocks.submit.mock.calls[1][0].items).toEqual([
      expect.objectContaining({ client_price_vnd: 30000, price_version: 2 }),
    ]);
  });

  it("keeps the customer and cart while searching, clearing and resetting the catalog", () => {
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(
      screen.getByRole("button", { name: "Tăng số lượng Trà đào – Ly lớn" }),
    );
    expect(
      screen.getByLabelText("Số lượng Trà đào – Ly lớn"),
    ).toHaveTextContent("2");
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "combo" },
    });
    expect(
      screen.queryByRole("button", { name: "Thêm Trà đào – Ly lớn" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Thêm Combo sẻ chia" }),
    ).toBeVisible();
    const search = screen.getByRole("searchbox");
    fireEvent.click(screen.getByRole("button", { name: "Combo" }));
    fireEvent.change(search, { target: { value: "Nguyễn văn lợi" } });
    expect(screen.getByText("Không có món nào khớp ‘Nguyễn văn lợi’")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Xóa từ khóa" }));
    expect(search).toHaveFocus();
    expect(search).toHaveValue("");
    expect(screen.getByRole("button", { name: "Combo" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(search, { target: { value: "Nguyễn văn lợi" } });
    fireEvent.click(screen.getByRole("button", { name: "Hiện tất cả món" }));
    expect(search).toHaveValue("");
    expect(screen.getByRole("button", { name: "Tất cả" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByLabelText("Số lượng Trà đào – Ly lớn")).toHaveTextContent("2");
    fireEvent.click(
      screen.getByRole("button", { name: "Xóa Trà đào – Ly lớn" }),
    );
    expect(submitButton()).toBeDisabled();
    expect(screen.getByLabelText(/Tên khách hàng/)).toHaveValue(
      "Nguyễn Minh Anh",
    );
  });

  it("blocks price confirmation until a failed catalog refresh succeeds", async () => {
    mocks.submit.mockRejectedValueOnce({
      response: { status: 409, data: { error_code: "PRICE_CHANGED" } },
    });
    mocks.refetch.mockResolvedValueOnce([{ error: new Error("offline") }]);
    render(<VolunteerSaleEntry />);
    fillOrder();
    fireEvent.click(submitButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Chưa cập nhật được giá mới/,
    );
    expect(submitButton()).toBeDisabled();
    mocks.refetch.mockImplementation(async () => {
      mocks.price = 30000;
      mocks.version = 2;
      return [];
    });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật giá" }));
    await waitFor(() => expect(submitButton()).not.toBeDisabled());
  });
});
