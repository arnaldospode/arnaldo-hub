# Cadastro e assinaturas do Fotógrafo Esportivo Hub

O cadastro começa com confirmação por e-mail e 168 horas de acesso gratuito, sem cartão. O Supabase registra a versão dos documentos aceitos no cadastro e cria um único período por conta. O acesso independente de assinatura já concedido pelo administrador permanece válido.

## Homologação isolada

1. Use um projeto Supabase de testes exclusivo e um deploy de prévia. Num banco limpo execute as migrações de `supabase/migrations` em ordem. Num banco já preparado, execute apenas as que ainda faltam, incluindo `20261211000001_billing_sandbox.sql` se as tabelas de cobrança ainda não existirem, e depois `20261217000002_commercial_access.sql`. A segunda migração atualiza o preço de novas contratações para 1990 centavos. Mensalidades já contratadas preservam o valor salvo.
2. No Supabase, habilite novos cadastros por e-mail e mantenha **Confirm email** ativado. Configure SMTP e limites de envio para o volume esperado. Em **Authentication → URL Configuration**, use a origem exata da prévia como Site URL e adicione a URL HTTPS exata terminada em `/login/confirmar-cadastro` aos redirects. Adicione também a URL da prévia terminada em `/login/confirmar` para a recuperação de senha.
3. Em **Authentication → Email Templates → Confirm signup**, use o link abaixo. Preserve os templates de convite e recuperação e teste a entrega para uma caixa de homologação.

   ```html
   <a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Confirmar meu e-mail</a>
   ```

4. No deploy de teste, configure `HUB_SITE_URL` e `BILLING_RETURN_URL` com a origem HTTPS da prévia. Use a URL e chave publicável do Supabase de testes em `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Configure a chave secreta do mesmo projeto em `BILLING_SUPABASE_SECRET_KEY`, exclusivamente no servidor.
5. Configure `BILLING_TERMS_VERSION`, `BILLING_TERMS_URL` e `BILLING_PRIVACY_URL` com os documentos aprovados, em HTTPS e acessíveis sem login. Use exatamente os mesmos valores no SQL do Supabase de teste. A normalização de URL inclui `/` para uma origem sem caminho. O exemplo abaixo usa endereços ilustrativos.

   ```sql
   update public.billing_configuration
   set terms_version = 'v1',
       terms_url = 'https://exemplo.com/termos',
       privacy_url = 'https://exemplo.com/privacidade',
       signup_enabled = true
   where singleton;
   ```

6. Ative `BILLING_SIGNUP_ENABLED=true` no deploy de teste. Deixe essa variável ativa enquanto houver contas comerciais para que a aplicação leia seus direitos de acesso. Para pausar apenas novas inscrições sem bloquear os usuários cadastrados, desligue `signup_enabled` no banco e desabilite novos cadastros no painel de autenticação.
7. Configure `BILLING_ASAAS_MODE=sandbox`, `ASAAS_SANDBOX_API_KEY` e `ASAAS_SANDBOX_WEBHOOK_TOKEN`. Gere um token aleatório exclusivo com pelo menos 32 caracteres. No painel Sandbox do Asaas, cadastre o webhook na URL HTTPS da prévia terminada em `/api/billing/asaas`, com o mesmo token. Selecione eventos de pagamento, especialmente confirmação, recebimento, vencimento, recusa e estorno, e de cancelamento/expiração de Checkout. Garanta que o endpoint esteja acessível ao Asaas.
8. Teste cadastro, confirmação, checkout antecipado, pagamento de teste, expiração, renovação, cancelamento e restauração. Veja a confirmação nos registros do Asaas e no perfil. O aplicativo usa a confirmação verificada no Asaas como fonte para liberar o acesso pago. O horário de expiração do teste é independente da cobrança. Como a API trabalha com vencimento por data, o checkout antecipado programa a primeira cobrança para o dia civil seguinte ao fim do teste, no fuso de São Paulo.

## Produção com teste grátis e sem cobranças

1. No Supabase de produção, verifique se `public.billing_configuration` e `public.hub_account_access()` existem. Aplique as migrações de cobrança e de acesso comercial na ordem indicada, somente se ainda estiverem pendentes.
2. Configure a confirmação de e-mail e o modelo **Confirm signup** conforme a homologação. Use `https://fotografoesportivohub.com.br` como origem e autorize o redirecionamento exato `https://fotografoesportivohub.com.br/login/confirmar-cadastro`.
3. Cadastre no banco a versão e as URLs HTTPS dos documentos aprovados. Use as mesmas três informações nas variáveis `BILLING_TERMS_VERSION`, `BILLING_TERMS_URL` e `BILLING_PRIVACY_URL` da Vercel em **Production**. Habilite o cadastro no banco com `signup_enabled=true` e na Vercel com `BILLING_SIGNUP_ENABLED=true`. Reimplante o site.
4. Mantenha `BILLING_ASAAS_MODE` ausente. Nesta fase, não é necessário configurar chaves do Asaas, webhook, nem a chave secreta de cobrança do Supabase. Confirme que uma conta de teste recebe o e-mail, entra sem cartão e perde acesso às ferramentas após expirar. O período deve contar da confirmação do e-mail.

## Produção

A ativação de cobranças reais requer aprovação e homologação no Sandbox. O modo comercial real usa `BILLING_ASAAS_MODE=production`, `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN` de produção, além do banco, documentos, origem e webhook do domínio oficial. Faça a configuração de e-mail correspondente ao domínio antes de habilitar o cadastro. O controle de acesso do banco continua ativo para usuários e arquivos privados. Contas expiradas mantêm os dados e podem entrar para gerenciar a assinatura.

A suíte `npm test` cobre persistência, permissão, pagamento pendente, valor incorreto, webhook repetido, renovação, cancelamento e recuperação de acesso com dados fictícios. Execute também `npm run lint`, `npm run typecheck` e `npm run build`. Os testes locais não usam o Asaas real.
