import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { Brand } from "@/components/brand";
import { ArtWall } from "@/modules/landing/art-wall";
import { Simulator } from "@/modules/landing/simulator";
import { Tour } from "@/modules/landing/tour";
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
  openGraph: { title, description, type: "website", url: "/", locale: "pt_BR", images: ["/landing/telas/capa.jpg"] },
  twitter: { card: "summary_large_image", title, description, images: ["/landing/telas/capa.jpg"] },
};

const gallery = [
  { file: "calendario", title: "Calendário", text: "Mês, semana ou lista, com checklist, lembretes e os links da galeria.", alt: "Calendário de dezembro com as coberturas, os próximos eventos e os lembretes" },
  { file: "equipe", title: "Gestão de Equipe", text: "Veja a semana por evento ou por pessoa, com horário, posição e confirmação.", alt: "Escala da semana com as pessoas confirmadas em cada evento" },
  { file: "financeiro", title: "Financeiro", text: "Importe as vendas da Fotto, acompanhe contas e metas e gere relatórios.", alt: "Financeiro com receitas, despesas e lucro do mês" },
  { file: "radar", title: "Radar de Eventos", text: "Filtre por modalidade, cidade, data e raio. Salve favoritos e pesquisas.", alt: "Radar com seis eventos próximos e a distância de cada um" },
];

const extras = [
  "Relatórios em PDF, Excel e CSV",
  "Importação das vendas da Fotto",
  "Uso no celular, no tablet e no computador",
  "Tema claro e escuro",
  "Seus registros visíveis só na sua conta",
  "Cancelamento pelo perfil, sem fidelidade",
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
            <a className={styles.navItem} href="#plataforma">Ferramentas</a>
            <a className={styles.navItem} href="#simulador">Simulador</a>
            <a className={styles.navItem} href="#plano">Preço</a>
            <Link href="/login">Entrar</Link>
            {signup && <Link className={styles.headerButton} href="/login/cadastro">Criar conta</Link>}
          </nav>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <Tour signup={Boolean(signup)} />

        <section className={styles.story} id="plataforma" aria-labelledby="rotina">
          <div className={styles.wrap}>
            <div className={styles.intro}>
              <h2 id="rotina"><span>O jogo acaba.</span> <span>O trabalho continua.</span></h2>
              <p>Estas são telas reais do Hub, com dados de demonstração.</p>
            </div>
            {gallery.map(({ file, title: name, text, alt }) => <div className={styles.row} key={file}>
              <div><h3>{name}</h3><p>{text}</p></div>
              <Image src={`/landing/telas/${file}-dc.webp`} alt={alt} width={2240} height={1400} unoptimized />
            </div>)}
          </div>
        </section>

        <section className={styles.arts} aria-labelledby="modelos">
          <div className={styles.wrap}>
            <h2 id="modelos">Sua foto vira arte em minutos</h2>
            <p>O Editor tem 30 modelos. Estes são quatro deles: troque a foto, o texto e as cores.</p>
            <ArtWall />
          </div>
        </section>

        <section className={styles.maker} aria-labelledby="autor">
          <div className={styles.wrap}>
            <h2 id="autor">Feito de fotógrafo para fotógrafo</h2>
            <div>
              <p>Eu também passo o fim de semana na beira da quadra e na linha de chegada. Criei o Hub para resolver o que vem antes e depois da foto: achar o evento, organizar o dia, avisar que a galeria está no ar e saber quanto sobrou.</p>
              <p><strong>Arnaldo Spode</strong>Fotógrafo esportivo no Rio Grande do Sul e criador do Hub</p>
            </div>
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
              <h2 id="plano-titulo">Um plano, as oito ferramentas</h2>
              <p className={styles.amount}><strong>R$ 19,90</strong> por mês</p>
              <p>{signup ? "Comece com 7 dias grátis. Não pedimos cartão." : "Contratação em breve."}</p>
              <Link className={styles.button} href={signup ? "/login/cadastro" : "/login"}>{signup ? "Criar conta grátis" : "Entrar no Hub"}</Link>
            </div>
            <ul className={styles.extras}>{extras.map(item => <li key={item}><Check size={20} aria-hidden="true" />{item}</li>)}</ul>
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
          <Image src="/landing/telas/fundo.webp" alt="" fill sizes="100vw" unoptimized />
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
