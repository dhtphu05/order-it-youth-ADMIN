import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CashOrderBadge } from "./cash-order-badge";

describe("order receipt payment badge", () => {
  it("describes CASH as payment on receipt and allows the longer label to wrap in a narrow column", () => {
    render(<CashOrderBadge method="CASH" />);
    const text = screen.getByText("Thanh toán khi nhận hàng");
    expect(text).toBeVisible();
    expect(text.closest("span.inline-flex")).not.toHaveClass("whitespace-nowrap");
    expect(screen.queryByText("Tiền mặt")).not.toBeInTheDocument();
  });

  it.each(["VIETQR", "MANUAL_TRANSFER", undefined, null])("does not mark advance payment method %s as payment on receipt", (method) => {
    const { container } = render(<CashOrderBadge method={method} />);
    expect(container).toBeEmptyDOMElement();
  });
});
