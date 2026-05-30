# tosell 项目详细文档

> 本文是 `tosell/` 仓库的入口与汇总文档，覆盖产品定位、商业模式、仓库结构、技术栈、业务领域、数据模型、后端服务、API、前端应用、运行命令、测试与上线、禁止边界与未决参数。
>
> 详细分主题文档已分别拆在 `docs/01 ~ docs/12`。

---

## 1. 项目定位

`tosell` 是一个微信小程序 + H5 双前端虚拟商品销售与受控渠道供货平台，服务三类销售路径：

| 销售路径 (`sales_channel_type`) | 链路 | 收益模型 |
| --- | --- | --- |
| `platform_self_operated` | 平台自营店 → 消费者 | 平台自营毛收益 = 用户实付 − 履约成本 − 通道费 |
| `single_agent` | 平台供货 → 一级渠道商 → 消费者 | 渠道收益 = 用户实付 − 平台供货价 − 平台服务费 |
| `two_tier` | 平台供货 → 一级渠道商 → 二级渠道商 → 消费者 | 一级差价 = 一级转供价 − 平台供货价；二级差价 = 用户实付 − 一级转供价 − 服务费承担 |

**强约束（不可破坏）：**

- 不做多级分销、下级返佣、团队业绩奖、邀请奖励、代理等级。
- 不允许三级渠道；二级不得创建三级。
- 收益只来自供货价差，不按招募人数/团队订单/返佣比例计算。
- 数据库、API、页面、导出不得出现 `inviter_agent_id`、`agent_level`、`team_id`、`commission_rate`、`downline_commission`、`team_performance` 等字段。

完整禁止边界见 `docs/06-system-architecture.md` 第 2 节。

---

## 2. 仓库结构

```
tosell/
├── README.md
├── package.json              # workspace 根 + 脚本
├── tsconfig.json
├── vitest.config.ts
├── vercel.json
├── .env.example
├── .ccb/agents/              # CCB 多 Agent 协作配置
├── docs/                     # 业务/技术文档 01~12
├── scripts/build-vercel.mjs
├── api/
├── packages/
│   ├── core/                 # 业务核心：金额、订单、退款、结算、保证金、追扣、风险、权限、幂等
│   └── database/             # Prisma schema + seed
└── apps/
    ├── api/                  # Fastify 后端 API（小程序 + H5 + 后台共用）
    ├── admin/                # Vite + React 后台/代理中心
    ├── h5/                   # Vite + React H5 店铺前端
    └── miniprogram/          # 原生微信小程序（TS）
```

**关键事实：**

- 业务核心抽到 `packages/core`，不依赖 Web 框架。
- `apps/api/src/services.ts` 是 `BackendServices` 类，承载几乎全部业务方法；`app.ts` 只做路由 + Zod 校验。
- 当前 V1/V2 阶段 API 使用内存 demo store（`createMemoryStore()`），可以在没有 PostgreSQL 的情况下跑通完整状态机。生产必须替换为 Prisma + Postgres 事务实现。

---

## 3. 技术栈

| 层 | 技术 |
| --- | --- |
| 后端 | Fastify 5、Zod 4、TypeScript 5.9、tsx 运行时 |
| 数据库 | PostgreSQL（生产）+ Prisma 6.19（schema + 类型）；本地 Vitest 走静态契约 |
| 前端 admin / h5 | Vite 7 + React 19 |
| 前端小程序 | 原生微信小程序（WXML/WXSS/TS） |
| 测试 | Vitest 4 |
| 部署 | Vercel（admin/h5 静态前端 + serverless API 占位） |
| 模块系统 | ESM (`"type": "module"`)，TS 直接通过 `tsx` 跑（无构建） |

包管理：npm workspaces，根 `package.json` 的 `workspaces: ["packages/*", "apps/*"]`。

---

## 4. 用户角色与端划分

| 角色 | 端 | 数据可见范围 | 关键操作 |
| --- | --- | --- | --- |
| 普通用户 | 小程序 / H5 | 自己的订单、权益、售后 | 浏览店铺、下单、支付、查看权益、提交售后 |
| 渠道商（单层 / 一级 / 二级） | 代理中心（admin Web 或小程序） | 自己的店铺、商品、订单、收益、结算、保证金 | 入驻、配置店铺、选品、定价、提交自有商品、查看结算 |
| 平台运营 | 后台 admin | 代理 / 商品 / 订单 / 履约 / 售后 / 风控 / 自营 | 审核、上下架、平台自营配置、订单备注、履约处理、售后处理、风控冻结 |
| 平台财务 | 后台 admin | 保证金 / 结算 / 打款 / 对账 / 追扣 | 保证金确认、结算确认、人工打款回填、对账导出 |
| 平台管理员 | 后台 admin | 全局 | RBAC、系统配置、高风险审批、审计追踪 |

