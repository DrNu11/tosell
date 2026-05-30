import React, { useState } from "react";
import { api, cents, isH5Member, num, text, type JsonRecord } from "../api.js";
import { ROUTES, navigate, type Route } from "../router.js";
import { useAsync } from "../useAsync.js";
import { AppBar, EmptyState, Skeleton, Spinner, useToast } from "../ui.js";

export function CheckoutPage(props: { route: Extract<Route, { name: "checkout" }> }) {
  const agentProductId = props.route.params.agentProductId;
  const shopId = props.route.query.shop ?? "shop-3";
  const quantity = Math.max(1, Math.min(99, Number(props.route.query.qty ?? 1) || 1));
  const toast = useToast();

  const quoteAsync = useAsync<JsonRecord>(
    () => api.quote(shopId, agentProductId, quantity),
    [shopId, agentProductId, quantity]
  );
  const productAsync = useAsync<JsonRecord>(() => api.product(agentProductId), [agentProductId]);

  const [submitting, setSubmitting] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const member = isH5Member();

  const onConfirm = async () => {
    if (!quoteAsync.data) return;
    setSubmitting(true);
    try {
      const order = await api.createOrder(
        shopId,
        agentProductId,
        text(quoteAsync.data.paidAmountCents),
        quantity
      );
      toast.show("下单成功，请前往支付", "success");
      navigate(ROUTES.orderDetail(text(order.orderNo)), true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "下单失败";
      toast.show(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const applyCoupon = () => {
    if (!member) {
      toast.show("优惠券仅登录用户可用，请先登录本站账号", "error");
      return;
    }
    if (!couponCode.trim()) {
      toast.show("请输入优惠券码", "error");
      return;
    }
    setCouponApplied(true);
    toast.show("优惠券已记录，提交订单时将按后端规则校验", "success");
  };

  const detail = productAsync.data?.product as JsonRecord | undefined;
  const productName = text(detail?.name, "虚拟权益");

  return (
    <div className="page">
      <AppBar title="确认订单" back />
      <div className="page-scroll has-cta">
        <section className="card">
          <span className="card-label">商品</span>
          <div className="checkout-product">
            <div className="product-thumb" aria-hidden>
              {(productName[0] ?? "?").toUpperCase()}
            </div>
            <div className="product-info">
              <strong>{productName}</strong>
              <span className="product-meta">数量 × {quantity}</span>
            </div>
            <div className="product-price">
              <strong>{quoteAsync.loading ? <Spinner /> : cents(quoteAsync.data?.paidAmountCents)}</strong>
            </div>
          </div>
        </section>

        <section className="card">
          <span className="card-label">价格明细</span>
          {quoteAsync.loading ? (
            <Skeleton lines={3} />
          ) : quoteAsync.error ? (
            <EmptyState
              title="报价失败"
              hint={quoteAsync.error}
              action={<button className="btn btn-primary" onClick={() => quoteAsync.reload()}>重试</button>}
            />
          ) : (
            <ul className="kv-list">
              <li>
                <span>单价</span>
                <strong>{cents(quoteAsync.data?.salePriceCents)}</strong>
              </li>
              <li>
                <span>数量</span>
                <strong>× {num(quoteAsync.data?.quantity, quantity)}</strong>
              </li>
              <li className="kv-total">
                <span>应付总额</span>
                <strong>{cents(quoteAsync.data?.paidAmountCents)}</strong>
              </li>
            </ul>
          )}
        </section>

        <section className={member ? "card coupon-card" : "card coupon-card coupon-card-locked"}>
          <div className="coupon-head">
            <span aria-hidden>
              <svg viewBox="0 0 24 24" width={18} height={18}>
                <path d="M4 9V6a2 2 0 012-2h12a2 2 0 012 2v3a3 3 0 000 6v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3a3 3 0 000-6z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
                <path d="M9 9h.01M15 15h.01M15 9l-6 6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" />
              </svg>
            </span>
            <strong>优惠券</strong>
          </div>
          <div className="coupon-row">
            <input
              value={couponCode}
              onChange={(event) => {
                setCouponCode(event.target.value);
                setCouponApplied(false);
              }}
              disabled={!member}
              placeholder={member ? "请输入优惠券码" : "登录后可使用优惠券"}
            />
            {member ? (
              <button type="button" onClick={applyCoupon}>
                使用
              </button>
            ) : (
              <a href={`#${ROUTES.me()}`}>登录</a>
            )}
          </div>
          <p className={couponApplied ? "coupon-hint coupon-hint-success" : "coupon-hint"}>
            {member
              ? couponApplied
                ? "优惠券已填写，提交订单时会进入后台校验。"
                : "优惠券仅限当前登录账号使用，请确认券码来源。"
              : "优惠券仅登录用户可用，请先登录本站账号"}
          </p>
        </section>

        <section className="card hint-card">
          <span className="card-label">支付方式</span>
          <p>当前使用平台模拟支付。下单后会创建订单，再点击订单详情中的支付按钮模拟支付回调。</p>
        </section>
      </div>
      <footer className="cta-bar">
        <div className="cta-bar-info">
          <span>合计</span>
          <strong>{cents(quoteAsync.data?.paidAmountCents)}</strong>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-lg"
          disabled={!quoteAsync.data || submitting}
          onClick={() => void onConfirm()}
        >
          {submitting ? "提交中..." : "提交订单"}
        </button>
      </footer>
    </div>
  );
}
