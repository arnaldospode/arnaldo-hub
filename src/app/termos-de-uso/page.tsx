import Link from "next/link";
import { Brand } from "@/components/brand";

export const metadata = { title: "Termos de Uso" };

export default function TermsPage() {
  return <main className="mx-auto grid max-w-3xl gap-6 px-5 py-10">
    <Link href="/" aria-label="Voltar à página inicial"><Brand /></Link>
    <article className="grid gap-4 leading-relaxed">
      <h1 className="text-3xl font-semibold">Termos de Uso</h1>
      <p>Versão 1.0</p>
      <h2 className="text-lg font-semibold">1. Plataforma e contato</h2>
      <p>O Fotógrafo Esportivo Hub oferece ferramentas para fotógrafos esportivos planejarem coberturas, organizarem eventos, registrarem movimentações financeiras e criarem artes de divulgação. O responsável pela operação é <strong>Arnaldo Henrique Mendes Spode</strong>. O contato para suporte é <strong><a className="auth-link" href="mailto:arnaldospode4@gmail.com">arnaldospode4@gmail.com</a></strong>.</p>
      <h2 className="text-lg font-semibold">2. Conta e período de teste</h2>
      <p>O cadastro solicita nome, e-mail e senha. O teste gratuito oferece 168 horas de acesso a partir da confirmação do e-mail. Nesta fase, o Hub dispensa cartão e não gera cobranças nem renova automaticamente o teste. Ao final, a conta perde acesso às ferramentas. Os registros permanecem guardados conforme a política de privacidade e podem ser novamente acessados quando houver uma forma de reativação.</p>
      <p>O usuário é responsável por manter suas credenciais em sigilo e avisar a operação se suspeitar de uso indevido. A criação de contas com a finalidade de contornar a limitação do teste pode levar à suspensão do acesso.</p>
      <h2 className="text-lg font-semibold">3. Conteúdos e uso da plataforma</h2>
      <p>O usuário mantém os direitos sobre os conteúdos que envia e deve ter autorização para usar fotografias, marcas e dados de terceiros. Ele autoriza o processamento necessário para armazenar, exibir, editar e exportar esses conteúdos conforme as funções que acionar. É vedado acessar dados de outras contas, violar direitos de terceiros ou interferir no funcionamento do serviço.</p>
      <h2 className="text-lg font-semibold">4. Informações e serviços de terceiros</h2>
      <p>Anúncios do Radar podem mudar. Consulte a fonte oficial antes de se deslocar ou contratar uma cobertura. Os registros e as simulações financeiras dependem dos dados inseridos pelo usuário. Links externos seguem os termos dos respectivos serviços.</p>
      <h2 className="text-lg font-semibold">5. Alterações e suporte</h2>
      <p>Mudanças relevantes serão comunicadas antes de produzirem efeitos quando exigido. Em caso de dúvida, solicitação sobre a conta ou reclamação, escreva para <strong><a className="auth-link" href="mailto:arnaldospode4@gmail.com">arnaldospode4@gmail.com</a></strong>. Estes termos preservam os direitos previstos na legislação aplicável.</p>
    </article>
    <nav className="flex flex-wrap gap-4" aria-label="Informações legais">
      <Link className="auth-link" href="/politica-de-privacidade">Política de Privacidade</Link>
      <Link className="auth-link" href="/login/cadastro">Voltar ao cadastro</Link>
    </nav>
  </main>;
}