权限矩阵详见 `docs/08-state-machines-and-permissions.md` 第 12 节。

---

## 5. 核心业务领域

后端按 17 个领域模块划分（详见 `docs/06-system-architecture.md` §4 / `docs/07-admin-backend-database-plan.md` §3）：

1. **Auth/RBAC** — 微信登录、后台账号、角色权限、菜单权限、数据权限。
2. **Agent/Shop** — 代理入驻、审核、保证金联动、店铺资料、客服微信、冻结、禁用。
3. **Product/AgentProduct** — 平台商品库、代理选品、自有商品提交审核、上下架、风险下架。
4. **Pricing** — 后端价格校验、最低限价校验、服务费计算、收益预估、订单金额快照。
5. **Order** — 订单创建、归属固化、订单状态机、超时关闭、代理隔离查询。
6. **PaymentCallback** — 验签、金额校验、幂等入账、支付成功触发履约。
7. **Fulfillment** — 自动 / 人工履约、履约尝试、权益发放、补发、撤销、防重发。
8. **AfterSale/Refund** — 售后申请、冻结结算、责任归属、退款审批、退款回调、退款拆账。
9. **Settlement** — T+1 可结算筛选、结算单生成、结算明细唯一约束、人工打款。
10. **Deposit** — 保证金账户、缴纳确认、扣减、冻结、退还、不足限制。
11. **RiskFreeze** — 订单 / 店铺 / 商品冻结、限制结算、解冻后重判。
12. **Ledger/Audit** — 不可变账务流水、操作审计、冲正流水。
13. **Reconciliation/Export** — 订单 / 支付 / 退款 / 结算 / 打款 / 保证金 / ledger 对账导出。
14. **ChannelSupply** — 一级授权、二级入驻、渠道关系、转供价、供货链快照、一级 / 二级结算。
15. **H5Frontend** — H5 店铺、H5 用户身份、H5 订单 / 售后入口。
16. **PaymentChannel** — 微信小程序、微信内 H5 JSAPI、微信外 H5、支付宝 WAP、mock 五种统一抽象。
17. **PlatformSelfOperated** — 平台自营店、自营商品、自营订单、自营履约 / 售后 / 对账。

---

## 6. 数据模型概览（Prisma `schema.prisma`）

完整 schema 见 `packages/database/prisma/schema.prisma`（≈45 KB，约 1288 行）。共 33 个枚举 + 33 个表。

### 6.1 表分组

| 分组 | 主要表 |
| --- | --- |
| 用户 / 身份 | `users`, `user_identities` |
| 代理 / 店铺 | `agents`, `agent_applications`, `shops`, `shop_customer_service_bindings`, `shop_product_groups` |
| 商品 | `platform_products`, `platform_shop_products`, `agent_products`, `agent_product_reviews`, `rights_codes` |
| 订单 / 支付 | `orders`, `order_items`, `order_amount_snapshots`, `payments`, `payment_callbacks` |
| 履约 / 权益 | `fulfillment_records`, `fulfillment_attempts`, `entitlements` |
| 售后 / 退款 | `after_sales`, `refunds`, `refund_callbacks` |
| 结算 / 打款 / 追扣 | `settlement_sheets`, `settlement_items`, `manual_payouts`, `clawbacks` |
| 保证金 | `deposit_accounts`, `deposit_transactions` |
| 渠道供货 | `channel_authorizations`, `channel_relations`, `channel_product_offers` |
| 账务 / 风控 / 投诉 / 审计 | `ledger_entries`, `risk_freezes`, `complaints`, `audit_logs` |
| 支付通道 | `payment_channel_configs` |
| 通知 | `agent_notifications` |
| RBAC | `admin_users`, `roles`, `permissions`, `admin_user_roles`, `role_permissions` |

### 6.2 关键枚举

