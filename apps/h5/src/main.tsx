import React from "react";
import { createRoot } from "react-dom/client";
import { useRoute, type Route } from "./router.js";
import { BottomNav, ToastProvider } from "./ui.js";
import { ShopHomePage } from "./pages/ShopHomePage.js";
import { ProductDetailPage } from "./pages/ProductDetailPage.js";
import { CheckoutPage } from "./pages/CheckoutPage.js";
import { OrdersPage } from "./pages/OrdersPage.js";
import { OrderDetailPage } from "./pages/OrderDetailPage.js";
import { MePage } from "./pages/MePage.js";
import "./styles.css";

const STORAGE_LAST_SHOP = "tosell_h5_last_shop";

function rememberShop(route: Route): string {
  if (route.name === "shop-home") {
    localStorage.setItem(STORAGE_LAST_SHOP, route.params.shopId);
    return route.params.shopId;
  }
  if ((route.name === "product-detail" || route.name === "checkout") && route.query.shop) {
    localStorage.setItem(STORAGE_LAST_SHOP, route.query.shop);
    return route.query.shop;
  }
  return localStorage.getItem(STORAGE_LAST_SHOP) ?? "shop-3";
}

function activeNav(route: Route): "shop" | "orders" | "me" | null {
  switch (route.name) {
    case "shop-home":
      return "shop";
    case "orders":
    case "order-detail":
      return "orders";
    case "me":
      return "me";
    default:
      return null;
  }
}

function showBottomNav(route: Route): boolean {
  return route.name === "shop-home" || route.name === "orders";
}

function App() {
  const route = useRoute();
  const lastShopId = rememberShop(route);
  const nav = activeNav(route);

  let body: React.ReactNode;
  switch (route.name) {
    case "shop-home":
      body = <ShopHomePage route={route} />;
      break;
    case "product-detail":
      body = <ProductDetailPage route={route} />;
      break;
    case "checkout":
      body = <CheckoutPage route={route} />;
      break;
    case "orders":
      body = <OrdersPage route={route} />;
      break;
    case "order-detail":
      body = <OrderDetailPage route={route} />;
      break;
    case "me":
      body = <MePage route={route} />;
      break;
    default:
      body = (
        <div className="page">
          <div className="page-scroll">
            <div className="empty">
              <strong>页面不存在</strong>
              <p>请从店铺入口重新打开</p>
              <a className="btn btn-primary" href={`#/s/${lastShopId}`}>回到店铺</a>
            </div>
          </div>
        </div>
      );
  }

  return (
    <ToastProvider>
      <div className="app-shell">
        {body}
        {showBottomNav(route) && nav ? <BottomNav active={nav} shopId={lastShopId} /> : null}
      </div>
    </ToastProvider>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
