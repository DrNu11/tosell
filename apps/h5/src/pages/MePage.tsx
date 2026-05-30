import React, { useState } from "react";
import { api, clearH5UserId, getH5Email, getH5UserId, isH5Member, setH5AuthenticatedUser } from "../api.js";
import { ROUTES, type Route } from "../router.js";
import { ConfirmDialog, useToast } from "../ui.js";

type AuthMode = "login" | "register";

export function MePage(props: { route: Extract<Route, { name: "me" }> }) {
  const initialMode: AuthMode = props.route.query.mode === "register" ? "register" : "login";
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [userId, setUserId] = useState(() => getH5UserId());
  const [member, setMember] = useState(() => isH5Member());
  const [email, setEmail] = useState(() => getH5Email());
  const [verificationCode, setVerificationCode] = useState("");
  const [devCode, setDevCode] = useState("");
  const [sending, setSending] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const toast = useToast();

  const onClear = () => {
    clearH5UserId();
    setUserId(getH5UserId());
    setMember(isH5Member());
    setEmail("");
    setVerificationCode("");
    setDevCode("");
    setConfirmOpen(false);
    toast.show("身份已重置，订单列表将变空", "info");
  };

  const sendCode = async () => {
    setSending(true);
    try {
      const result = await api.sendEmailVerification(email);
      const code = typeof result.devCode === "string" ? result.devCode : "";
      setDevCode(code);
      toast.show(code ? `验证码已生成：${code}` : "验证码已发送", "success");
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "验证码发送失败", "error");
    } finally {
      setSending(false);
    }
  };

  const login = async () => {
    setLoggingIn(true);
    try {
      const result = await api.emailLogin(email, verificationCode);
      const user = result.user && typeof result.user === "object" ? result.user as Record<string, unknown> : {};
      const nextUserId = setH5AuthenticatedUser(user);
      setUserId(nextUserId);
      setEmail(getH5Email());
      setMember(isH5Member());
      setVerificationCode("");
      setDevCode("");
      toast.show(mode === "register" ? "账号创建成功，已自动登录" : "邮箱登录成功，购买将使用会员优惠价", "success");
    } catch (error) {
      toast.show(error instanceof Error ? error.message : "登录失败", "error");
    } finally {
      setLoggingIn(false);
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(userId);
      toast.show("已复制用户标识", "success");
    } catch {
      toast.show("复制失败，请手动选择", "error");
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    window.history.replaceState(null, "", `#${ROUTES.me(nextMode)}`);
  };

  return (
    <div className="page auth-page">
      <header className="auth-topbar">
        <a className="auth-logo" href={`#${ROUTES.shopHome("shop-3")}`}>T</a>
        <nav className="auth-nav" aria-label="商城导航">
          <a href={`#${ROUTES.shopHome("shop-3")}`}>首页</a>
          <a href={`#${ROUTES.shopHome("shop-3")}`}>商城</a>
          <a href={`#${ROUTES.orders()}`}>订单</a>
        </nav>
        <div className="auth-topbar-actions">
          <a className="auth-query-link" href={`#${ROUTES.orders()}`}>
            <span aria-hidden>
              <svg viewBox="0 0 24 24" width={18} height={18}>
                <path d="M7 3h7l4 4v14H7z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
                <path d="M14 3v5h5M10 12h6M10 16h6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
              </svg>
            </span>
            查询订单
          </a>
          <span className="auth-user-dot" aria-hidden>{member ? "会" : "客"}</span>
        </div>
      </header>

      <main className="auth-stage">
        <section className="auth-card">
          <header className="auth-card-head">
            <h1>{mode === "register" ? "创建账号" : "欢迎回来"}</h1>
            <p>{mode === "register" ? "使用邮箱验证码创建会员账号" : "登录你的账号"}</p>
          </header>

          <div className="auth-form-panel">
            <label className="auth-field">
              <span>邮箱</span>
              <div className="auth-input-wrap">
                <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden>
                  <path d="M4 6h16v12H4z" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
                  <path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" />
                </svg>
                <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="请输入邮箱地址" type="email" />
              </div>
            </label>

            <label className="auth-field">
              <span>验证码</span>
              <div className="auth-code-row">
                <div className="auth-input-wrap">
                  <svg viewBox="0 0 24 24" width={18} height={18} aria-hidden>
                    <path d="M7 10V8a5 5 0 0110 0v2" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
                    <rect x={5} y={10} width={14} height={10} rx={2} fill="none" stroke="currentColor" strokeWidth={1.8} />
                  </svg>
                  <input value={verificationCode} onChange={(event) => setVerificationCode(event.target.value)} placeholder="6 位验证码" inputMode="numeric" />
                </div>
                <button type="button" className="auth-code-button" disabled={sending || !email} onClick={() => void sendCode()}>
                  {sending ? "发送中" : "获取验证码"}
                </button>
              </div>
            </label>

            {devCode ? <p className="dev-code auth-dev-code">开发环境验证码：<strong>{devCode}</strong></p> : null}

            <button type="button" className="auth-submit" disabled={loggingIn || !email || !verificationCode} onClick={() => void login()}>
              {loggingIn ? "处理中..." : mode === "register" ? "注册并登录" : "登录"}
            </button>

            <p className="auth-switch">
              {mode === "register" ? "已有账号？" : "还没有账号？"}
              <button type="button" onClick={() => switchMode(mode === "register" ? "login" : "register")}>
                {mode === "register" ? "立即登录" : "立即注册"}
              </button>
            </p>
          </div>

          <section className="auth-test-accounts">
            <span>测试账号</span>
            <button type="button" onClick={() => setEmail("agent1@tosell.test")}>一级 agent1@tosell.test</button>
            <button type="button" onClick={() => setEmail("agent2@tosell.test")}>二级 agent2@tosell.test</button>
            <button type="button" onClick={() => setEmail("agent3@tosell.test")}>三级 agent3@tosell.test</button>
          </section>

          <footer className="auth-card-foot">
            <div>
              <span>{member ? "当前会员" : "当前游客"}</span>
              <strong className="mono">{userId}</strong>
            </div>
            <button type="button" onClick={() => void copyId()}>复制标识</button>
            <button type="button" onClick={() => setConfirmOpen(true)}>重置身份</button>
          </footer>
        </section>
      </main>
      <footer className="auth-footer">© 2026 ToSell 商城 Powered by ToSell</footer>

      <ConfirmDialog
        open={confirmOpen}
        title="确认重置身份？"
        description="重置后将分配新的访客身份，本机历史订单将不可见，操作不可撤销。"
        confirmLabel="确认重置"
        destructive
        onConfirm={onClear}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
