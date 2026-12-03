import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import NotFound from "@/app/not-found";
import ErrorPage from "@/app/error";
import Loading from "@/app/loading";

it("provides a real home destination when a route does not exist", () => {
  render(<NotFound />);
  expect(screen.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
});

it("retries a route failure without exposing internal error details", () => {
  const reset = vi.fn();
  render(<ErrorPage error={new Error("private implementation details")} reset={reset} />);
  expect(screen.getByRole("heading", { name: "Chưa tải được trang" })).toBeVisible();
  expect(screen.queryByText("private implementation details")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
  expect(reset).toHaveBeenCalledOnce();
});

it("announces route loading through a named status", () => {
  render(<Loading />);
  expect(screen.getByRole("status")).toHaveTextContent("Đang tải nội dung…");
});
