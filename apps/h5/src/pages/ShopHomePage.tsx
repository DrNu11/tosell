import React, { useEffect, useMemo, useState } from "react";
import { api, cents, isH5Member, text, type JsonRecord } from "../api.js";
import { ROUTES, navigate, type Route } from "../router.js";
import { useAsync } from "../useAsync.js";
import { Badge, EmptyState, Skeleton, useToast } from "../ui.js";

export function ShopHomePage(props: { route: Extract<Route, { name: "shop-home" }> }) {
  const shopId = props.route.params.shopId;
  const accessAsync = useAsync<JsonRecord>(() => api.shopAccess(), []);
  const shopAsync = useAsync<JsonRecord>(() => api.shop(shopId), [shopId]);
  const productsAsync = useAsync<JsonRecord[]>(() => api.products(shopId), [shopId]);
  const toast = useToast();
  const noticeStorageKey = `tosell:purchase-notice:${shopId}`;
  const [noticeOpen, setNoticeOpen] = useState(false);

  useEffect(() => {
    if (shopAsync.error) toast.show(shopAsync.error, "error");
  }, [shopAsync.error, toast]);

  useEffect(() => {
    if (!accessAsync.data) return;
    const defaultShopId = text(accessAsync.data.defaultShopId, "shop-3");
    const shops = Array.isArray(accessAsync.data.shops) ? accessAsync.data.shops as JsonRecord[] : [];
    const canViewCurrentShop = shops.some((shop) => text(shop.id) === shopId);
    if (!canViewCurrentShop && defaultShopId !== shopId) {
      navigate(ROUTES.shopHome(defaultShopId), true);
    }
  }, [accessAsync.data, shopId]);

  const themeColor = text(shopAsync.data?.themeColor, "#0f5f6f");
  const ownerLabel = text(shopAsync.data?.ownerType) === "platform" ? "平台自营" : "渠道店铺";
  const member = isH5Member();
  const shopName = text(shopAsync.data?.name, "ToSell AI Store");
  const serviceWechat = text(shopAsync.data?.customerServiceWechat, "tosell_service");
  const accessibleShops = Array.isArray(accessAsync.data?.shops) ? accessAsync.data.shops as JsonRecord[] : [];
  const purchaseNoticeItems = useMemo(
    () => [
      {
        title: "请认真查看商品详情。",
        body: "下单前请确认商品名称、规格、使用说明、发货方式及注意事项，因未阅读商品详情导致的问题，请按页面说明处理。"
      },
      {
        title: "付款时请按页面金额足额支付。",
        body: "如支付渠道产生手续费，请一并补足；未足额到账可能导致系统无法自动识别订单或无法自动跳转发货。"
      },
      {
        title: "请保留订单信息并及时联系客服。",
        body: `购买、下载、售后问题请联系店铺客服：${serviceWechat}，以便核对订单并获得处理支持。`
      },
      {
        title: "渠道价格逐级隔离。",
        body: "二级渠道只查看一级给出的进货价格，三级渠道只查看二级给出的供货价格，消费者只看到当前店铺售价。"
      }
    ],
    [serviceWechat]
  );

  useEffect(() => {
    if (!shopAsync.data) return;
    try {
      setNoticeOpen(window.localStorage.getItem(noticeStorageKey) !== "ack");
    } catch {
      setNoticeOpen(true);
    }
  }, [noticeStorageKey, shopAsync.data]);

  const closePurchaseNotice = () => {
    try {
      window.localStorage.setItem(noticeStorageKey, "ack");
    } catch {
      // localStorage may be unavailable in restricted browser contexts.
    }
    setNoticeOpen(false);
  };

  return (
    <div className="page" style={{ ["--brand" as never]: themeColor }}>
      {noticeOpen ? (
        <div className="purchase-notice-mask" role="dialog" aria-modal="true" aria-labelledby="purchase-notice-title">
          <section className="purchase-notice-modal">
            <header className="purchase-notice-head">
              <span>购买须知</span>
              <h2 id="purchase-notice-title">重要提醒，请下单前仔细阅读</h2>
            </header>
            <div className="purchase-notice-body">
              <p>为保障交易顺利完成并减少售后争议，请您在购买前确认以下事项：</p>
              <ol className="purchase-notice-list">
                {purchaseNoticeItems.map((item, index) => (
                  <li key={item.title}>
                    <span className="purchase-notice-index">{index + 1}</span>
                    <div>
                      <strong>{item.title}</strong>
                      <p>{item.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <footer className="purchase-notice-footer">
              <button type="button" className="purchase-notice-confirm" onClick={closePurchaseNotice}>
                我已知晓并继续访问
              </button>
            </footer>
          </section>
        </div>
      ) : null}
      <header className="mall-topbar">
        <a className="mall-logo" href={`#${ROUTES.shopHome(shopId)}`}>T</a>
        <nav className="mall-nav" aria-label="商城导航">
          <a className="active" href={`#${ROUTES.shopHome(shopId)}`}>首页</a>
          <button type="button" onClick={() => document.getElementById("mall-products")?.scrollIntoView({ behavior: "smooth", block: "start" })}>商城</button>
          <a href={`#${ROUTES.orders()}`}>订单</a>
        </nav>
        <a className="mall-login" href={`#${ROUTES.me()}`}>{member ? "会员" : "登录"}</a>
      </header>
      <div className="page-scroll has-bottom-nav">
        <div className="mall-desktop-grid">
          <main className="mall-main">
            <section className="mall-notice">
              <div className="notice-title">
                <span className="notice-icon">!</span>
                <strong>店铺公告</strong>
              </div>
              <p>
                欢迎来到 <b>{shopName}</b>，专注稳定、可靠的 AI 会员服务。
                客服在线时间：<b>11:00 - 01:00</b>，购买、下载或使用问题请第一时间联系客服。
              </p>
              <p>客服微信：<b>{serviceWechat}</b>。代理合作请通过上级申请码加入，价格逐级隔离。</p>
            </section>

            <section className="hero compact-hero">
              {shopAsync.data?.bannerUrl ? (
                <img src={text(shopAsync.data.bannerUrl)} alt="店铺背景" className="hero-banner" />
              ) : (
                <div className="hero-banner hero-banner-placeholder" />
              )}
              <div className="hero-meta">
                <Badge tone={ownerLabel === "平台自营" ? "info" : "neutral"}>{ownerLabel}</Badge>
                <h2>{text(shopAsync.data?.name, "ToSell 店铺")}</h2>
                <p>{text(shopAsync.data?.shareTitle, text(shopAsync.data?.announcement, "精选虚拟权益"))}</p>
              </div>
            </section>

            <section className="products-card products-section" id="mall-products">
              <header className="card-head">
                <strong>推荐商品</strong>
                <button type="button" className="btn-link" onClick={() => productsAsync.reload()}>
                  刷新
                </button>
              </header>
              {productsAsync.loading ? (
                <Skeleton lines={4} height={64} />
              ) : productsAsync.error ? (
                <EmptyState
                  title="商品加载失败"
                  hint={productsAsync.error}
                  action={<button className="btn btn-primary" onClick={() => productsAsync.reload()}>重试</button>}
                />
              ) : productsAsync.data && productsAsync.data.length > 0 ? (
                <ul className="mall-product-grid">
                  {productsAsync.data.map((item) => {
                    const product = item.product as JsonRecord | undefined;
                    const fulfillment = product?.fulfillmentRule as JsonRecord | undefined;
                    return (
                      <li key={text(item.id)}>
                        <a className="mall-product-card" href={`#${ROUTES.productDetail(text(item.id), shopId)}`}>
                          <div className="mall-product-image" aria-hidden>
                            {(text(product?.name, "?")[0] ?? "?").toUpperCase()}
                            <span>{fulfillment?.mode === "code_pool" ? "自动发货" : "人工处理"}</span>
                          </div>
                          <div className="mall-product-body">
                            <strong>{text(product?.name, "虚拟权益")}</strong>
                            <div className="mall-product-meta">
                              <span>库存 充足</span>
                              <span>销量 94</span>
                            </div>
                            <div className="mall-price-row">
                              <strong>{cents(item.salePriceCents)}</strong>
                              {member ? <em>已享会员价</em> : <em>登录 {cents(item.memberPriceCents)}</em>}
                            </div>
                          </div>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState title="暂无在售商品" hint="渠道商或平台还没有上架商品" />
              )}
            </section>
          </main>

          <aside className="mall-sidebar">
            <section className="desktop-profile">
              <span className="card-label">个人信息</span>
              <div className="desktop-profile-row">
                <div className="desktop-avatar" aria-hidden>{member ? "会" : "客"}</div>
                <div>
                  <strong>{member ? "欢迎回来" : "欢迎光临"}</strong>
                  <p>{member ? "已享会员专属优惠" : "登录后享受更多服务"}</p>
                </div>
              </div>
              <div className="desktop-profile-actions">
                <a className="btn btn-primary" href={`#${ROUTES.me()}`}>{member ? "会员中心" : "登录"}</a>
                <a className="btn btn-secondary" href={`#${ROUTES.orders()}`}>查询订单</a>
              </div>
            </section>

            <section className="desktop-service">
              <span className="card-label">客服与合作</span>
              <strong>{text(shopAsync.data?.customerServiceWechat, "tosell_service")}</strong>
              <p>购买、下载、售后问题请联系店铺客服。渠道合作请使用上级申请码加入。</p>
            </section>

            <section className="shop-switch desktop-shop-switch">
              <span className="card-label">切换店铺</span>
              <div className="shop-switch-row">
                {accessibleShops.map((shop) => (
                  <a
                    key={text(shop.id)}
                    className={shopId === text(shop.id) ? "chip chip-active" : "chip"}
                    href={`#${ROUTES.shopHome(text(shop.id))}`}
                    title={text(shop.relation)}
                  >
                    {text(shop.name, "可访问店铺")}
                  </a>
                ))}
              </div>
              <p className="shop-access-note">
                {text(accessAsync.data?.role) === "third_tier"
                  ? "三级账号仅查看二级供货店"
                  : text(accessAsync.data?.role) === "second_tier"
                    ? "二级账号仅查看一级供货店"
                    : text(accessAsync.data?.role) === "first_tier"
                      ? "一级账号仅查看平台供货店"
                      : "游客仅进入三级销售店"}
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