- `SalesChannelType`: `platform_self_operated` / `single_agent` / `two_tier`
- `ShopOwnerType`: `platform` / `agent`
- `OrderStatus`: `pending_payment` → `paid` → `fulfilling` → `fulfilled` /`fulfillment_failed` / `after_sale_pending` / `refunding` / `refunded` / `closed`
- `PaymentStatus`: `unpaid` / `paying` / `paid` / `failed` / `cancelled` / `expired`
- `FulfillmentStatus`: `not_started` / `processing` / `success` / `failed` / `resent` / `revoked`
- `RefundStatus`: `none` / `pending` / `refunding` / `refunded` / `rejected` / `cancelled`
- `SettlementStatus`: `pending` / `frozen` / `settleable` / `settling` / `settled` / `clawback_pending` / `clawed_back`
- `DepositStatus`: `pending_payment` / `paid` / `partially_deducted` / `frozen` / `refund_reviewing` / `refunded` / `insufficient`
- `Responsibility`: `platform` / `agent` / `first_tier` / `second_tier` / `user` / `mixed` / `undecided`
- `PaymentChannel`: `wechat_miniprogram` / `wechat_h5_jsapi` / `wechat_h5` / `alipay_wap` / `mock`
- `LedgerEntryType`: `ORDER_AGENT_INCOME_PENDING` / `ORDER_SERVICE_FEE_ACCRUAL` / `ORDER_PLATFORM_SELF_REVENUE` / `ORDER_PLATFORM_SELF_COST` / `ORDER_PAYMENT_CHANNEL_FEE` / `ORDER_FIRST_TIER_INCOME_PENDING` / `ORDER_SECOND_TIER_INCOME_PENDING` / `REFUND_*` / `SETTLEMENT_*` / `CLAWBACK_*` / `DEPOSIT_*` / `RISK_*` / `MANUAL_ADJUST`

### 6.3 关键约束

| 约束 | 含义 |
| --- | --- |
| `agents.user_id`、`agents.agent_no` 唯一 | 一个用户仅一个代理身份 |
| `shops.agent_id`、`shops.shop_no` 唯一 | 一个代理仅一个店铺 |
| `agent_products(shop_id, product_type, platform_product_id)` 唯一 | 同店铺同平台商品不重复上架 |
| `orders.order_no` 唯一 | 订单号全局唯一 |
| `payments.channel_trade_no` 唯一 + `payment_callbacks.idempotency_key` 唯一 | 防重复入账 |
| `refunds.idempotency_key`、`refund_callbacks.channel_event_id` 唯一 | 防重复退款 |
| `fulfillment_attempts(fulfillment_id, attempt_no)` 唯一 + `entitlements(order_item_id, rights_code)` 唯一 | 防重发权益 |
| `settlement_items(order_id, settlement_role)` 唯一 | 单层 / 一级 / 二级分别结算且不重复 |
| `clawbacks.idempotency_key`、`deposit_transactions.idempotency_key`、`ledger_entries.idempotency_key` 唯一 | 财务幂等 |
| `risk_freezes.active_unique_key` 唯一 | 同目标同类 active 冻结只能一份 |

### 6.4 金额规范

- 全部金额字段统一 `BigInt` + `_cents` 后缀，单位「分」，**禁止浮点**。
- 服务费率 V1 固化为 `service_fee_bps = 50`（0.5%），按分四舍五入后写入快照。
- `ledger_entries` 不可变，删改禁用；冲正只能新增反向流水。

详见 `docs/07-admin-backend-database-plan.md`。

---

## 7. 后端服务（`apps/api/src/services.ts`）

`BackendServices` 类是 V1 后端的"业务总线"，所有 API 路由都委派到它。下面是它对外暴露的方法分组（节选）：

### 7.1 用户端

- `health()`, `getShop()`, `getPublicShop()`, `listShopProducts()`, `getAgentProduct()`
- `quoteOrder(actor, { shopId, agentProductId, quantity? })`
- `createOrder(actor, body)` / `getUserOrder()` / `listUserOrders()`
- `createAfterSale(actor, body)`

### 7.2 代理端

- `submitAgentApplication()`, `getAgentShop()`, `updateAgentShop()`, `updateShopDecor()`, `agentDashboard()`
- `listPlatformProducts()`, `listAgentProducts()`, `listOwnProductReviews()`
- `submitOwnProduct()`, `selectPlatformProduct()`, `batchSelectPlatformProducts()`, `setAgentProductPrice()`
- `listAgentOrders()`, `listAgentSettlements()`, `listAgentClawbacks()`, `listAgentDepositTransactions()`
- `listNotifications()`, `markNotificationRead()`

### 7.3 后台 admin（带 `assertAdminPermission` 校验）

- 代理 / 渠道：`reviewAgent()`, `listAgentApplications()`, `listAdminChannels()`, `reviewChannelAuthorization()`, `createChannelRelation()`, `createChannelOffer()`
- 保证金：`confirmDeposit()`, `deductDeposit()`, `listAdminDeposits()`
- 商品：`createPlatformProduct()`, `updatePlatformProduct()`, `listAdminPlatformProducts()`, `listAdminPlatformShopProducts()`, `selectPlatformShopProduct()`, `listRightsCodes()`, `addRightsCodes()`, `reviewOwnProduct()`
- 订单 / 履约 / 售后：`listAdminOrders()`, `fulfillOrder()`, `listAdminAfterSales()`, `listAdminRefunds()`, `allocateRefundForAdmin()`, `approveRefund()`
- 支付 / 退款回调：`paymentCallback()`, `refundCallback()`
- 结算：`generateSettlement()`, `confirmManualPayout()`, `listAdminSettlements()`
- 风控 / 审计：`createRiskFreeze()`, `releaseRiskFreeze()`, `listRiskFreezes()`, `listAuditLogs()`, `listLedgerEntries()`
- 看板 / 对账：`reconciliationSummary()`, `adminRiskDashboard()`
- 支付配置：`paymentOnboardingGuide()`, `paymentConfigStatus()`, `updatePaymentConfigMetadata()`, `checkPaymentConfig()`
- 杂项：`listServiceQrCodes()`, `updateShopServiceQrCode()`

