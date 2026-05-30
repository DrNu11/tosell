import React, { useState } from "react";
import { api, cents, text, type JsonRecord } from "../api.js";
import { type Route } from "../router.js";
import { useAsync } from "../useAsync.js";
import {
  AppBar,
  ConfirmDialog,
  EmptyState,
  PaymentModal,
  Skeleton,
  StatusBadge,
  useToast
} from "../ui.js";

export function OrderDetailPage(props: { route: Extract<Route, { name: "order-detail" }> }) {
  const orderNo = props.route.params.orderNo;
  const publicQuery = props.route.query.public === "1";
  const orderAsync = useAsync<JsonRecord>(() => publicQuery ? api.publicOrder(orderNo) : api.order(orderNo), [orderNo, publicQuery]);
  const toast = useToast();

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentSession, setPaymentSession] = useState<JsonRecord | null>(null);
  const [aftersaleOpen, setAftersaleOpen] = useState(false);
  const [aftersaling, setAftersaling] = useState(false);

  const order = orderAsync.data;

  const openPayment = async () => {
    if (!order) return;
    try {
      const session = await api.createMockPaymentSession(text(order.orderNo), text(order.paidAmountCents));
      setPaymentSession(session);
      setPaymentOpen(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "创建支付会话失败";
      toast.show(message, "error");
    }
  };

  const onConfirmPaid = async () => {
    if (!order || !paymentSession) return;
    try {
      await api.mockPayment(text(order.orderNo), text(order.paidAmountCents), text(paymentSession.channelTradeNo));
      toast.show("支付成功", "success");
      setPaymentOpen(false);
      setPaymentSession(null);
      orderAsync.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : "支付失败";
      toast.show(message, "error");
    }
  };

  const onMarkSessionPaid = async () => {
    if (!paymentSession) return;
    const session = await api.markMockPaymentSessionPaid(text(paymentSession.sessionId));
    setPaymentSession(session);
  };

  const onAfterSale = async () => {
    if (!order) return;
    setAftersaling(true);
    try {
      await api.createAfterSale(text(order.orderNo), text(order.paidAmountCents));
      toast.show("售后申请已提交", "success");
      setAftersaleOpen(false);
      orderAsync.reload();
    } catch (error) {
      const message = error instanceof Error ? error.message : "售后提交失败";
      toast.show(message, "error");
    } finally {
      setAftersaling(false);
    }
  };

  const canPay = order && (text(order.paymentStatus) === "unpaid" || text(order.status) === "pending_payment");
  const canAfterSale =
    order && text(order.paymentStatus) === "paid" && text(order.refundStatus) === "none";

  return (
    <div className="page">
      <AppBar title="订单详情" back />
      <div className="page-scroll has-cta">
        {orderAsync.loading ? (
          <div className="card"><Skeleton lines={6} height={20} /></div>
        ) : orderAsync.error || !order ? (
          <EmptyState
            title="订单加载失败"
            hint={orderAsync.error ?? "未找到该订单"}
            action={<button className="btn btn-primary" onClick={() => orderAsync.reload()}>重试</button>}
          />
        ) : (
          <>
            <section className="card status-card">
              <div className="status-card-row">
                <span className="card-label">订单状态</span>
                <StatusBadge kind="order" status={text(order.status, "pending_payment")} />
              </div>
              <div className="status-grid">
                <div>
                  <span>支付</span>
                  <StatusBadge kind="payment" status={text(order.paymentStatus, "unpaid")} />
                </div>
                <div>
                  <span>履约</span>
                  <StatusBadge kind="fulfillment" status={text(order.fulfillmentStatus, "not_started")} />
                </div>
                <div>
                  <span>售后</span>
                  <StatusBadge kind="refund" status={text(order.refundStatus, "none")} />
                </div>
              </div>
            </section>

            <section className="card">
              <span className="card-label">商品</span>
              <div className="checkout-product">
                <div className="product-thumb" aria-hidden>
                  {(text(order.productName, "?")[0] ?? "?").toUpperCase()}
                </div>
                <div className="product-info">
                  <strong>{text(order.productName, "虚拟权益")}</strong>
                  <span className="product-meta">{text(order.shopName, "店铺")}</span>
                </div>
                <div className="product-price">
                  <strong>{cents(order.salePriceCents)}</strong>
                </div>
              </div>
              <ul className="kv-list compact">
                <li>
                  <span>数量</span>
                  <strong>× {Number(order.quantity ?? 1)}</strong>
                </li>
                <li className="kv-total">
                  <span>支付金额</span>
                  <strong>{cents(order.paidAmountCents)}</strong>
                </li>
                {order.refundedAmountCents && Number(order.refundedAmountCents) > 0 ? (
                  <li>
                    <span>已退金额</span>
                    <strong>{cents(order.refundedAmountCents)}</strong>
                  </li>
                ) : null}
              </ul>
            </section>

            <section className="card">
              <span className="card-label">订单信息</span>
              <ul className="kv-list">
                <li>
                  <span>订单号</span>
                  <strong className="mono">{text(order.orderNo)}</strong>
                </li>
                <li>
                  <span>下单店铺</span>
                  <strong>{text(order.shopName, "店铺")}</strong>
                </li>
                {order.paidAt ? (
                  <li>
                    <span>支付时间</span>
                    <strong>{new Date(text(order.paidAt)).toLocaleString()}</strong>
                  </li>
                ) : null}
                {order.fulfilledAt ? (
                  <li>
                    <span>履约时间</span>
                    <strong>{new Date(text(order.fulfilledAt)).toLocaleString()}</strong>
                  </li>
                ) : null}
              </ul>
            </section>

            {order.customerServiceWechat ? (
              <section className="card service-card">
                <div>
                  <span className="card-label">售后客服</span>
                  <strong>{text(order.customerServiceWechat)}</strong>
                </div>
                {order.customerServiceQrUrl ? (
                  <img src={text(order.customerServiceQrUrl)} alt="客服二维码" className="service-qr" />
                ) : null}
              </section>
            ) : null}
          </>
        )}
      </div>

      {order ? (
        <footer className="cta-bar">
          {canPay ? (
            <>
              <div className="cta-bar-info">
                <span>待支付</span>
                <strong>{cents(order.paidAmountCents)}</strong>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => void openPayment()}
              >
                立即支付
              </button>
            </>
          ) : canAfterSale ? (
            <>
              <div className="cta-bar-info">
                <span>已支付</span>
                <strong>{cents(order.paidAmountCents)}</strong>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-lg"
                onClick={() => setAftersaleOpen(true)}
              >
                申请售后
              </button>
            </>
          ) : (
            <div className="cta-bar-static">订单已结束</div>
          )}
        </footer>
      ) : null}

      <ConfirmDialog
        open={aftersaleOpen}
        title="申请售后"
        description={`即将为订单 ${text(order?.orderNo ?? "")} 申请全额退款 ${cents(order?.paidAmountCents)}`}
        confirmLabel={aftersaling ? "提交中..." : "确认提交"}
        destructive
        onConfirm={() => void onAfterSale()}
        onCancel={() => setAftersaleOpen(false)}
      />

      <PaymentModal
        open={paymentOpen}
        amountCents={text(order?.paidAmountCents) || 0}
        orderNo={text(order?.orderNo)}
        sessionReady={Boolean(paymentSession)}
        onMarkPaid={onMarkSessionPaid}
        onPay={onConfirmPaid}
        onCancel={() => {
          setPaymentOpen(false);
          setPaymentSession(null);
        }}
      />
    </div>
  );
}
