"use client";

import { campaignLabel } from "@/src/lib/campaign-brand";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleAlert,
  Copy,
  Download,
  Expand,
  Clock3,
  MessageSquare,
  ShoppingBag,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { OrderItems } from "@/components/orders/order-items";
import { CashOrderBadge } from "@/components/orders/cash-order-badge";
import { CASH_ORDER_REMINDER } from "@/src/lib/order-payment-copy";
import {
  fetchPublicSaleQr,
  getPublicSaleMessage,
  type PublicSalePayment,
  type PublicSaleReceipt,
} from "@/src/lib/public-sales";
import { formatVnd } from "@/src/lib/quick-order";
import { CampaignLogo } from "@/components/ui/campaign-logo";
import { CAMPAIGN_NAME, FUNDRAISER_NAME } from "@/src/lib/campaign-brand";
import styles from "./volunteer-sale-receipt.module.css";
import shared from "./volunteer-sales.module.css";

interface Props {
  code: string;
  receipt: PublicSaleReceipt | null;
  payment?: PublicSalePayment;
  error?: unknown;
  isFetching: boolean;
  onRefresh: () => unknown;
}

function qrFileName(code: string, type: string) {
  const extension = ({
    "image/png": "png",
    "image/svg+xml": "svg",
    "image/jpeg": "jpg",
    "image/webp": "webp",
  } as Record<string, string>)[type] ?? "img";
  return `QR-${code.replace(/[^a-zA-Z0-9-]/g, "")}.${extension}`;
}

