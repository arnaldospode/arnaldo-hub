import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, CalendarDays, ChartNoAxesColumnIncreasing, Check, ChevronDown, Images, Radar } from "lucide-react";
import { Brand } from "@/components/brand";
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

const features = [
  { id: "radar", name: "Radar de Eventos", icon: Radar, image: "radar", alt: "Tela do Radar de Eventos com filtros e anúncios que podem ser salvos ou levados ao calendário", heading: "Descubra onde vale estar.", description: "Explore corridas, torneios e outras competições anunciadas. Confira a fonte do evento e leve a data para sua agenda quando decidir acompanhar a cobertura.", items: ["Filtre por modalidade, período e localização.", "Salve favoritos e revise os dados antes de adicionar ao Calendário."] },
  { id: "calendario", name: "Calendário", icon: CalendarDays, image: "agenda", alt: "Tela do Calendário mensal com coberturas, próximos eventos e lembretes", heading: "O trabalho começa antes da largada.", description: "A cobertura tem horário, equipamento, local e prazo de entrega. Reúna esses detalhes no evento para saber o que preparar e o que falta publicar.", items: ["Veja os compromissos por mês, semana ou lista.", "Organize checklists, lembretes, links da galeria e etapas da cobertura."] },
  { id: "editor", name: "Editor de Artes", icon: Images, image: "editor-rapido", alt: "Editor de Artes com modelos e campos à esquerda, prévia da arte à direita e botão Baixar PNG", heading: "Da foto à arte, em poucos passos.", description: "Escolha um dos 30 modelos, insira sua foto e arraste para ajustar o enquadramento na prévia. Edite os dados do evento ou carregue um título pronto com fundo transparente.", items: ["Crie artes para Story (1080 × 1920) e Feed (1080 × 1350).", "Confira o resultado na prévia e baixe em PNG para divulgar."] },
  { id: "financeiro", name: "Financeiro", icon: ChartNoAxesColumnIncreasing, image: "financeiro", alt: "Visão geral do Financeiro com receitas, despesas, lucro e evolução financeira usando valores de demonstração", heading: "Descubra quanto a cobertura rendeu.", description: "Cruze o valor recebido pelas fotos com comissões, pedágios, combustível e pagamentos da equipe. Use o lucro líquido para comparar trabalhos e planejar a próxima cobertura.", items: ["Registre receitas, despesas e contas a pagar ou receber.", "Vincule lançamentos aos eventos e acompanhe os resultados por período."] },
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

function ProductImage({ name, alt, priority = false }: { name: string; alt: string; priority?: boolean }) {
  return <Image src={"/landing/" + name + ".webp"} alt={alt} width={1096} height={780} sizes="(max-width: 760px) 92vw, (max-width: 1250px) 57vw, 710px" unoptimized loading={priority ? "eager" : "lazy"} />;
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
            <a className={styles.navItem} href="#plataforma">Plataforma</a>
            <a className={styles.navItem} href="#como-funciona">Como funciona</a>
            <a className={styles.navItem} href="#plano">Plano</a>
            <Link className={styles.signIn} href="/login">Entrar <ArrowUpRight size={16} aria-hidden="true" /></Link>
          </nav>
        </div>
      </header>

      <main id="conteudo" tabIndex={-1}>
        <section className={styles.hero} aria-labelledby="titulo">
          <div className={styles.heroPhoto}>
            <Image src="/landing/campo.webp" alt="" fill sizes="(max-width: 760px) 100vw, 67vw" unoptimized preload />
          </div>
          <div className={styles.wrap + " " + styles.heroInner}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>Gestão para fotógrafos esportivos</p>
              <h1 id="titulo">Você captura grandes momentos.<br /><em>Nós simplificamos o resto.</em></h1>
              <p className={styles.heroLead}>Organize suas coberturas, crie artes para divulgar as fotos e acompanhe o lucro de cada evento.</p>
              <div className={styles.actions}>
                <Link className={styles.button} href="/login/cadastro">Criar conta grátis <ArrowRight size={18} aria-hidden="true" /></Link>
                <a className={styles.heroLink} href="#plataforma">Conheça a plataforma <ArrowDown size={17} aria-hidden="true" /></a>
              </div>
            </div>
            <figure className={styles.heroPreview}>
              <ProductImage name="painel" alt="Painel do Hub com a próxima cobertura, lembretes, vencimentos e eventos próximos" priority />
              <figcaption>Interface do Hub · Dados de demonstração</figcaption>
            </figure>
          </div>
        </section>

        <section className={styles.problem} id="plataforma" aria-labelledby="rotina">
          <div className={styles.wrap + " " + styles.problemInner}>
            <div>
              <p className={styles.eyebrow}>A rotina fora do campo</p>
              <h2 id="rotina">O jogo acaba.<br />O trabalho continua.</h2>
            </div>
            <div className={styles.problemCopy}>
              <p>O horário do jogo está no grupo. O link da galeria, em outra conversa. E, quando as vendas entram, ainda falta juntar os gastos para descobrir quanto sobrou.</p>
              <p>O Hub conecta essas etapas em torno de cada cobertura. Você consegue retomar o trabalho do ponto em que parou, com a agenda, os prazos e os resultados à mão.</p>
            </div>
          </div>
          <nav className={styles.wrap + " " + styles.modules} aria-label="Ferramentas da plataforma">
            {features.map(({ id, name, icon: Icon }) => <a key={id} href={"#" + id}><Icon size={19} aria-hidden="true" />{name}<ArrowUpRight size={15} aria-hidden="true" /></a>)}
          </nav>
        </section>

        {features.map(({ id, name, heading, description: detail, items, image, alt }, index) => (
          <section className={styles.feature + " " + (index % 2 ? styles.reverse : "")} id={id} key={id} aria-labelledby={id + "-titulo"}>
            <div className={styles.wrap + " " + styles.featureInner}>
              <div className={styles.featureCopy}>
                <p className={styles.eyebrow}>{name}</p>
                <h2 id={id + "-titulo"}>{heading}</h2>
                <p>{detail}</p>
                <ul className={styles.checklist}>{items.map(item => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}</ul>
              </div>
              <figure className={styles.screen}>
                <ProductImage name={image} alt={alt} />
                <figcaption>{name} · Dados de demonstração</figcaption>
              </figure>
            </div>
          </section>
        ))}

        <section className={styles.workflow} id="como-funciona" aria-labelledby="fluxo">
          <div className={styles.wrap + " " + styles.workflowInner}>
            <div>
              <p className={styles.eyebrow}>Como funciona</p>
              <h2 id="fluxo">Da descoberta ao fechamento da cobertura.</h2>
              <p>Um fluxo de trabalho feito para quem precisa decidir o que cobrir, entregar no prazo e entender o resultado de cada evento.</p>
              <div className={styles.workflowPhoto}><Image src="/sports-editorial.webp" alt="" fill sizes="(max-width: 760px) 90vw, 44vw" unoptimized /></div>
            </div>
            <ol>
              <li><strong>Escolha a próxima cobertura</strong><p>Descubra uma competição no Radar ou cadastre um evento que já está na sua agenda.</p></li>
              <li><strong>Organize a produção e a divulgação</strong><p>Planeje o checklist e os prazos. Prepare as artes e guarde o link da galeria no evento.</p></li>
              <li><strong>Feche as contas do trabalho</strong><p>Registre vendas e despesas e compare o lucro com o de outras coberturas.</p></li>
            </ol>
          </div>
        </section>

        <section className={styles.wrap + " " + styles.plan} id="plano" aria-labelledby="plano-titulo">
          <div>
            <p className={styles.eyebrow}>Plano mensal</p>
            <h2 id="plano-titulo">As ferramentas da sua cobertura, em uma assinatura.</h2>
            <ul className={styles.planList}>{features.map(({name, icon: Icon}) => <li key={name}><Icon size={19} aria-hidden="true" />{name}</li>)}</ul>
          </div>
          <div className={styles.price}>
            <p><strong>R$ 19,90</strong><span> por mês</span></p>
            <p>{signup ? "7 dias grátis, sem cartão." : "Contratação em breve."}</p>
            <a className={styles.button} href="#acesso">Ver opções de acesso <ArrowRight size={17} aria-hidden="true" /></a>
          </div>
        </section>

        <section className={styles.wrap + " " + styles.faq} id="duvidas" aria-labelledby="perguntas">
          <h2 id="perguntas">Perguntas frequentes</h2>
          <div>{questions.map(({ title: question, answer }) => <details key={question}>
            <summary>{question}<ChevronDown size={19} aria-hidden="true" /></summary>
            <p>{!signup && question === "Como posso criar uma conta?" ? "O acesso está disponível por convite. Se recebeu um convite, siga o link enviado por e-mail." : answer}</p>
          </details>)}</div>
        </section>

        <section className={styles.access} id="acesso" aria-labelledby="acesso-titulo">
          <div className={styles.wrap}>
            <div>
              <p className={styles.eyebrow}>Acesso à plataforma</p>
              <h2 id="acesso-titulo">Prepare sua próxima cobertura.</h2>
              <p>{signup ? "Crie sua conta, confirme o e-mail e experimente todas as ferramentas por 7 dias." : "Se você já recebeu seu convite, entre com sua conta para acessar o Hub."}</p>
            </div>
            <Link className={styles.button} href="/login">Entrar na minha conta <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <div><Wordmark /><p>Gestão de coberturas para fotógrafos esportivos.</p></div>
          <nav aria-label="Produto"><strong>Produto</strong><a href="#plataforma">Ferramentas</a><a href="#como-funciona">Como funciona</a><a href="#plano">Plano mensal</a></nav>
          <nav aria-label="Conta"><strong>Conta e ajuda</strong><Link href="/login">Acessar o Hub</Link><Link href="/login/recuperar">Recuperar senha</Link><a href="#duvidas">Perguntas frequentes</a><Link href="/termos-de-uso">Termos de Uso</Link><Link href="/politica-de-privacidade">Política de Privacidade</Link></nav>
          <p className={styles.copyright}>© {new Date().getUTCFullYear()} Fotógrafo Esportivo Hub</p>
        </div>
      </footer>
    </div>
  );
}
