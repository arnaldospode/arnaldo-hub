import Link from "next/link";
import { Brand } from "@/components/brand";

export const metadata = { title: "Política de Privacidade" };

export default function PrivacyPage() {
  return <main className="mx-auto grid max-w-3xl gap-6 px-5 py-10">
    <Link href="/" aria-label="Voltar à página inicial"><Brand /></Link>
    <article className="grid gap-4 leading-relaxed">
      <h1 className="text-3xl font-semibold">Política de Privacidade</h1>
      <p>Versão 1.0</p>
      <h2 className="text-lg font-semibold">1. Responsável e contato</h2>
      <p>O responsável pelo tratamento de dados é <strong>Arnaldo Henrique Mendes Spode</strong>. Para questões de privacidade, escreva para <strong><a className="auth-link" href="mailto:arnaldospode4@gmail.com">arnaldospode4@gmail.com</a></strong>.</p>
      <h2 className="text-lg font-semibold">2. Quais dados são tratados</h2>
      <ul className="list-disc space-y-2 pl-6">
        <li><strong>Conta e autenticação:</strong> nome, e-mail, dados de autenticação gerenciados pelo provedor, confirmação de e-mail, estado do teste gratuito e registro de aceite dos documentos.</li>
        <li><strong>Uso das ferramentas:</strong> eventos, preferências, lançamentos financeiros, imagens e projetos que você inserir ou carregar. Alguns deles podem incluir dados de terceiros fornecidos por você.</li>
        <li><strong>Radar:</strong> localização aproximada ou precisa quando você a informar ou autorizar o navegador a compartilhá-la para buscar eventos próximos.</li>
        <li><strong>Operação e segurança:</strong> registros técnicos necessários para manter sessões, diagnosticar falhas e prevenir abusos. O Hub usa cookies de sessão e pode guardar preferências, como o tema, no navegador.</li>
      </ul>
      <h2 className="text-lg font-semibold">3. Finalidades e compartilhamento</h2>
      <p>Usamos os dados para criar a conta, confirmar o e-mail, prestar o serviço solicitado, proteger o acesso, atender solicitações e cumprir obrigações legais aplicáveis. Provedores de autenticação, banco de dados, armazenamento, hospedagem e envio de e-mail podem tratar dados em nosso nome conforme necessário para operar o serviço. O Hub usa o Supabase para autenticação, banco de dados e armazenamento, e a Vercel para hospedagem. Esses serviços podem envolver tratamento fora do Brasil, conforme a infraestrutura utilizada. Você pode solicitar informações sobre esse tratamento pelo contato de privacidade.</p>
      <p>As cobranças estão desativadas nesta fase. A política deverá ser atualizada se a plataforma passar a processar assinaturas por meio de um gateway.</p>
      <h2 className="text-lg font-semibold">4. Retenção e proteção</h2>
      <p>O fim do teste suspende o acesso às ferramentas e não apaga automaticamente os registros. Você pode solicitar acesso ou exclusão dos seus dados pelo contato desta política. Alguns registros podem precisar ser preservados para cumprir obrigações legais ou proteger a segurança do serviço. O Hub usa controles de acesso para isolar contas. O usuário também pode ajudar a proteger a conta usando uma senha exclusiva.</p>
      <h2 className="text-lg font-semibold">5. Seus direitos</h2>
      <p>Nos termos da LGPD, você pode solicitar confirmação de tratamento, acesso e correção dos seus dados, além de anonimização, bloqueio, eliminação, portabilidade e outras medidas quando aplicáveis. Pode também solicitar informações sobre compartilhamento e revogar o consentimento quando o tratamento depender dele. Escreva para <strong><a className="auth-link" href="mailto:arnaldospode4@gmail.com">arnaldospode4@gmail.com</a></strong>. Poderemos pedir confirmação de identidade para proteger seus dados.</p>
    </article>
    <nav className="flex flex-wrap gap-4" aria-label="Informações legais">
      <Link className="auth-link" href="/termos-de-uso">Termos de Uso</Link>
      <Link className="auth-link" href="/login/cadastro">Voltar ao cadastro</Link>
    </nav>
  </main>;
}