export function VolunteerSaleReceipt({
  code,
  receipt,
  payment,
  error,
  isFetching,
  onRefresh,
}: Props) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [imageUrl, setImageUrl] = useState("");
  const [qrError, setQrError] = useState(false);
  const [qrAttempt, setQrAttempt] = useState(0);
  const [action, setAction] = useState<"share" | "save" | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState(false);
  const [copied, setCopied] = useState("");
  const [largeQrOpen, setLargeQrOpen] = useState(false);
  const qrRequest = useRef<Promise<Blob> | null>(null);
  const cancelled =
    payment?.order_status === "CANCELLED" ||
    (isAxiosError(error) &&
      error.response?.data?.error_code === "ORDER_CANCELLED");
  const payable = Boolean(
    payment && !error && payment.payment_status === "PENDING" && !cancelled,
  );
  const paid = !cancelled && !error && payment?.payment_status === "SUCCESS";
  const qrAvailable = payable || paid;
  const cash = payment?.payment_method === "CASH";
  const customerMessageAvailable = qrAvailable && (cash || payable);
  const customerQr = payable;
  const usesVietQrTemplate = Boolean(
    payment &&
      payment.transfer_content.length <= 40 &&
      /^[A-Za-z0-9]+ gayquyxtn27 [A-Z0-9]{6}$/.test(payment.transfer_content),
  );
  const label = cancelled
    ? "Đơn đã hủy"
    : error || !payment
      ? "Chưa cập nhật trạng thái"
      : {
          PENDING: cash ? "Chờ thanh toán khi nhận hàng" : "Chờ khách thanh toán",
          SUCCESS: "Đã thanh toán",
          FAILED: "Thanh toán thất bại",
          REFUNDED: "Đã hoàn tiền",
        }[payment.payment_status] ?? "Chưa cập nhật trạng thái";

  useEffect(() => {
    let active = true;
    setBlob(null);
    setQrError(false);
    setLargeQrOpen(false);
    qrRequest.current = null;
    if (qrAvailable) {
      const request = fetchPublicSaleQr(code);
      qrRequest.current = request;
      void request
        .then((image) => {
          if (active) setBlob(image);
        })
        .catch(() => {
          if (active) setQrError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [code, qrAvailable, qrAttempt]);

  useEffect(() => {
    if (!blob) {
      setImageUrl("");
      return;
    }
    const url = URL.createObjectURL(blob);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => {
      setFeedback("");
      setCopied("");
    }, 5000);
    return () => clearTimeout(timeout);
  }, [feedback]);

  const announce = (message: string, isError = false) => {
    setFeedback(message);
    setFeedbackError(isError);
  };
  const copy = async (value: string, target: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(target);
      announce(`Đã sao chép ${target}.`);
    } catch {
      announce(
        "Chưa sao chép được. Bạn có thể nhấn giữ nội dung bên dưới để sao chép.",
        true,
      );
    }
  };
  const saveImage = (image: Blob) => {
    const url = URL.createObjectURL(image);
    const link = document.createElement("a");
    link.href = url;
    link.download = qrFileName(code, image.type);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const shareOrSave = async (intent: "share" | "save") => {
    if (action || !qrAvailable || !payment || (intent === "share" && !customerQr)) return;
    setAction(intent);
    try {
      const image =
        blob ?? (await (qrRequest.current ?? fetchPublicSaleQr(code)));
      const file = new File([image], qrFileName(code, image.type), { type: image.type });
      if (
        intent === "share" &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        try {
          await navigator.share({
            title: `Đơn ${code}`,
            text: getPublicSaleMessage(payment, receipt),
            files: [file],
          });
          announce("Đã mở chia sẻ QR cho khách.");
        } catch (cause) {
          if (cause instanceof DOMException && cause.name === "AbortError")
            return;
          saveImage(image);
          announce("Ảnh QR đã tải. Bạn có thể gửi ảnh kèm tin nhắn cho khách.");
        }
      } else {
        saveImage(image);
        announce(
          intent === "share"
            ? "Ảnh QR đã tải. Bạn có thể gửi ảnh kèm tin nhắn cho khách."
            : "Đã tải ảnh QR. Bạn có thể gửi ảnh cho khách.",
        );
      }
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError"))
        announce(
          "Chưa tải được ảnh QR. Hãy tải lại QR rồi thử chia sẻ hoặc lưu ảnh.",
          true,
        );
    } finally {
      setAction(null);
    }
  };

  return (
    <Dialog open={largeQrOpen && qrAvailable && Boolean(imageUrl)} onOpenChange={setLargeQrOpen}>
    <div className={`${shared.page} ${styles.page}`}>
      <header className={styles.siteHeader}>
        <Link href="/" className={styles.brand} aria-label={`${FUNDRAISER_NAME} — Trang tạo đơn`}>
          <CampaignLogo className="size-10 sm:size-12" />
          <span>
            <strong>{FUNDRAISER_NAME}</strong>
            <small>Xuân tình nguyện 2027</small>
          </span>
        </Link>
        <span className={styles.orderBadge}>Đơn #{code}</span>
      </header>
      <main className={styles.main}>
        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={20} aria-hidden="true" />
          Tạo đơn mới
        </Link>
        <header className={styles.heading}>
          <span className={styles.campaignLabel}>{CAMPAIGN_NAME} · XTN 2027</span>
          <div className={styles.campaignArt} aria-hidden="true">
            <img src="/campaign/decoration-7.webp" width={640} height={427} alt="" className={styles.landscape} />
            <img src="/campaign/decoration-10.webp" width={640} height={427} alt="" className={styles.ribbon} />
          </div>
          <h1>
            {cancelled
              ? "Đơn hàng đã được hủy"
              : paid
                ? "Đơn đã thanh toán"
                : payable && imageUrl
                  ? "QR đã sẵn sàng"
                  : "Đơn đã được ghi nhận"}
          </h1>
          <p>
            {cancelled
              ? "Đơn này không còn nhận thanh toán. Tạo đơn mới khi khách muốn đặt lại."
              : paid
                ? "Hệ thống đã ghi nhận tiền. Cảm ơn bạn đã đồng hành cùng chương trình."
                : payable
                  ? cash ? "Khách thanh toán khi nhận hàng bằng tiền mặt hoặc chuyển khoản. QR của đơn luôn có sẵn để khách hoặc TNV chuyển vào quỹ." : "Gửi mã QR cho khách để hoàn tất thanh toán."
                  : "Giữ mã đơn và cập nhật trạng thái để kiểm tra giao dịch."}
          </p>
          <div className={styles.statuses}>
          <span className={`${styles.status} ${paid ? styles.paid : cancelled ? styles.cancelled : ""}`}>
            {paid ? <CheckCircle2 size={19} aria-hidden="true" /> : cancelled ? <CircleAlert size={19} aria-hidden="true" /> : <Clock3 size={19} aria-hidden="true" />}
            {label}
          </span>
          <CashOrderBadge method={payment?.payment_method} />
          </div>
        </header>

        <div className={`${styles.layout} ${qrAvailable ? styles.payableLayout : ""}`}>
          <section className={styles.paymentCard} aria-labelledby="payment-heading">
            <h2 id="payment-heading" className={styles.cardHeading}>
              <QrCode size={25} aria-hidden="true" />
              QR thanh toán của đơn
            </h2>
            <p className={styles.amountLabel}>Tổng thanh toán{!payment ? " khi tạo đơn" : ""}</p>
            <p className={styles.amount}>{formatVnd(payment?.amount_vnd ?? receipt?.amount_vnd ?? 0)}</p>
            {qrAvailable ? (
              <>
                {(cash || paid) && <p className={styles.paymentNotice}>{cash ? CASH_ORDER_REMINDER : "Đơn đã thanh toán. Không chuyển thêm; QR được giữ lại để xem và tải khi cần."}</p>}
                <div className={`${styles.qrFrame} ${!imageUrl ? styles.qrFrameLoading : ""}`}>
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={`Mã QR thanh toán đơn ${code}`}
                      className={styles.qrImage}
                    />
                  ) : qrError ? (
                    <div role="alert" className={styles.qrState}>
                      <CircleAlert size={30} aria-hidden="true" />
                      <p>Đơn đã tạo. Ảnh QR chưa tải được.</p>
                      <button type="button" className={styles.outlineButton} onClick={() => setQrAttempt((value) => value + 1)}>
                        <RefreshCw size={18} aria-hidden="true" />
                        Tải lại QR
                      </button>
                    </div>
                  ) : (
                    <div role="status" className={styles.qrState}>
                      <QrCode size={42} aria-hidden="true" />
                      <p>Đang chuẩn bị QR…</p>
                    </div>
                  )}
                </div>
                <DialogTrigger asChild>
                  <button type="button" className={`${styles.outlineButton} ${styles.qrZoomButton}`} disabled={!imageUrl}>
                    <Expand size={19} aria-hidden="true" />
                    Xem QR lớn
                  </button>
                </DialogTrigger>
                <div className={styles.bankDetails}>
                  <p>Tài khoản nhận tiền</p>
                  <strong>{payment!.bank.account_name}</strong>
                  <span className={styles.accountNumber}>{payment!.bank.account_no}</span>
                  <small>Ngân hàng {payment!.bank.bank_code}</small>
                </div>
                <div className={styles.paymentActions}>
                  <button
                    type="button"
                    className={styles.outlineButton}
                    disabled={Boolean(action) || !blob}
                    onClick={() => void shareOrSave("save")}
                  >
                    <Download size={19} aria-hidden="true" />
                    {action === "save" ? "Đang tải…" : "Tải ảnh QR"}
                  </button>
                  <button
                    type="button"
                    className={styles.outlineButton}
                    onClick={() => void copy(payment!.transfer_content, "nội dung chuyển khoản")}
                  >
                    <Copy size={19} aria-hidden="true" />
                    Sao chép nội dung
                  </button>
                </div>
                <p className={styles.bankHint}>{cash ? "Kiểm tra đúng người nhận, số tiền và nội dung của đơn trước khi chuyển vào quỹ." : paid ? "QR lấy đúng số tiền và nội dung của đơn đã lưu trên hệ thống." : "Nhắc khách kiểm tra đúng người nhận, số tiền và nội dung trước khi chuyển."}</p>
              </>
            ) : (
              <div className={styles.paymentUnavailable}>
                {paid ? <CheckCircle2 size={40} aria-hidden="true" /> : <CircleAlert size={40} aria-hidden="true" />}
                <p>{label}</p>
                <span>
                  {paid
                    ? "Khách không cần chuyển khoản thêm cho đơn này."
                    : cancelled
                      ? "QR thanh toán đã được dừng trên hệ thống."
                      : error || !payment
                        ? "Giữ mã đơn và thử cập nhật lại. Bạn không cần ghi thêm một đơn khác."
                        : "Liên hệ người phụ trách để kiểm tra giao dịch của đơn này."}
                </span>
              </div>
            )}
          </section>

          <section className={styles.sendingCard} aria-labelledby="sending-heading">
            <h2 id="sending-heading" className={styles.cardHeading}>
              <Send size={25} aria-hidden="true" />
              {customerMessageAvailable ? "Gửi khách ngay" : "Chi tiết đơn hàng"}
            </h2>
            <dl className={styles.orderDetails}>
              {receipt && (
                <div>
                  <dt>Khách hàng</dt>
                  <dd>{receipt.customer_name}</dd>
                </div>
              )}
              <div>
                <dt>Mã đơn</dt>
                <dd className={styles.orderCode}>
                  <span>{code}</span>
                  <button type="button" className={styles.iconButton} aria-label="Sao chép mã đơn" onClick={() => void copy(code, "mã đơn")}>
                    <Copy size={18} aria-hidden="true" />
                  </button>
                </dd>
              </div>
            </dl>
            {receipt?.items && (
              <div className={styles.orderItems}>
                <h3 className={styles.itemsHeading}>
                  <ShoppingBag size={18} aria-hidden="true" />
                  Sản phẩm trong đơn
                </h3>
                <OrderItems items={receipt.items} />
              </div>
            )}
            {qrAvailable && (
              <>
                <div className={styles.memo}>
                  <div className={styles.memoHeading}>
                    <h3>Nội dung chuyển khoản</h3>
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label="Sao chép nội dung chuyển khoản"
                      onClick={() => void copy(payment!.transfer_content, "nội dung chuyển khoản")}
                    >
                      {copied === "nội dung chuyển khoản" ? <Check size={19} aria-hidden="true" /> : <Copy size={19} aria-hidden="true" />}
                    </button>
                  </div>
                  <p>{payment!.transfer_content}</p>
                </div>
                {customerMessageAvailable && <div className={styles.messagePreview}>
                  <MessageSquare size={21} aria-hidden="true" />
                  <p>{getPublicSaleMessage(payment!, receipt)}</p>
                </div>}
                {customerMessageAvailable && <div className={styles.sendingActions}>
                  {customerQr && <button
                    type="button"
                    className={styles.outlineButton}
                    disabled={Boolean(action) || !blob}
                    onClick={() => void shareOrSave("share")}
                  >
                    <Send size={20} aria-hidden="true" />
                    {action === "share" ? "Đang chia sẻ…" : "Chia sẻ QR cho khách"}
                  </button>}
                  <button
                    type="button"
                    className={styles.shareButton}
                    onClick={() => void copy(getPublicSaleMessage(payment!, receipt), "tin nhắn")}
                  >
                    <Copy size={20} aria-hidden="true" />
                    Sao chép lời nhắn
                  </button>
                </div>}
              </>
            )}
            <p role={feedbackError ? "alert" : "status"} aria-live="polite" className={`${styles.feedback} ${feedbackError ? styles.feedbackError : ""}`}>
              {feedback}
            </p>
            <button type="button" className={styles.refreshButton} disabled={isFetching} onClick={() => void onRefresh()}>
              <RefreshCw size={18} className={isFetching ? styles.spinning : ""} aria-hidden="true" />
              {isFetching ? "Đang cập nhật…" : "Cập nhật trạng thái"}
            </button>
            {receipt?.seller && (
              <p className={styles.seller}>TNV phụ trách: {receipt.seller.name} · {campaignLabel(receipt.seller.team_name)}</p>
            )}
            <Link href="/" className={styles.newOrderLink}>
              <Plus size={18} aria-hidden="true" />
              Tạo đơn mới
            </Link>
          </section>
        </div>
      </main>
    </div>
    {qrAvailable && payment && imageUrl && (
      <DialogContent className={styles.largeDialog} showCloseButton={false}>
        <div className={styles.dialogToolbar}>
          <div>
            <DialogTitle className={styles.dialogTitle}>{customerQr ? "QR lớn để gửi khách" : "QR lớn của đơn"}</DialogTitle>
            <DialogDescription className={styles.dialogDescription}>
              {customerQr ? "Chụp màn hình thẻ trắng bên dưới để gửi cho khách." : cash ? "QR của đơn được giữ để xem lại hoặc chuyển vào quỹ sau khi thu tiền mặt. Nếu khách đã chuyển thẳng vào quỹ hoặc bạn đã chuyển lại rồi, không chuyển thêm." : "Đơn đã thanh toán. QR chỉ để xem lại; không chuyển thêm."}
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <button type="button" className={styles.dialogClose} aria-label="Đóng QR lớn">
              <X size={21} aria-hidden="true" />
            </button>
          </DialogClose>
        </div>
        <section className={`${styles.captureCard} ${usesVietQrTemplate ? styles.captureTemplate : ""}`} aria-label="Thẻ VietQR để chụp màn hình">
          <div className={styles.captureBrand}>
            <CampaignLogo className="size-8 rounded-md" />
            {FUNDRAISER_NAME} · {CAMPAIGN_NAME}
          </div>
          <p className={styles.captureOrder}>Đơn #{code}{receipt ? ` · ${receipt.customer_name}` : ""}</p>
          {!usesVietQrTemplate && <p className={styles.captureAmount}>{formatVnd(payment.amount_vnd)}</p>}
          <img src={imageUrl} alt={`VietQR phóng lớn cho đơn ${code}`} className={styles.captureImage} />
          {!usesVietQrTemplate && (
            <div className={styles.captureBank}>
              <strong>{payment.bank.account_name}</strong>
              <span>{payment.bank.account_no}</span>
              <small>Ngân hàng {payment.bank.bank_code}</small>
            </div>
          )}
          <div className={styles.captureMemo}>
            <span>Nội dung chuyển khoản</span>
            <p>{payment.transfer_content}</p>
          </div>
        </section>
      </DialogContent>
    )}
    </Dialog>
  );
}