### 7.4 权限检查代码点

`assertAdminPermission(actor, code)` 校验后台动作。常见 code：

| 权限 code | 角色 |
| --- | --- |
| `agent.review` | 运营 |
| `product.manage` | 运营 |
| `after_sale.arbitrate` | 运营 |
| `settlement.generate` | 财务 |
| `payout.confirm` | 财务 |
| `deposit.manage` | 财务 |
| `risk.freeze` | 运营 / 管理员 |
| `audit.read` | 全部后台角色 |
| `payment_config.manage` | 管理员 |

### 7.5 业务核心库 `packages/core`

无任何 web 框架依赖，纯函数式：

| 文件 | 职责 |
| --- | --- |
| `money.ts` | 金额计算、服务费、报价、价格校验 |
| `orders.ts` | 订单快照构建、订单创建校验、风险阻断 |
| `payments.ts` | 支付回调验证、幂等处理、状态管理 |
| `fulfillment.ts` | 履约状态管理、幂等尝试 |
| `refunds.ts` | 退款拆账、服务费承担、累计上限 |
| `settlements.ts` | 结算候选筛选、明细构建、防重 |
| `deposits.ts` | 保证金账户管理、扣减 |
| `clawbacks.ts` | 追扣顺序：未结算 → 待打款 → 保证金 |
| `risk.ts` | 风险状态判断 |
| `permissions.ts` | 角色权限模型、断言 |
| `idempotency.ts` | 幂等键生成、幂等执行 |

---

## 8. HTTP API 路由（`apps/api/src/app.ts`）

Fastify 5 + Zod 4 校验，统一通过 `serializeBigInt` 把 BigInt 转字符串返回。Mock 认证头：

| 角色 | Header |
| --- | --- |
| 用户 | `x-user-id` |
| 代理 | `x-agent-id`, `x-shop-id` |
| 后台 | `x-admin-id`, `x-admin-role: operator | finance | admin` |

### 8.1 用户端 `/api/user/*`

- `GET  /shops/:shopId`、`GET /shops/:shopId/products`、`GET /products/:agentProductId`
- `POST /orders/quote` — 后端报价
- `POST /orders` — 创建订单（金额由后端最终决定）
- `GET  /orders`、`GET /orders/:orderNo`
- `POST /after-sales` — 提交售后

### 8.2 代理端 `/api/agent/*`

- `POST  /applications`
- `GET   /shop`、`PATCH /shop`、`PATCH /shop/decor`
- `GET   /dashboard`
- `GET   /products/platform`、`GET /products`、`GET /products/own`
- `POST  /products/own`、`POST /products/platform`、`POST /products/platform/batch`
- `PATCH /products/:agentProductId/price`（带最低限价校验）
- `GET   /orders`、`GET /settlements`、`GET /clawbacks`、`GET /deposit-transactions`
- `GET   /notifications`、`POST /notifications/:id/read`
- `POST  /scope-check`

### 8.3 后台 `/api/admin/*`

- 代理/渠道：`GET /agent-applications`、`POST /agents/:agentId/review`、`GET /channels`、`POST /channels/:agentId/review`、`POST /channels/relations`、`POST /channels/offers`
- 保证金：`GET /deposits`、`POST /deposits/:agentId/confirm`、`POST /deposits/:agentId/deduct`
- 商品/权益码：`GET|POST /products`、`PATCH /products/:productId`、`GET|POST /platform-shop-products`、`GET /rights-codes`、`POST /rights-codes/import`、`POST /agent-products/reviews/:ownProductId/review`
- 订单/履约/售后/退款：`GET /orders`、`POST /fulfillment/:orderNo`、`GET /after-sales`、`GET /refunds`、`POST /refunds/allocate`、`POST /after-sales/:afterSaleNo/refunds`
- 结算/打款：`GET /settlements`、`POST /settlements/candidate`、`POST /settlements/generate`、`POST /settlements/:settlementNo/payouts`
- 风控/审计/看板：`GET|POST /risk-freezes`、`POST /risk-freezes/:freezeId/release`、`GET /audit-logs`、`GET /ledger-entries`、`GET /risk-dashboard`
- 客服/支付配置：`GET /service-qrcodes`、`PATCH /shops/:shopId/service-qrcode`、`GET /payment-config/status`、`PATCH /payment-config/metadata`、`POST /payment-config/check`、`GET /payment-onboarding-guide`

