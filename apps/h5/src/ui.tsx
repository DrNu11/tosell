import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ROUTES, navigate } from "./router.js";

export function AppBar(props: { title: string; back?: boolean; right?: React.ReactNode }) {
  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate(ROUTES.shopHome("shop-3"), true);
    }
  }, []);
  return (
    <header className="appbar">
      {props.back ? (
        <button type="button" className="appbar-back" onClick={handleBack} aria-label="返回">
          <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden>
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </svg>
        </button>
      ) : (
        <span className="appbar-spacer" />
      )}
      <h1 className="appbar-title">{props.title}</h1>
      <div className="appbar-right">{props.right}</div>
    </header>
  );
}

export function BottomNav(props: { active: "shop" | "orders" | "me"; shopId: string }) {
  const items: Array<{ key: "shop" | "orders" | "me"; label: string; icon: React.ReactNode; href: string }> = [
    {
      key: "shop",
      label: "店铺",
      href: ROUTES.shopHome(props.shopId),
      icon: (
        <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden>
          <path d="M3 9l9-6 9 6v11a1 1 0 01-1 1h-5v-7H10v7H4a1 1 0 01-1-1V9z" stroke="currentColor" strokeWidth={1.6} fill="none" strokeLinejoin="round" />
        </svg>
      )
    },
    {
      key: "orders",
      label: "订单",
      href: ROUTES.orders(),
      icon: (
        <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden>
          <path d="M5 4h14v16H5z M9 9h6 M9 13h6 M9 17h4" stroke="currentColor" strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    },
    {
      key: "me",
      label: "我的",
      href: ROUTES.me(),
      icon: (
        <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden>
          <circle cx={12} cy={8} r={4} stroke="currentColor" strokeWidth={1.6} fill="none" />
          <path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" stroke="currentColor" strokeWidth={1.6} fill="none" strokeLinecap="round" />
        </svg>
      )
    }
  ];
  return (
    <nav className="bottomnav" role="tablist">
      {items.map((item) => (
        <a
          key={item.key}
          className={item.key === props.active ? "bottomnav-item active" : "bottomnav-item"}
          href={`#${item.href}`}
          role="tab"
          aria-selected={item.key === props.active}
        >
          <span className="bottomnav-icon">{item.icon}</span>
          <span>{item.label}</span>
        </a>
      ))}
    </nav>
  );
}

export function Badge(props: { tone?: "neutral" | "success" | "warn" | "danger" | "info"; children: React.ReactNode }) {
  return <span className={`badge badge-${props.tone ?? "neutral"}`}>{props.children}</span>;
}

export function EmptyState(props: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden>
        <svg viewBox="0 0 64 64" width={64} height={64}>
          <rect x={10} y={18} width={44} height={32} rx={4} stroke="currentColor" strokeWidth={2} fill="none" />
          <path d="M10 26h44" stroke="currentColor" strokeWidth={2} />
          <circle cx={32} cy={38} r={4} stroke="currentColor" strokeWidth={2} fill="none" />
        </svg>
      </div>
      <strong>{props.title}</strong>
      {props.hint ? <p>{props.hint}</p> : null}
      {props.action}
    </div>
  );
}

