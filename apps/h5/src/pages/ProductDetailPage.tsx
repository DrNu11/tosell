import React, { useState } from "react";
import { api, cents, num, text, type JsonRecord } from "../api.js";
import { ROUTES, navigate, type Route } from "../router.js";
import { useAsync } from "../useAsync.js";
import { AppBar, Badge, EmptyState, Skeleton } from "../ui.js";

export function ProductDetailPage(props: { route: Extract<Route, { name: "product-detail" }> }) {
  const agentProductId = props.route.params.agentProductId;
  const shopIdFromQuery = props.route.query.shop ?? "shop-3";
  const productAsync = useAsync<JsonRecord>(() => api.product(agentProductId), [agentProductId]);
  const product = productAsync.data;
  const detail = product?.product as JsonRecord | undefined;
  const fulfillmentRule = detail?.fulfillmentRule as JsonRecord | undefined;
  const afterSaleRule = detail?.afterSaleRule as JsonRecord | undefined;
  const [quantity, setQuantity] = useState(1);

  const shopId = text(product?.shopId, shopIdFromQuery);

  return (
    <div className="page">
      <AppBar title={text(detail?.name, "商品详情")} back />
      <div className="page-scroll has-cta">
        {productAsync.loading ? (
          <div className="card"><Skeleton lines={6} height={20} /></div>
        ) : productAsync.error ? (
          <EmptyState
            title="商品加载失败"
            hint={productAsync.error}
            action={<button className="btn btn-primary" onClick={() => productAsync.reload()}>重试</button>}
          />
        ) : product ? (
          <>
            <section className="product-hero">
              <div className="product-hero-thumb" aria-hidden>
                {(text(detail?.name, "?")[0] ?? "?").toUpperCase()}
              </div>
              <h2>{text(detail?.name, "虚拟权益")}</h2>
              <strong className="product-hero-price">{cents(product.salePriceCents)}</strong>
              <div className="product-hero-meta">
                <Badge tone="info">{text(product.productType, "platform_self_operated")}</Badge>
                <Badge tone={text(product.status) === "listed" ? "success" : "warn"}>
                  {text(product.status, "未知")}
                </Badge>
              </div>
            </section>

            <section className="card">
              <span className="card-label">数量</span>
              <div className="qty-row">
                <button type="button" className="qty-btn" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="减少">
                  -
                </button>
                <span className="qty-value">{quantity}</span>
                <button type="button" className="qty-btn" onClick={() => setQuantity((q) => Math.min(99, q + 1))} aria-label="增加">
                  +
                </button>
              </div>
              <div className="amount-line">
                <span>预估总价</span>
                <strong>{cents(num(product.salePriceCents) * quantity)}</strong>
              </div>
            </section>

            <section className="card">
              <span className="card-label">履约方式</span>
              <ul className="kv-list">
                <li>
                  <span>模式</span>
                  <strong>{text(fulfillmentRule?.mode, "manual")}</strong>
                </li>
                {fulfillmentRule?.slaMinutes ? (
                  <li>
                    <span>履约时效</span>
                    <strong>{num(fulfillmentRule.slaMinutes)} 分钟内</strong>
                  </li>
                ) : null}
                {fulfillmentRule?.requireRightsCode ? (
                  <li>
                    <span>权益码</span>
                    <strong>需发码</strong>
                  </li>
                ) : null}
              </ul>
            </section>

            <section className="card">
              <span className="card-label">售后规则</span>
              <ul className="kv-list">
                <li>
                  <span>支持售后</span>
                  <strong>{afterSaleRule?.supportRefund === false ? "不支持" : "支持"}</strong>
                </li>
                {afterSaleRule?.refundWindowHours ? (
                  <li>
                    <span>售后时效</span>
                    <strong>{num(afterSaleRule.refundWindowHours)} 小时内</strong>
                  </li>
                ) : null}
                {afterSaleRule?.partialRefundAllowed ? (
                  <li>
                    <span>部分退款</span>
                    <strong>支持</strong>
                  </li>
                ) : null}
              </ul>
            </section>
          </>
        ) : null}
      </div>
      {product ? (
        <footer className="cta-bar">
          <div className="cta-bar-info">
            <span>合计</span>
            <strong>{cents(num(product.salePriceCents) * quantity)}</strong>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            disabled={text(product.status) !== "listed"}
            onClick={() => navigate(ROUTES.checkout(agentProductId, shopId, quantity))}
          >
            立即购买
          </button>
        </footer>
      ) : null}
    </div>
  );
}