### 8.4 回调 / 导出

- `POST /api/callbacks/payments/mock`、`POST /api/callbacks/refunds/mock`
- `GET  /api/exports/reconciliation-summary`

> 全部回调动作必须验签 → 落原文 → 按幂等键处理。详见 `docs/09-api-testing-release-plan.md` §2.4。

---

## 9. 前端应用

### 9.1 admin（`apps/admin`）

- Vite 7 + React 19 + 原生 fetch（无路由库）。
- 入口 `apps/admin/src/main.tsx`，单一 `App()` 组件 + 复用 `Panel/KeyValue/Table` 三个展示组件。
- 双栏导航：
  - **平台后台**：基础看板 / 代理审核 / 保证金 / 店铺 / 商品库 / 自有商品审核 / 订单 / 履约 / 售后退款 / 结算 / 人工打款 / 风控 / 审计 / 平台自营 / 渠道关系 / 自营对账 / 消息 / 支付开通。
  - **代理中心**：入驻与店铺 / 选品与定价 / 订单收益 / 结算记录 / 追扣记录 / 消息通知。
- 通过 `VITE_API_BASE_URL` 指向 API（默认 `http://localhost:3000`）。
- 使用 mock header (`x-user-id` / `x-agent-id` / `x-admin-id`)，不含真实密钥。

### 9.2 H5 用户端（`apps/h5`）

- Vite + React 19 单页（`apps/h5/src/main.tsx`），约 150 行。
- URL `/s/:shopId` 决定店铺；也支持 `?shopId=xxx`。
- 演示能力：店铺切换 / 商品列表 / mock 下单 / mock 支付 / 售后申请 / 订单列表。
- 与小程序共享同一后端、订单、商品、履约。
- 不展示供货价、转供价、服务费、渠道差价、结算金额。

### 9.3 微信小程序（`apps/miniprogram`）

原生 TS 小程序，5 个核心页面：

| 页面 | 用途 |
| --- | --- |
| `pages/shop/index` | 代理店铺首页、商品列表、客服微信复制 |
| `pages/product/detail` | 商品详情、后端报价、创建订单 |
| `pages/payment/result` | 支付结果（mock 回调） |
| `pages/order/{index,detail}` | 订单列表 / 详情 / 履约 / 售后 |
| `pages/agent/index` | 代理中心：入驻、店铺、选品、订单、结算、追扣 |

API 地址在 `app.ts` 的 `globalData.apiBaseUrl`，默认 `http://localhost:3000`。

---

## 10. 业务规则要点（速查）

完整规则见 `docs/02-business-rules.md`。

### 10.1 服务费

- 公式：`服务费 = 用户实付 × 0.5%`，按分四舍五入入快照。
- 退款：未履约全额退 → 退服务费；平台责任退 → 服务费退回，平台承担；代理 / 用户责任 → 默认不退；部分退款按金额比例退，责任决定承担方。

### 10.2 收益

- 单层：`代理收益 = 用户实付 − 平台供货价 − 平台服务费`
- 两级：
  - `一级渠道差价 = 一级转供价 − 平台供货价`
  - `二级销售差价 = 用户实付 − 一级转供价 − 服务费承担项`
- 平台自营：`毛收益 = 用户实付 − 履约成本 − 通道费`

所有金额都在订单创建 / 支付成功时写快照（`order_amount_snapshots`），后续调价不影响历史订单。

### 10.3 退款拆账（单层）

| 场景 | 用户退款 | 平台承担 | 代理承担 | 服务费 |
| --- | --- | --- | --- | --- |
| 未履约全退 | 实付 | 供货价 | 差价 | 退回 |
| 平台责任 | 仲裁金额 | 供货价 + 平台赔付 | 一般不承担 | 退回，平台承担 |
| 代理责任 | 仲裁金额 | 仅供货价 | 差价 + 代理赔付 | 默认不退；若退由代理承担 |
| 用户原因 | 审核金额 | 按权益情况 | 按差价 | 默认不退 |
| 混合责任 | 仲裁金额 | 录入 | 录入 | 平台指定承担方 |

两级订单额外拆 `first_tier` / `second_tier`，详见 `docs/02-business-rules.md` §9.5。

### 10.4 结算口径

