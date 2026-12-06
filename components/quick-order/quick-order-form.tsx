"use client";

import { campaignLabel } from "@/src/lib/campaign-brand";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import * as z from "zod";
import { AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/use-toast";
import {
  useQuickOrderCheckout,
  useQuickOrderTeams,
} from "@/src/lib/hooks/useQuickOrder";
import {
  checkoutAttemptKey,
  checkoutReceiptKey,
  createCheckoutAttempt,
  formatVnd,
  getCartTotal,
  type CartItem,
  type CheckoutAttempt,
} from "@/src/lib/quick-order";

const schema = z
  .object({
    teamId: z.string().min(1, "Vui lòng chọn đội phụ trách."),
    fullName: z.string().trim(),
    phone: z
      .string()
      .trim()
      .refine(
        (value) => !value || /^[0-9+]{8,15}$/.test(value),
        "Nhập số điện thoại hợp lệ, từ 8 đến 15 ký tự số.",
      ),
    address: z.string().trim(),
    email: z.string().trim().email("Email không hợp lệ.").or(z.literal("")),
    note: z.string().trim(),
    fulfillmentType: z.enum(["PICKUP_SCHOOL", "DELIVERY"]),
    paymentMethod: z.enum(["CASH", "VIETQR", "MANUAL_TRANSFER"]),
  })
  .superRefine((values, context) => {
    if (values.fulfillmentType !== "DELIVERY") return;
    for (const [field, message] of [
      ["fullName", "Nhập họ tên người nhận."],
      ["phone", "Nhập số điện thoại để giao hàng."],
      ["address", "Nhập địa chỉ giao hàng."],
    ] as const) {
      if (!values[field])
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message,
        });
    }
  });