export function Skeleton(props: { lines?: number; height?: number }) {
  const lines = props.lines ?? 3;
  return (
    <div className="skeleton-block">
      {Array.from({ length: lines }, (_, i) => (
        <div className="skeleton-line" key={i} style={{ height: props.height ?? 16, width: i === lines - 1 ? "60%" : "100%" }} />
      ))}
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" aria-hidden />;
}

type ToastKind = "info" | "success" | "error";
type ToastEntry = { id: number; kind: ToastKind; message: string };

const ToastContext = createContext<{
  show: (message: string, kind?: ToastKind) => void;
}>({ show: () => undefined });

export function ToastProvider(props: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);
  const idRef = useRef(0);

  const show = useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++idRef.current;
    setToasts((prev) => [...prev, { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((entry) => entry.id !== id));
    }, 2400);
  }, []);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {props.children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((entry) => (
          <div key={entry.id} className={`toast toast-${entry.kind}`}>
            {entry.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function ConfirmDialog(props: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!props.open) return;
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") props.onCancel();
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [props.open, props.onCancel]);

  if (!props.open) return null;
  return (
    <div className="dialog-mask" role="dialog" aria-modal>
      <div className="dialog">
        <strong>{props.title}</strong>
        {props.description ? <p>{props.description}</p> : null}
        <div className="dialog-actions">
          <button type="button" className="btn btn-ghost" onClick={props.onCancel}>
            {props.cancelLabel ?? "取消"}
          </button>
          <button
            type="button"
            className={props.destructive ? "btn btn-danger" : "btn btn-primary"}
            onClick={props.onConfirm}
          >
            {props.confirmLabel ?? "确定"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function PaymentModal(props: {
  open: boolean;
  amountCents: string | number | bigint | null | undefined;
  orderNo: string;
  sessionReady: boolean;
  onMarkPaid: () => Promise<void> | void;
  onPay: () => Promise<void> | void;
  onCancel: () => void;
}) {
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [paying, setPaying] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<"waiting" | "paid" | "expired">("waiting");

  useEffect(() => {
    if (!props.open) return;
    setSecondsLeft(180);
    setPaymentStatus("waiting");
    const handler = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setPaymentStatus((status) => (status === "paid" ? "paid" : "expired"));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(handler);
  }, [props.open]);

  useEffect(() => {
    if (!props.open) return;
    const onEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !paying) props.onCancel();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [props.open, paying, props.onCancel]);

  if (!props.open) return null;

  const amount = `¥${(Number(props.amountCents ?? 0) / 100).toFixed(2)}`;
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="dialog-mask payment-mask" role="dialog" aria-modal>
      <div className="payment-modal">
        <header className="payment-head">
          <div className="payment-brand">
            <span className="payment-brand-icon" aria-hidden>
              <svg viewBox="0 0 24 24" width={20} height={20}>
                <path
                  d="M8.5 14.5l-3-2L3 14l5.5 4 11-12-2-1.7-9 10.2z"
                  fill="#2e8f6c"
                />
              </svg>
            </span>
            <strong>模拟微信支付</strong>
          </div>
          <button type="button" className="payment-close" onClick={props.onCancel} aria-label="关闭">
            <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden>
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="payment-amount">
          <span>支付金额</span>
          <strong>{amount}</strong>
        </div>

        <div className="payment-qr-wrap">
          <div className="payment-qr">
            <PaymentQrSvg />
            <div className="payment-qr-logo" aria-hidden>
              <svg viewBox="0 0 24 24" width={18} height={18}>
                <path
                  d="M8.5 14.5l-3-2L3 14l5.5 4 11-12-2-1.7-9 10.2z"
                  fill="#fff"
                />
              </svg>
            </div>
          </div>
          <p className="payment-hint">请使用微信扫描二维码完成支付</p>
          <p className="payment-timer">
            二维码剩余 <strong>{mm}:{ss}</strong>
          </p>
          <p className={`payment-state payment-state-${paymentStatus}`}>
            {paymentStatus === "waiting" ? "等待支付到账..." : paymentStatus === "paid" ? "已检测到支付到账" : "二维码已过期"}
          </p>
        </div>

        <div className="payment-order">
          <span>订单号</span>
          <em className="mono">{props.orderNo}</em>
        </div>

        <div className="payment-actions">
          <button type="button" className="btn btn-ghost btn-lg" onClick={props.onCancel} disabled={paying}>
            取消支付
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-lg"
            onClick={async () => {
              setPaying(true);
              try {
                await props.onMarkPaid();
                setPaymentStatus("paid");
              } finally {
                setPaying(false);
              }
            }}
            disabled={!props.sessionReady || paymentStatus === "expired" || paying}
          >
            模拟扫码付款
          </button>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={!props.sessionReady || paying || paymentStatus !== "paid"}
            onClick={async () => {
              setPaying(true);
              try {
                await props.onPay();
              } finally {
                setPaying(false);
              }
            }}
          >
            {paying ? "确认中..." : paymentStatus === "paid" ? "确认支付结果" : "等待到账"}
          </button>
        </div>
      </div>
    </div>
  );
}

function PaymentQrSvg() {
  return (
    <svg viewBox="0 0 100 100" className="payment-qr-svg" aria-hidden>
      <rect width="100" height="100" fill="#ffffff" />
      <g fill="#146354">
        <rect x="8" y="8" width="22" height="22" />
        <rect x="12" y="12" width="14" height="14" fill="#ffffff" />
        <rect x="15" y="15" width="8" height="8" />
        <rect x="70" y="8" width="22" height="22" />
        <rect x="74" y="12" width="14" height="14" fill="#ffffff" />
        <rect x="77" y="15" width="8" height="8" />
        <rect x="8" y="70" width="22" height="22" />
        <rect x="12" y="74" width="14" height="14" fill="#ffffff" />
        <rect x="15" y="77" width="8" height="8" />
        <rect x="38" y="10" width="6" height="6" />
        <rect x="48" y="10" width="6" height="6" />
        <rect x="58" y="10" width="6" height="6" />
        <rect x="38" y="20" width="6" height="6" />
        <rect x="58" y="20" width="6" height="6" />
        <rect x="10" y="38" width="6" height="6" />
        <rect x="20" y="38" width="6" height="6" />
        <rect x="38" y="38" width="6" height="6" />
        <rect x="48" y="38" width="6" height="6" />
        <rect x="68" y="38" width="6" height="6" />
        <rect x="78" y="38" width="6" height="6" />
        <rect x="10" y="48" width="6" height="6" />
        <rect x="28" y="48" width="6" height="6" />
        <rect x="38" y="48" width="6" height="6" />
        <rect x="48" y="48" width="6" height="6" />
        <rect x="68" y="48" width="6" height="6" />
        <rect x="78" y="48" width="6" height="6" />
        <rect x="88" y="48" width="6" height="6" />
        <rect x="10" y="58" width="6" height="6" />
        <rect x="20" y="58" width="6" height="6" />
        <rect x="38" y="58" width="6" height="6" />
        <rect x="58" y="58" width="6" height="6" />
        <rect x="78" y="58" width="6" height="6" />
        <rect x="38" y="68" width="6" height="6" />
        <rect x="48" y="68" width="6" height="6" />
        <rect x="68" y="68" width="6" height="6" />
        <rect x="38" y="78" width="6" height="6" />
        <rect x="58" y="78" width="6" height="6" />
        <rect x="68" y="78" width="6" height="6" />
        <rect x="88" y="78" width="6" height="6" />
        <rect x="38" y="88" width="6" height="6" />
        <rect x="48" y="88" width="6" height="6" />
        <rect x="68" y="88" width="6" height="6" />
        <rect x="78" y="88" width="6" height="6" />
      </g>
    </svg>
  );
}

export function StatusBadge(props: { status: string; kind: "order" | "payment" | "fulfillment" | "refund" }) {
  const map = STATUS_LABELS[props.kind] ?? {};
  const config = map[props.status] ?? { label: props.status, tone: "neutral" as const };
  return <Badge tone={config.tone}>{config.label}</Badge>;
}

const STATUS_LABELS: Record<string, Record<string, { label: string; tone: "neutral" | "success" | "warn" | "danger" | "info" }>> = {
  order: {
    pending_payment: { label: "待支付", tone: "warn" },
    paid: { label: "已支付", tone: "info" },
    fulfilled: { label: "已发货", tone: "success" },
    completed: { label: "已完成", tone: "success" },
    cancelled: { label: "已取消", tone: "neutral" },
    closed: { label: "已关闭", tone: "neutral" }
  },
  payment: {
    unpaid: { label: "未支付", tone: "warn" },
    paid: { label: "已支付", tone: "success" },
    refunded: { label: "已退款", tone: "info" },
    partial_refunded: { label: "部分退款", tone: "info" }
  },
  fulfillment: {
    not_started: { label: "未发货", tone: "neutral" },
    pending: { label: "处理中", tone: "info" },
    in_progress: { label: "履约中", tone: "info" },
    fulfilled: { label: "已发货", tone: "success" },
    failed: { label: "履约失败", tone: "danger" }
  },
  refund: {
    none: { label: "无售后", tone: "neutral" },
    pending: { label: "售后中", tone: "warn" },
    approved: { label: "售后通过", tone: "info" },
    rejected: { label: "售后驳回", tone: "danger" },
    completed: { label: "售后完成", tone: "success" }
  }
};
