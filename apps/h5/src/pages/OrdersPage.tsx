import React, { useEffect, useMemo, useState } from "react";
import { api, cents, text, type JsonRecord } from "../api.js";
import { ROUTES, navigate, type Route } from "../router.js";
import { useAsync } from "../useAsync.js";
import { AppBar, EmptyState, Skeleton, StatusBadge, useToast } from "../ui.js";

const ORDER_TABS: Array<{ key: string; label: string; match: (order: JsonRecord) => boolean }> = [
  { key: "all", label: "全部", match: () => true },
  {
    key: "unpaid",
    label: "待支付",
    match: (o) => text(o.paymentStatus) === "unpaid" || text(o.status) === "pending_payment"
  },
  {
    key: "paid",
    label: "进行中",
    match: (o) =>
      text(o.paymentStatus) === "paid" &&
      text(o.refundStatus) !== "completed" &&
      text(o.status) !== "completed"
  },
  {
    key: "done",
    label: "已完成",
    match: (o) =>
      text(o.status) === "completed" ||
      text(o.status) === "fulfilled" ||
      text(o.refundStatus) === "completed"
  }
];

export function OrdersPage(props: { route: Extract<Route, { name: "orders" }> }) {
  const initialTab = props.route.query.tab ?? "all";
  const [tab, setTab] = useState(initialTab);
  const [queryOrderNo, setQueryOrderNo] = useState(props.route.query.orderNo ?? "");
  const [querying, setQuerying] = useState(false);
  const ordersAsync = useAsync<JsonRecord[]>(() => api.orders(), []);
  const toast = useToast();

  useEffect(() => {
    setTab(props.route.query.tab ?? "all");
  }, [props.route.query.tab]);

  const filtered = useMemo(() => {
    const match = ORDER_TABS.find((entry) => entry.key === tab) ?? ORDER_TABS[0];
    return (ordersAsync.data ?? []).filter(match.match);
  }, [ordersAsync.data, tab]);

  const queryOrder = async () => {
    const orderNo = queryOrderNo.trim();
    if (!orderNo) {
      toast.show("请输入订单号", "error");
      return;
    }
    setQuerying(true);
    try {
      await api.publicOrder(orderNo);
      navigate(`${ROUTES.orderDetail(orderNo)}?public=1`);
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "未找到订单", "error");
    } finally {
      setQuerying(false);
    }
  };

  return (
    <div className="page">
      <AppBar
        title="查询订单"
        right={
          <button type="button" className="appbar-link" onClick={() => ordersAsync.reload()}>
            刷新
          </button>
        }
      />
      <div className="tab-bar">
        {ORDER_TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            className={entry.key === tab ? "tab tab-active" : "tab"}
            onClick={() => {
              setTab(entry.key);
              navigate(ROUTES.orders(entry.key === "all" ? undefined : entry.key), true);
            }}
          >
            {entry.label}
          </button>
        ))}
      </div>
      <div className="page-scroll has-bottom-nav has-tabs">
        <section className="card order-query-card">
          <span className="card-label">订单号查询</span>
          <div className="order-query-row">
            <input
              value={queryOrderNo}
              onChange={(event) => setQueryOrderNo(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void queryOrder();
              }}
              placeholder="请输入订单号，游客也可以查询"
            />
            <button type="button" className="btn btn-primary" disabled={querying} onClick={() => void queryOrder()}>
              {querying ? "查询中..." : "查询订单"}
            </button>
          </div>
          <p>无需登录，输入订单号即可查看支付、发货和售后状态；下方列表显示本机游客或会员身份创建的订单。</p>
        </section>

        {ordersAsync.loading ? (
          <div className="card"><Skeleton lines={6} height={56} /></div>
        ) : ordersAsync.error ? (
          <EmptyState
            title="订单加载失败"
            hint={ordersAsync.error}
            action={<button className="btn btn-primary" onClick={() => ordersAsync.reload()}>重试</button>}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={tab === "all" ? "你还没有订单" : "暂无该状态的订单"}
            hint="快去店铺看看有什么虚拟权益吧"
            action={<a className="btn btn-primary" href={`#${ROUTES.shopHome("shop-3")}`}>去逛逛</a>}
          />
        ) : (
          <ul className="order-list">
            {filtered.map((order) => (
              <li key={text(order.orderNo)}>
                <a className="order-card" href={`#${ROUTES.orderDetail(text(order.orderNo))}`}>
                  <div className="order-card-head">
                    <span className="order-shop">{text(order.shopName, "店铺")}</span>
                    <StatusBadge kind="order" status={text(order.status, "pending_payment")} />
                  </div>
                  <div className="order-card-body">
                    <div className="product-thumb" aria-hidden>
                      {(text(order.productName, "?")[0] ?? "?").toUpperCase()}
                    </div>
                    <div className="product-info">
                      <strong>{text(order.productName, "虚拟权益")}</strong>
                      <span className="product-meta">数量 × {Number(order.quantity ?? 1)}</span>
                    </div>
                    <div className="product-price">
                      <strong>{cents(order.paidAmountCents)}</strong>
                    </div>
                  </div>
                  <div className="order-card-foot">
                    <span className="order-no">订单号 {text(order.orderNo)}</span>
                    <StatusBadge kind="payment" status={text(order.paymentStatus, "unpaid")} />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