type FormValues = z.infer<typeof schema>;
interface QuickOrderFormProps {
  items: CartItem[];
  onSuccess?: (code: string) => void;
  onSubmittingChange?: (pending: boolean) => void;
}
const selectClass =
  "h-12 w-full min-w-0 rounded-2xl border-0 bg-muted/60 px-4 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function QuickOrderForm({
  items,
  onSuccess,
  onSubmittingChange,
}: QuickOrderFormProps) {
  const {
    teams,
    isLoading: teamsLoading,
    error: teamsError,
    refetch: refetchTeams,
    isFetching: teamsFetching,
  } = useQuickOrderTeams();
  const { checkout, isPending } = useQuickOrderCheckout();
  const [completed, setCompleted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const attemptRef = useRef<CheckoutAttempt | null>(null);
  const busy = isPending || completed;
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    defaultValues: {
      teamId: "",
      fullName: "",
      phone: "",
      address: "",
      email: "",
      note: "",
      fulfillmentType: "PICKUP_SCHOOL",
      paymentMethod: "CASH",
    },
  });
  const teamId = form.watch("teamId");
  const paymentMethod = form.watch("paymentMethod");
  const fulfillmentType = form.watch("fulfillmentType");
  const selectedTeam = teams.find((team) => team.id === teamId);
  const { errors } = form.formState;

  useEffect(() => {
    onSubmittingChange?.(busy);
  }, [busy, onSubmittingChange]);
  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(checkoutAttemptKey);
      if (stored) {
        const previous = JSON.parse(stored) as CheckoutAttempt;
        if (
          typeof previous.fingerprint === "string" &&
          typeof previous.payload?.idem_key === "string"
        )
          attemptRef.current = previous;
      }
    } catch {
      /* Checkout still works when browser storage is unavailable. */
    }
  }, []);
  useEffect(() => {
    if (submitError) errorRef.current?.focus();
  }, [submitError]);

  const resetForm = () => {
    form.reset();
    setSubmitError(null);
    toast({
      variant: "success",
      title: "Đã đặt lại thông tin",
      description: "Sản phẩm trong giỏ vẫn được giữ để bạn tiếp tục đặt hàng.",
    });
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    if (!selectedTeam || items.length === 0) {
      setSubmitError(
        "Chọn ít nhất một sản phẩm và đội phụ trách trước khi tạo đơn.",
      );
      return;
    }
    const attempt = createCheckoutAttempt(
      attemptRef.current,
      {
        full_name: values.fullName || undefined,
        phone: values.phone || undefined,
        email: values.email || undefined,
        address: values.address || undefined,
        note: values.note || undefined,
        fulfillment_type: values.fulfillmentType,
        payment_method: values.paymentMethod,
        team_ref_code: selectedTeam.code,
        items: items.map((item) => ({
          variant_id: item.variant_id,
          combo_id: item.combo_id,
          quantity: item.quantity,
          price_version: item.price_version,
          client_price_vnd: item.clientPriceVnd,
        })),
      },
      () => crypto.randomUUID(),
    );
    attemptRef.current = attempt;
    try {
      sessionStorage.setItem(checkoutAttemptKey, JSON.stringify(attempt));
    } catch {
      /* Keep the in-memory key for retries. */
    }
    try {
      const result = await checkout({
        payload: attempt.payload,
      });
      try {
        const {
          code,
          payment_method,
          fulfillment_type,
          items: orderItems,
          grand_total_vnd,
        } = result.order;
        sessionStorage.setItem(
          checkoutReceiptKey(code),
          JSON.stringify({
            order: {
              code,
              payment_method,
              fulfillment_type,
              items: orderItems,
              grand_total_vnd,
            },
            shipperAssignmentFailed: result.shipperAssignmentFailed,
          }),
        );
      } catch {
        /* The confirmation page can still verify the order through the API. */
      }
      attemptRef.current = null;
      try {
        sessionStorage.removeItem(checkoutAttemptKey);
      } catch {
        /* Storage may be disabled; the completed request is no longer retried. */
      }
      setCompleted(true);
      onSuccess?.(result.order.code);
    } catch (error) {
      const data: unknown = isAxiosError(error) ? error.response?.data : null;
      const code =
        data && typeof data === "object" && "error_code" in data
          ? String(data.error_code)
          : "";
      setSubmitError(
        code === "PRICE_CHANGED"
          ? "Giá sản phẩm đã thay đổi. Nhấn Cập nhật ở danh sách sản phẩm, rồi xóa và thêm lại sản phẩm trong giỏ để xác nhận giá mới."
          : code === "OUT_OF_STOCK"
            ? "Một số sản phẩm không còn đủ hàng. Hãy giảm số lượng hoặc chọn sản phẩm khác."
            : "Chưa xác nhận được kết quả tạo đơn. Kiểm tra kết nối và thử lại; lần thử lại cùng thông tin sẽ dùng lại mã yêu cầu để tránh tạo trùng.",
      );
    }
  };

  return (
    <Card className="surface min-w-0 border-0">
      <CardHeader>
        <CardTitle className="text-lg">Thông tin đặt hàng</CardTitle>
        <CardDescription>
          Chọn đội phụ trách và cách nhận hàng. Trường có dấu * là bắt buộc.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {teamsError && (
          <div
            role="alert"
            className="mb-5 rounded-2xl bg-red-50 p-4 text-sm text-red-800"
          >
            <p>Chưa tải được danh sách đội phụ trách.</p>
            <Button
              type="button"
              variant="outline"
              className="mt-3 min-h-11"
              disabled={teamsFetching}
              onClick={() => void refetchTeams()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Thử lại
            </Button>
          </div>
        )}
        {submitError && (
          <div
            ref={errorRef}
            role="alert"
            tabIndex={-1}
            className="mb-5 flex gap-2 rounded-2xl bg-red-50 p-4 text-sm text-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-600"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p>{submitError}</p>
          </div>
        )}
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <fieldset disabled={busy} className="space-y-5">
            <div>
              <label
                htmlFor="order-team"
                className="mb-2 block text-sm font-medium"
              >
                Đội phụ trách *
              </label>
              <select
                id="order-team"
                className={selectClass}
                {...form.register("teamId")}
                disabled={teamsLoading || Boolean(teamsError) || busy}
                aria-invalid={Boolean(errors.teamId)}
                aria-describedby={errors.teamId ? "team-error" : undefined}
              >
                <option value="">
                  {teamsLoading ? "Đang tải đội…" : "Chọn đội phụ trách"}
                </option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {campaignLabel(team.name)} ({team.code})
                  </option>
                ))}
              </select>
              {errors.teamId && (
                <p id="team-error" className="mt-1 text-sm text-red-700">
                  {errors.teamId.message}
                </p>
              )}
              {!teamsLoading && !teamsError && teams.length === 0 && (
                <p className="mt-2 text-sm text-amber-800">
                  Chưa có đội nhận đơn. Vui lòng quay lại sau.
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="order-fulfillment"
                className="mb-2 block text-sm font-medium"
              >
                Cách nhận hàng
              </label>
              <select
                id="order-fulfillment"
                className={selectClass}
                {...form.register("fulfillmentType")}
              >
                <option value="PICKUP_SCHOOL">Nhận tại trường</option>
                <option value="DELIVERY">Giao đến địa chỉ</option>
              </select>
            </div>
            <div className="pt-5">
              <h2 className="mb-4 text-sm font-semibold text-foreground">
                Thông tin người nhận{" "}
                {fulfillmentType === "PICKUP_SCHOOL" && (
                  <span className="font-normal text-muted-foreground">
                    (tùy chọn)
                  </span>
                )}
              </h2>
              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="order-name"
                    className="mb-2 block text-sm font-medium"
                  >
                    Họ và tên{fulfillmentType === "DELIVERY" ? " *" : ""}
                  </label>
                  <Input
                    id="order-name"
                    autoComplete="name"
                    placeholder="Ví dụ: Nguyễn Minh Anh"
                    className="h-12 rounded-2xl"
                    {...form.register("fullName")}
                    aria-invalid={Boolean(errors.fullName)}
                    aria-describedby={
                      errors.fullName ? "name-error" : undefined
                    }
                  />
                  {errors.fullName && (
                    <p id="name-error" className="mt-1 text-sm text-red-700">
                      {errors.fullName.message}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="order-phone"
                    className="mb-2 block text-sm font-medium"
                  >
                    Số điện thoại{fulfillmentType === "DELIVERY" ? " *" : ""}
                  </label>
                  <Input
                    id="order-phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    placeholder="Ví dụ: 0912345678"
                    className="h-12 rounded-2xl"
                    {...form.register("phone")}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? "phone-error" : undefined}
                  />
                  {errors.phone && (
                    <p id="phone-error" className="mt-1 text-sm text-red-700">
                      {errors.phone.message}
                    </p>
                  )}
                </div>
                {fulfillmentType === "DELIVERY" && (
                  <div>
                    <label
                      htmlFor="order-address"
                      className="mb-2 block text-sm font-medium"
                    >
                      Địa chỉ giao hàng *
                    </label>
                    <Textarea
                      id="order-address"
                      autoComplete="street-address"
                      className="min-h-24 rounded-2xl"
                      placeholder="Số nhà, đường, phường/xã…"
                      {...form.register("address")}
                      aria-invalid={Boolean(errors.address)}
                      aria-describedby={
                        errors.address ? "address-error" : undefined
                      }
                    />
                    {errors.address && (
                      <p
                        id="address-error"
                        className="mt-1 text-sm text-red-700"
                      >
                        {errors.address.message}
                      </p>
                    )}
                  </div>
                )}
                <div>
                  <label
                    htmlFor="order-email"
                    className="mb-2 block text-sm font-medium"
                  >
                    Email (tùy chọn)
                  </label>
                  <Input
                    id="order-email"
                    type="email"
                    autoComplete="email"
                    placeholder="Ví dụ: minh.anh@example.com"
                    className="h-12 rounded-2xl"
                    {...form.register("email")}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "email-error" : undefined}
                  />
                  {errors.email && (
                    <p id="email-error" className="mt-1 text-sm text-red-700">
                      {errors.email.message}
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="order-note"
                    className="mb-2 block text-sm font-medium"
                  >
                    Ghi chú (tùy chọn)
                  </label>
                  <Textarea
                    id="order-note"
                    className="min-h-24 rounded-2xl"
                    placeholder="Ví dụ: Gọi trước khi giao hàng"
                    {...form.register("note")}
                  />
                </div>
              </div>
            </div>
            <div className="pt-5">
              <label
                htmlFor="order-payment"
                className="mb-2 block text-sm font-medium"
              >
                Phương thức thanh toán
              </label>
              <select
                id="order-payment"
                className={selectClass}
                {...form.register("paymentMethod")}
              >
                <option value="CASH">Thanh toán khi nhận hàng</option>
                <option value="MANUAL_TRANSFER">Chuyển khoản ngân hàng</option>
              </select>
              <p className="mt-2 text-sm text-muted-foreground">
                {paymentMethod === "CASH"
                  ? "Khách có thể thanh toán tiền mặt hoặc chuyển khoản khi nhận hàng. Thông tin QR sẽ hiển thị sau khi tạo đơn thành công."
                  : "Khách chuyển khoản trước khi nhận hàng. Thông tin QR sẽ hiển thị sau khi tạo đơn thành công."}
              </p>
            </div>
            <div className="rounded-2xl bg-primary/5 p-4">
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">
                  Tổng tạm tính
                </span>
                <span className="text-xl font-bold tabular-nums text-primary">
                  {formatVnd(getCartTotal(items))}
                </span>
              </div>
              <Button
                type="submit"
                className="min-h-11 w-full"
                disabled={
                  busy ||
                  teamsLoading ||
                  Boolean(teamsError) ||
                  teams.length === 0 ||
                  items.length === 0
                }
              >
                {busy ? (
                  <>
                    <Spinner className="h-4 w-4" aria-hidden="true" />
                    Đang tạo đơn…
                  </>
                ) : (
                  <>
                    Tạo đơn hàng
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
              {items.length === 0 && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Thêm sản phẩm vào giỏ hàng để tiếp tục.
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full text-muted-foreground"
              disabled={!form.formState.isDirty && !submitError}
              onClick={() => {
                if (form.formState.isDirty) setResetConfirmOpen(true);
                else resetForm();
              }}
            >
              Xóa thông tin đã nhập
            </Button>
          </fieldset>
        </form>
        <AlertDialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xóa thông tin đã nhập?</AlertDialogTitle>
              <AlertDialogDescription>
                Thông tin người nhận và lựa chọn đội, giao hàng, thanh toán sẽ
                được đặt lại. Sản phẩm trong giỏ vẫn được giữ.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Giữ thông tin</AlertDialogCancel>
              <AlertDialogAction onClick={resetForm}>
                Xóa thông tin
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}