- 周期 T+1，按**履约成功时间**起算（不是支付成功时间）。
- 进入可结算条件：支付成功 + 履约成功 + 未退款 + 不在退款 / 投诉 / 风控冻结。
- 单层：`settlement_items.order_id` 唯一。
- 两级：`settlement_items(order_id, settlement_role)` 唯一。
- 平台自营订单**不进入**渠道结算，但进入平台收入 / 成本 / 通道费 / ledger 对账。

### 10.5 追扣顺序

`未结算收益 → 待打款收益 → 保证金`，仍不足时限制结算 / 上架 / 销售。

### 10.6 保证金

- 必须缴纳后才能正式销售。
- 任何变化必须写 `deposit_transactions` + `ledger_entries`，不允许只更新余额。
- 退还需观察期。

---

## 11. 状态机汇总

| 状态机 | 文档 | 关键状态 |
| --- | --- | --- |
| 代理 | `docs/08` §2 | `draft → pending_review → pending_deposit → active → frozen / disabled / exit_observation → exited` |
| 店铺 | `docs/08` §3 | `not_opened → configuring → open → frozen / disabled` |
| 一级渠道授权 | `docs/08` §3.1 | `not_requested → pending_review → authorized / rejected → suspended → closed` |
| 二级渠道关系 | `docs/08` §3.1 | `pending_review → pending_deposit → active → frozen → closed` |
| 平台商品 | `docs/08` §4.1 | `draft / active / inactive / risk_removed` |
| 代理商品 | `docs/08` §4.2 | `draft → pending_review → approved → listed / delisted / risk_removed / rejected` |
| 订单 | `docs/08` §5 | `pending_payment → paid → fulfilling → fulfilled / fulfillment_failed / after_sale_pending / refunding → refunded / closed` |
| 支付 | `docs/08` §6 | `unpaid / paying / paid / failed / cancelled / expired` |
| 履约 | `docs/08` §7 | `not_started / processing / success / failed / resent / revoked` |
| 售后 | `docs/08` §8 | `pending → agent_processing / platform_intervening → refund_approved → refunding → refunded / rejected / cancelled` |
| 结算 | `docs/08` §9 | `pending → frozen / settleable → settling → settled / clawback_pending → clawed_back` |
| 保证金 | `docs/08` §10 | `pending_payment → paid / partially_deducted / frozen / refund_reviewing / refunded / insufficient` |
| 风控 | `docs/08` §11 | `normal / order_frozen / shop_frozen / settlement_restricted / product_removed / disabled` |

---

## 12. 关键事务边界（`docs/07` §7）

| 事务 | 必须落库 |
| --- | --- |
| 创建订单 | 订单 + 订单项 + 金额快照 + 商品 / 店铺 / 规则快照 |
| 支付成功回调 | 验签 → 锁单 → callback → 已支付 → 写代理待结算 + 服务费 ledger → 触发履约 |
| 履约成功 / 失败 | `fulfillment_attempts`（幂等）→ 成功生成 `entitlements`，失败保持不可结算 |
| 退款回调 | 锁定 refund / order → 状态更新 → 按责任写退款 ledger → 未结算扣待结算，已结算生成 clawback |
| 结算单生成 | 选可结算订单（排除退款 / 投诉 / 风控）→ 加锁插入 items（依赖唯一约束） |
| 人工打款确认 | 锁定结算单 → 写 `manual_payouts` + payout ledger → 状态变为已结算 |
| 已结算后追扣 | 创建 `clawbacks` → 按"未结算 → 待打款 → 保证金"扣减，每步写 ledger |
| 保证金扣减 / 退还 | 锁定 deposit_account → 写 deposit_transactions + ledger → 余额不足触发限制 |
| 风控冻结 / 解冻 | 写 `risk_freezes` + 同步订单 / 店铺限制 + 审计 |

---

## 13. 幂等键约定（`docs/07` §8 / `docs/09` §4）

| 业务 | 幂等键格式 |
| --- | --- |
| 支付回调 | `pay:{channel}:{channel_trade_no}` |
| 退款回调 | `refund:{channel}:{channel_refund_no}` |
| 履约尝试 | `fulfill:{order_item_id}:{attempt_no}` 或外部请求号 |
| 权益发放 | `entitlement:{order_item_id}:{rights_code}` |
| 结算生成 | `settlement:{agent_id}:{period_start}:{period_end}:{batch_no}` |
| 追扣 | `clawback:{source_type}:{source_id}:{agent_id}` |
| 保证金交易 | `deposit:{type}:{source_type}:{source_id}:{agent_id}` |
| 审计事件 | `audit:{request_id}` 或 `audit:{actor}:{action}:{target}:{request_id}` |

---

## 14. 运行与命令

