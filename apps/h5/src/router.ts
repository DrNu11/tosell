import { useEffect, useState } from "react";

export type RouteParams = Record<string, string>;

export type Route =
  | { name: "shop-home"; params: { shopId: string }; query: RouteParams }
  | { name: "product-detail"; params: { agentProductId: string }; query: RouteParams }
  | { name: "checkout"; params: { agentProductId: string }; query: RouteParams }
  | { name: "orders"; params: {}; query: RouteParams }
  | { name: "order-detail"; params: { orderNo: string }; query: RouteParams }
  | { name: "me"; params: {}; query: RouteParams }
  | { name: "not-found"; params: {}; query: RouteParams };

const DEFAULT_SHOP_ID = "shop-3";

function readHash(): string {
  const raw = window.location.hash.replace(/^#/, "");
  return raw.length > 0 ? raw : `/s/${DEFAULT_SHOP_ID}`;
}

function parseQuery(search: string): RouteParams {
  const params = new URLSearchParams(search);
  const out: RouteParams = {};
  params.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

export function parseRoute(hash: string): Route {
  const [pathPart, queryPart = ""] = hash.split("?");
  const query = parseQuery(queryPart);
  const segments = pathPart.split("/").filter(Boolean);

  if (segments.length === 0) return { name: "shop-home", params: { shopId: DEFAULT_SHOP_ID }, query };

  if (segments[0] === "s" && segments[1]) {
    return { name: "shop-home", params: { shopId: decodeURIComponent(segments[1]) }, query };
  }
  if (segments[0] === "p" && segments[1]) {
    return { name: "product-detail", params: { agentProductId: decodeURIComponent(segments[1]) }, query };
  }
  if (segments[0] === "checkout" && segments[1]) {
    return { name: "checkout", params: { agentProductId: decodeURIComponent(segments[1]) }, query };
  }
  if (segments[0] === "orders") {
    if (segments[1]) {
      return { name: "order-detail", params: { orderNo: decodeURIComponent(segments[1]) }, query };
    }
    return { name: "orders", params: {}, query };
  }
  if (segments[0] === "me") return { name: "me", params: {}, query };

  return { name: "not-found", params: {}, query };
}

export function navigate(path: string, replace = false) {
  const next = path.startsWith("/") ? `#${path}` : `#/${path}`;
  if (replace) {
    window.history.replaceState(null, "", next);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    window.location.hash = next.slice(1);
  }
}

export function buildPath(route: Route): string {
  switch (route.name) {
    case "shop-home":
      return `/s/${encodeURIComponent(route.params.shopId)}`;
    case "product-detail": {
      const qs = route.query.shop ? `?shop=${encodeURIComponent(route.query.shop)}` : "";
      return `/p/${encodeURIComponent(route.params.agentProductId)}${qs}`;
    }
    case "checkout": {
      const qs = new URLSearchParams();
      if (route.query.shop) qs.set("shop", route.query.shop);
      if (route.query.qty) qs.set("qty", route.query.qty);
      const tail = qs.toString();
      return `/checkout/${encodeURIComponent(route.params.agentProductId)}${tail ? `?${tail}` : ""}`;
    }
    case "orders":
      return route.query.tab ? `/orders?tab=${encodeURIComponent(route.query.tab)}` : "/orders";
    case "order-detail":
      return `/orders/${encodeURIComponent(route.params.orderNo)}`;
    case "me":
      return "/me";
    default:
      return `/s/${DEFAULT_SHOP_ID}`;
  }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(readHash()));
  useEffect(() => {
    const handler = () => setRoute(parseRoute(readHash()));
    window.addEventListener("hashchange", handler);
    if (!window.location.hash) {
      window.history.replaceState(null, "", `#/s/${DEFAULT_SHOP_ID}`);
      handler();
    }
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  return route;
}

export const ROUTES = {
  shopHome: (shopId: string) => `/s/${encodeURIComponent(shopId)}`,
  productDetail: (agentProductId: string, shopId?: string) =>
    `/p/${encodeURIComponent(agentProductId)}${shopId ? `?shop=${encodeURIComponent(shopId)}` : ""}`,
  checkout: (agentProductId: string, shopId: string, qty?: number) => {
    const qs = new URLSearchParams({ shop: shopId });
    if (qty && qty > 1) qs.set("qty", String(qty));
    return `/checkout/${encodeURIComponent(agentProductId)}?${qs.toString()}`;
  },
  orders: (tab?: string) => (tab ? `/orders?tab=${encodeURIComponent(tab)}` : "/orders"),
  orderDetail: (orderNo: string) => `/orders/${encodeURIComponent(orderNo)}`,
  me: (mode?: "login" | "register") => (mode ? `/me?mode=${encodeURIComponent(mode)}` : "/me")
};
