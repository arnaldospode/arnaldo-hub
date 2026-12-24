"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronUp, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, UserRound, X } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { tools } from "@/modules/tools";
import { avatarUrl, profilePath } from "@/modules/profile/model";
import { AccountAvatar } from "./account-avatar";
import { Brand } from "./brand";
import { ThemeToggle } from "./theme-toggle";

const dashboard = { title: "Visão geral", href: "/painel" };
const modules = Object.values(tools);

export function WorkspaceShell({ email, name, avatar, children }: { email: string; name: string; avatar?: string | null; children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const mobileMenu = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const currentPage = pathname === profilePath ? { title:"Minha conta" } : modules.find((tool) => tool.href === pathname) ?? dashboard;

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 761px)");
    function closeOnDesktop() {
      if (desktop.matches) mobileMenu.current?.close();
    }
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  function navigation() {
    return (
      <>
        <Link className="sidebar-brand" href={dashboard.href} aria-label="Fotógrafo Esportivo Hub — visão geral"><Brand /></Link>
        <nav aria-label="Navegação principal" className="workspace-nav">
          <p className="nav-heading">Ferramentas</p>
          {modules.map(({ title, href, icon: Icon }) => (
            <Link key={href} className="nav-link" href={href} aria-current={pathname === href ? "page" : undefined} title={title}>
              <Icon size={19} /><span>{title}</span>
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <details className="account-menu" onKeyDown={event => {
            if (event.key==="Escape" && event.currentTarget.open) {
              event.stopPropagation();
              event.preventDefault();
              event.currentTarget.open=false;
              event.currentTarget.querySelector("summary")?.focus();
            }
          }} onBlur={event=>{
            if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open=false;
          }}>
            <summary className="account" aria-label={`Menu da conta de ${name}`}>
              <AccountAvatar key={avatar??"initials"} name={name} src={avatar?avatarUrl(avatar):undefined}/>
              <div className="account-text"><strong>{name}</strong>{email&&<small title={email}>{email}</small>}</div>
              <ChevronUp size={15} className="account-chevron" aria-hidden="true"/>
            </summary>
            <div className="account-options">
              {[
                { href:profilePath,label:"Meu perfil",Icon:UserRound },
                { href:profilePath+"?secao=configuracoes",label:"Configurações",Icon:Settings },
                { href:profilePath+"?secao=seguranca",label:"Segurança da conta",Icon:ShieldCheck },
              ].map(({href,label,Icon})=><Link key={href} href={href} onClick={event=>{
                const menu=event.currentTarget.closest("details");
                if(menu)menu.open=false;
              }}><Icon size={16} aria-hidden="true"/>{label}</Link>)}
              <form action={signOut}>
                <button type="submit" title="Sair da conta"><LogOut size={16} aria-hidden="true"/>Sair</button>
              </form>
            </div>
          </details>
        </div>
      </>
    );
  }

  return (
    <div className={collapsed ? "workspace is-collapsed" : "workspace"}>
      <aside className="desktop-sidebar" id="desktop-sidebar">{navigation()}</aside>
      <dialog className="mobile-sidebar" ref={mobileMenu} aria-label="Menu do Fotógrafo Esportivo Hub" onClick={(event) => {
        if (event.target === event.currentTarget) mobileMenu.current?.close();
      }}>
        <div className="mobile-sidebar-body" onClick={event => {
          if (event.target instanceof Element && event.target.closest("a")) mobileMenu.current?.close();
        }}>
          <button className="icon-button mobile-close" type="button" aria-label="Fechar menu" onClick={() => mobileMenu.current?.close()}><X size={19} /></button>
          {navigation()}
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
