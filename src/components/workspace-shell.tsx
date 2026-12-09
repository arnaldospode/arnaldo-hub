"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { tools } from "@/modules/tools";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";

const dashboard = { title: "Visão geral", href: "/painel", icon: LayoutDashboard };
const modules = Object.values(tools);

export function WorkspaceShell({ email, name, children }: { email: string; name: string; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const mobileMenu = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const currentPage = modules.find((tool) => tool.href === pathname) ?? dashboard;

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 761px)");
    function closeOnDesktop() {
      if (desktop.matches) mobileMenu.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function navigation(onNavigate?: () => void) {
    return (
      <>
        <div className="sidebar-brand"><Brand /></div>
        <nav aria-label="Navegação principal" className="workspace-nav">
          <p className="nav-heading">Espaço de trabalho</p>
          <Link className="nav-link" href={dashboard.href} aria-current={pathname === dashboard.href ? "page" : undefined} title={dashboard.title} onClick={onNavigate}>
            <dashboard.icon size={19} /><span>{dashboard.title}</span>
          </Link>
          <p className="nav-heading">Ferramentas</p>
          {modules.map(({ title, href, icon: Icon }) => (
            <Link key={href} className="nav-link" href={href} aria-current={pathname === href ? "page" : undefined} title={title} onClick={onNavigate}>
              <Icon size={19} /><span>{title}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="account">
            <span className="avatar" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
            <div className="account-text"><strong>{name}</strong><small title={email}>{email}</small></div>
          </div>
          <form action={signOut}>
            <button type="submit" className="nav-link sign-out" title="Sair da conta" aria-label="Sair da conta"><LogOut size={18} /><span>Sair da conta</span></button>
          </form>
        </div>
      </>
    );
  }

  return (
    <div className={collapsed ? "workspace is-collapsed" : "workspace"}>
      <aside className="desktop-sidebar" id="desktop-sidebar">{navigation()}</aside>
      <dialog className="mobile-sidebar" ref={mobileMenu} aria-label="Menu do Arnaldo Hub" onClick={(event) => {
        if (event.target === event.currentTarget) mobileMenu.current?.close();
      }}>
        <div className="mobile-sidebar-body">
          <button className="icon-button mobile-close" type="button" aria-label="Fechar menu" onClick={() => mobileMenu.current?.close()}><X size={19} /></button>
          {navigation(() => mobileMenu.current?.close())}
        </div>
      </dialog>
      <div className="workspace-main">
        <header className="topbar">
          <div className="topbar-start">
            <button type="button" className="icon-button desktop-toggle" aria-controls="desktop-sidebar" aria-expanded={!collapsed} aria-label={collapsed ? "Expandir menu" : "Recolher menu"} onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
            </button>
            <button type="button" className="icon-button mobile-toggle" aria-label="Abrir menu" onClick={() => mobileMenu.current?.showModal()}><Menu size={21} /></button>
            <span className="topbar-divider" />
            <span className="topbar-title">{currentPage.title}</span>
          </div>
          <ThemeToggle />
        </header>
        <main className="workspace-content">{children}</main>
      </div>
    </div>
  );
}
