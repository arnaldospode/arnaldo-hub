import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Brand } from "@/components/brand";
import { Coverage } from "@/modules/landing/coverage";
import { Simulator } from "@/modules/landing/simulator";
import "@fontsource/barlow-condensed/latin-700.css";
import styles from "./landing.module.css";
import { commercialSignup } from "@/modules/billing/config";

const title = "Fotógrafo Esportivo Hub | Gestão para fotógrafos esportivos";
const description = "Encontre eventos esportivos, planeje coberturas, crie artes e acompanhe receitas, despesas e lucro por evento.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { title, description, type: "website", url: "/", locale: "pt_BR", images: ["/landing/campo.webp"] },
  twitter: { card: "summary_large_image", title, description, images: ["/landing/campo.webp"] },
};

const tools = [
  { name: "Radar de Eventos", text: "Eventos esportivos anunciados perto de você" },
  { name: "Calendário", text: "Coberturas, tarefas, prazos e links das galerias" },
  { name: "Editor de Artes", text: "30 modelos para divulgar suas fotos" },
  { name: "Financeiro", text: "Receitas, despesas e lucro por evento" },
  { name: "Calculadora", text: "Estimativa de lucro antes de aceitar a cobertura" },
  { name: "Análise de Eventos", text: "Quais coberturas renderam mais" },
  { name: "Comparador", text: "Dois eventos lado a lado antes de decidir" },
];

const questions = [
  { title: "Para quem é o Fotógrafo Esportivo Hub?", answer: "Para fotógrafos que cobrem provas, jogos e competições. Funciona tanto para quem faz trabalhos avulsos quanto para quem administra uma agenda recorrente de eventos." },
  { title: "Como o Radar sugere eventos na minha região?", answer: "Você configura sua localização e modalidades de interesse. Quando o anúncio tem coordenadas disponíveis, o Hub calcula a distância em linha reta. Consulte a fonte original para confirmar as informações do evento." },
  { title: "Consigo acessar pelo celular?", answer: "Sim. A plataforma funciona no navegador de celulares, tablets e computadores. Use a mesma conta para acessar seus registros." },
  { title: "O Hub recebe o pagamento pelas minhas fotos?", answer: "Você usa sua plataforma de vendas habitual e pode guardar os links e registrar os resultados no Hub." },
  { title: "Como posso criar uma conta?", answer: "Crie uma conta e confirme seu e-mail. Você terá 7 dias de acesso gratuito, sem precisar cadastrar um cartão." },
];

function Wordmark() {
  return <Link href="/" aria-label="Fotógrafo Esportivo Hub, início">
    <Brand />
  </Link>;
}

export default function Home() {
  const signup = commercialSignup();
  return (
    <div className={styles.page}>
      <a className={styles.skip} href="#conteudo">Pular para o conteúdo</a>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Wordmark />
          <nav className={styles.nav} aria-label="Navegação principal">
            <a className={styles.navItem} href="#plataforma">Como funciona</a>
            <a className={styles.navItem} href="#simulador">Simulador</a>
            <a className={styles.navItem} href="#plano">Preço</a>
            <Link href="/login">Entrar</Link>
            {signup && <Link className={styles.headerButton} href="/login/cadastro">Criar conta</Link>}
          </nav>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="titulo">
          <div className={styles.photo} aria-hidden="true">
            <Image src="/landing/campo.webp" alt="" fill sizes="(max-width: 860px) 160vw, 90vw" unoptimized preload />
            <div className={styles.focus}><i /><i /><i /><i /></div>
          </div>
          <div className={styles.wrap}>
            <h1 id="titulo"><span>Você captura grandes momentos.</span> <span>Nós simplificamos o resto.</span></h1>
            <p className={styles.lead}>Encontre eventos, organize suas coberturas, divulgue as fotos e veja quanto sobrou em cada uma.</p>
            <div className={styles.actions}>
              <Link className={styles.button} href={signup ? "/login/cadastro" : "/login"}>{signup ? "Criar conta grátis" : "Entrar no Hub"}</Link>
              {signup && <p>7 dias com tudo liberado, sem cartão</p>}
            </div>
          </div>
        </section>

        <section className={styles.story} id="plataforma" aria-labelledby="rotina">
          <div className={styles.wrap}>
            <div className={styles.intro}>
              <h2 id="rotina"><span>O jogo acaba.</span> <span>O trabalho continua.</span></h2>
              <p>Acompanhe uma cobertura no Hub, da descoberta do evento até o lucro no fim. Os dados são de demonstração.</p>
            </div>
            <Coverage />
          </div>
        </section>

        <section className={styles.simulate} id="simulador" aria-labelledby="simulador-titulo">
          <div className={styles.wrap}>
            <h2 id="simulador-titulo">Quanto sobra da sua próxima cobertura?</h2>
            <p>Mova os valores e veja. No Hub, essa conta fica salva em cada evento.</p>
            <Simulator />
          </div>
        </section>

        <section className={styles.plan} id="plano" aria-labelledby="plano-titulo">
          <div className={styles.wrap}>
            <div className={styles.price}>
              <h2 id="plano-titulo">Um plano, todas as ferramentas</h2>
              <p className={styles.amount}><strong>R$ 19,90</strong> por mês</p>
              <p>{signup ? "Comece com 7 dias grátis. Não pedimos cartão." : "Contratação em breve."}</p>
              <Link className={styles.button} href={signup ? "/login/cadastro" : "/login"}>{signup ? "Criar conta grátis" : "Entrar no Hub"}</Link>
            </div>
            <dl className={styles.tools}>{tools.map(({ name, text }) => <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
          </div>
        </section>

        <section className={styles.faq} id="duvidas" aria-labelledby="perguntas">
          <div className={styles.wrap}>
            <h2 id="perguntas">Perguntas frequentes</h2>
            <div>{questions.map(({ title: question, answer }) => <details key={question}>
              <summary>{question}<ChevronDown size={20} aria-hidden="true" /></summary>
              <p>{!signup && question === "Como posso criar uma conta?" ? "O acesso está disponível por convite. Se recebeu um convite, siga o link enviado por e-mail." : answer}</p>
            </details>)}</div>
          </div>
        </section>

        <section className={styles.closing} aria-labelledby="final">
          <Image src="/sports-editorial.webp" alt="" fill sizes="100vw" unoptimized />
          <div className={styles.wrap}>
            <h2 id="final">Prepare sua próxima cobertura</h2>
            <Link className={styles.button} href={signup ? "/login/cadastro" : "/login"}>{signup ? "Criar conta grátis" : "Entrar no Hub"}</Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div><Wordmark /><p>© {new Date().getUTCFullYear()} Fotógrafo Esportivo Hub</p></div>
          <nav aria-label="Rodapé"><Link href="/login">Entrar</Link><Link href="/login/recuperar">Recuperar senha</Link><Link href="/termos-de-uso">Termos de uso</Link><Link href="/politica-de-privacidade">Política de privacidade</Link></nav>
        </div>
      </footer>
    </div>
  );
}