```bash
# 安装依赖（root 一次安装所有 workspace）
npm install

# 静态校验
npm run typecheck
npm run db:validate

# 测试
npm test

# Prisma（生产数据库才需要）
npm run db:generate
npm run db:seed

# 启动 API（默认 http://localhost:3000）
npm run api:dev

# 启动后台 admin（默认 http://localhost:5173）
npm run admin:dev

# Vercel 构建
npm run vercel:build
```

环境变量样例（`.env.example`）：

```bash
DATABASE_URL="postgresql://tosell:tosell@localhost:5432/tosell"
WECHAT_APP_ID=""
WECHAT_MCH_ID=""
WECHAT_PAY_API_KEY=""
WECHAT_PAY_CERT_SERIAL_NO=""
WECHAT_PAY_PRIVATE_KEY_PATH=""
WECHAT_PAY_PLATFORM_CERT_PATH=""
WECHAT_PAY_NOTIFY_URL=""
WECHAT_REFUND_NOTIFY_URL=""
MOCK_PAYMENT_ENABLED="true"
```

H5 / admin 通过 `VITE_API_BASE_URL` 覆盖 API 地址。

---

## 15. 测试与上线（`docs/04` / `docs/09`）

### 15.1 P0 验收范围（已覆盖）

- 平台自营店：商品展示 → 下单 → mock 支付 → 履约 → 收入 / 成本对账（不生成渠道结算）。
- 单层渠道店：独立店铺 → 客服二维码 → 选品定价 → 最低限价 → 订单 → 售后 → 退款 → T+1 结算。
- 受控两级渠道：一级授权 → 二级关系 → 转供价 → 二级下单 → 供货链快照 → 一级 / 二级分别结算。
- H5 店铺：浏览器访问 → mock 支付 → 订单列表 → 售后 → 客服二维码。
- 后台管理：代理 / 商品 / 自营 / 渠道 / 订单 / 履约 / 售后 / 结算 / 风控 / 审计 / 账务流水 / 支付配置。

### 15.2 安全 / 越权 P0 必测

1. 篡改 `shop_id/agent_id` 创建订单 → 拒绝或忽略。
2. 篡改 `sale_price_cents/paid_amount_cents/service_fee_cents` → 后端重算并拒绝非法值。
3. 跨代理访问其他代理订单 / 客户 / 商品 / 结算 / 售后 → 403 / 404。
4. 用户跨账户查询订单 / 权益 → 403 / 404。
5. 重复支付 / 退款 / 履约回调 → 不重发权益、不重写 ledger。
6. 绕过最低限价 API 直调 → 拒绝并记录安全事件。
7. 禁用 / 冻结店铺继续下单 → 失败。
8. 代理执行后台财务操作（结算、打款、扣保证金）→ 拒绝。
9. 二级尝试创建三级 → 拒绝并审计。
10. H5 篡改用户 / 店铺 / 渠道 ID → 后端以登录态为准。

### 15.3 上线前清单

1. mock 支付在生产环境强制关闭，由部署检查拦截。
2. 真实账号 / 证书 / 域名 / 备案就绪。
3. PostgreSQL、Redis、对象存储、日志、备份、监控就位。
4. API、H5、后台域名 HTTPS + ICP 备案完成。
5. 小程序合法服务器域名配置完成、提审资料齐全。
6. 灰度阶段：3-5 个测试代理、5-10 个商品、每代理至少 1 单 mock 支付 + 1 单退款 + 1 张结算单 + 1 次人工打款 + 1 次追扣 + 1 次保证金扣减 + 1 次风控冻结，日报平账差异 = 0。

### 15.4 回滚 / 暂停标准

- 出现金额计算错误、重复入账、重复履约、结算重复或退款超额。
- 出现用户 / 渠道商 / 平台自营数据越权。
- 二级渠道能继续创建三级渠道。
- 平台自营订单错误生成渠道结算。
- mock 支付在生产环境可用。
- 支付或退款渠道流水无法对账。

---

## 16. V1 / V2 边界

### 16.1 V1 必做（`docs/03-development-cards.md`）

- 三类销售路径全部跑通 + 订单快照 / 金额快照。
- 支付 / 退款幂等回调（mock + 真实双轨）。
- 履约尝试 + 权益记录 + 防重发。
- 售后责任拆账 + 退款拆账。
- 结算单 / 结算明细唯一约束 + 人工打款 + 已结算追扣。
- 保证金账户 + 交易流水 + ledger。
- `risk_freezes` / `complaints` / `audit_logs` + RBAC + 代理隔离索引。

### 16.2 V2 已增能力（`docs/11-v2-non-payment-release.md`，不依赖真实支付）

- 渠道店铺装修：主题色、头图、分享标题、商品分组。
- 渠道经营看板。
- 批量选品。
- 权益码池 + 模拟自动履约。
- 消息通知（装修、批量选品、自动履约、库存不足、低保证金）。
- 风险看板：退款率、风控冻结、低保证金、低库存、待处理售后。
- 支付开通指引。

