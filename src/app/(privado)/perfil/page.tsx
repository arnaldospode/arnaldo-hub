import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { requireUser } from "@/lib/auth";
import { accountName, readProfile } from "@/modules/profile/data";
import { emptyProfile, profilePath } from "@/modules/profile/model";
import { ProfileForm } from "@/modules/profile/profile-form";
import "./profile.css";
import { signupEnabled } from "@/modules/billing/config";

export const metadata = { title:"Meu Perfil" };

const sections = [
  { key:"perfil", title:"Meu Perfil", href:profilePath },
  { key:"configuracoes", title:"Configurações", href:profilePath+"?secao=configuracoes" },
  { key:"seguranca", title:"Segurança da conta", href:profilePath+"?secao=seguranca" },
  { key:"assinatura", title:"Minha assinatura", href:"/assinatura" },
];

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ secao?: string }> }) {
  const user = await requireUser();
  const { secao } = await searchParams;
  const section = sections.find(item=>item.key===secao) ?? sections[0];
  const { profile, unavailable } = section.key==="perfil" ? await readProfile(user.id) : { profile:null, unavailable:false };

  return <section className="profile-page">
    <header className="profile-heading"><h1>{section.title}</h1><p>{section.key==="perfil"?"Atualize suas informações e a forma como seu nome aparece no Hub.":section.key==="seguranca"?"Confira seu acesso e gerencie a senha.":"Ajuste as preferências deste navegador."}</p></header>
    <nav className="profile-tabs" aria-label="Seções da conta">{sections.filter(item=>item.key!=="assinatura"||signupEnabled).map(item=><Link key={item.key} aria-current={item.key===section.key?"page":undefined} href={item.href}>{item.title}</Link>)}</nav>
    {section.key==="perfil" ? unavailable ?
      <div className="profile-card"><p role="alert" className="form-error">Não foi possível carregar o perfil. Tente novamente mais tarde.</p><Link href="/painel">Voltar ao painel</Link></div> :
      <ProfileForm profile={profile??{...emptyProfile,full_name:accountName(user,null)}}/> :
      section.key==="configuracoes" ? <section className="profile-card profile-preference"><div><h2>Aparência</h2><p>Alterne entre modo claro e noturno.</p></div><ThemeToggle/></section> :
      <section className="profile-card"><h2>E-mail de login</h2><p>{user.email??"E-mail indisponível"}</p><Link className="profile-button" href="/login/recuperar">Redefinir senha</Link></section>}
  </section>;
}