### 16.3 V2 仍不包含（必须外部账号 / 证书 / 域名后再做）

- 真实微信小程序支付 / 微信 JSAPI / H5 / 支付宝 WAP。
- 真实退款。
- 生产级微信登录、H5 登录。
- 生产级后台 RBAC。
- 真实文件存储。

### 16.4 V2 真实支付接入计划

详见 `docs/10-v2-payment-onboarding.md`：账号 → 证书 → 配置 → 灰度 → 全量。

### 16.5 后置（V1 不做、V2 不强求）

- 自动提现。
- 自动风控评分。
- 完整复式总账。
- 多供应商结算。
- 复杂营销优惠 / 销售额度动态模型。
- 高级 BI / 开放平台 API。

---

## 17. 数据隔离与"红线"清单

数据库 / API / 页面 / 导出**绝对不能出现**：

- `inviter_agent_id` / 邀请人字段。
- `agent_level` / 代理等级。
- `team_id` / 团队 ID / 团队业绩。
- `commission_rate` / 返佣比例。
- `downline_commission` / 下级佣金。
- `team_performance` / 团队订单奖励。
- 任何超过两级的渠道结构。
- 任何按招募人数 / 团队订单数计算的收益逻辑。
- 任何"代理 A 看到代理 B 数据"的查询路径。
- 任何"前端传 `agent_id` / `shop_id` / `user_id` 即可访问"的接口。
- 任何"前端传金额即采用"的支付 / 退款 / 结算路径。

---

## 18. 未决业务参数（`docs/05-open-questions.md`）

部分参数仍待业务方最终确认，影响 V1 默认值与测试断言：

| 主题 | 待确认 | V1 临时默认 |
| --- | --- | --- |
| 保证金 | 金额、统一 / 分级、缴纳方式、退还观察期、不足处置 | 配置项可改 |
| 服务费退款 | 平台 / 代理 / 用户 / 部分退款时是否退、由谁承担 | 未履约全退、平台责任退、代理 / 用户默认不退、部分按比例 |
| T+1 起算点 | 支付成功 vs 履约成功 | 履约成功 |
| 店铺归属绑定 | 是否 30 天绑定、平台首页归属规则 | 下单时固化 |
| 自有商品 | 是否所有代理可提交、是否设额度、是否需平台最低价 | 全部审核通过的代理可提交 |
| 履约 | 自动 / 人工、第三方接口、是否可撤销、有效期、重试次数 | 平台 / 代理人工，rights_code 池可选 |
| 客服 | 默认入口、自动升级时限、扣保证金条件 | 默认代理客服，超时升级 |
| 价格风控 | 最高价、异常提醒、活动价 | 仅最低限价 |
| H5 | 域名、登录方式、与小程序合并身份策略 | 临时手机号 / unionid |
| 两级渠道 | 一级授权条件、二级保证金、商品授权粒度、转供价底线、服务费承担分摊 | 个案配置 |
| 支付接入顺序 | 微信小程序 / 微信外 H5 / 支付宝 WAP 优先级 | 全部预留 |
| 平台自营 | 履约成本 / 通道费录入、退款时如何归集 | 录入字段已留 |
| 合规 | 主体、类目、虚拟商品支付能力 | 等待提审 |

---

## 19. 文档索引

| 文档 | 主题 |
| --- | --- |
| `docs/00-project-overview.md` | **本文档**（项目总览 / 入口 / 速查） |
| `docs/01-product-requirements.md` | 产品需求 |
| `docs/02-business-rules.md` | 业务规则（金额 / 服务费 / 收益 / 退款 / 结算 / 追扣） |
| `docs/03-development-cards.md` | V1 开发卡片清单 |
| `docs/04-testing-and-release.md` | 测试验收与上线清单 |
| `docs/05-open-questions.md` | 待确认业务参数 |
| `docs/06-system-architecture.md` | 系统架构 / 技术栈 / 模块划分 |
| `docs/07-admin-backend-database-plan.md` | 后台 / 后端 / 数据库 / 账务 / 事务 / 索引 |
| `docs/08-state-machines-and-permissions.md` | 状态机 / 权限矩阵 / 隔离要求 |
| `docs/09-api-testing-release-plan.md` | API 契约 / 测试矩阵 / 灰度 / 上线阶段 |
| `docs/10-v2-payment-onboarding.md` | V2 真实支付接入 |
| `docs/11-v2-non-payment-release.md` | V2 非支付经营增强 |
| `docs/12-h5-and-two-tier-channel-plan.md` | H5 + 两级渠道详细规划 |
