# Arnaldo Hub

Central privada de ferramentas pessoais e profissionais em português do Brasil. A visão geral apresenta os módulos cadastrados. O Editor de Artes incorpora o HTML original do Studio Arnaldo Spode.

## Rodar localmente

Requisitos de Node.js 22 ou superior e npm. Copie o modelo de configuração, preencha a chave publicável do projeto e instale as dependências.

```bash
cp .env.example .env.local
npm ci
npm run dev
```

Abra http://localhost:3000. As variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` identificam o projeto e são usadas no build. Mantenha chaves administrativas fora da aplicação.

## Autorizar uma conta no Supabase

1. Em **Authentication → Providers**, desative **Allow new users to sign up** para fechar o cadastro direto pelo Supabase.
2. Em **Authentication → Users**, crie e confirme a conta de acesso por e-mail e senha. Copie o UUID dessa conta.
3. No SQL Editor do Supabase, execute o SQL abaixo com o UUID da conta. O campo `app_metadata.hub_access` é controlado pelo administrador. Para revogar a autorização, altere o valor para `false`.

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"hub_access": true}'::jsonb
where id = 'UUID_DA_CONTA'::uuid
returning id;
```

Criar o usuário no painel do Supabase conclui somente as etapas de conta. A etapa do SQL concede a autorização de acesso ao Hub.

O Hub consulta o usuário no servidor e exige essa autorização em cada página privada. O middleware renova a sessão por cookies HttpOnly com SameSite=Lax e Secure em produção e as respostas privadas usam `Cache-Control: private, no-store`.

## Banco de dados

A migração de [schema interno](supabase/migrations/20261209000000_private_schema.sql) prepara `hub_private` para dados internos. Aplique a migração no SQL Editor ou com `supabase db push` após vincular o projeto ao CLI. Mantenha esse schema fora de **Exposed schemas** da Data API. O Calendário usa uma tabela própria com RLS, descrita abaixo.

Para tabelas de módulos que precisarem da Data API, habilite RLS, mantenha o papel `anon` sem privilégios e mantenha os objetos associados ao UUID do proprietário. Conceda ao papel `authenticated` apenas as operações necessárias. Em políticas de leitura e exclusão use `USING`. Para inserções use `WITH CHECK` e, para alterações, aplique as duas cláusulas. A condição de exemplo abaixo combina identidade e autorização do Hub.

```sql
(select auth.uid()) = user_id
and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
```

Políticas baseadas em claims acompanham o JWT emitido. Para uma futura ferramenta que exija revogação imediata na Data API, consulte a autorização vigente na política.

## GitHub e Cloudflare Workers

O repositório Git local usa a branch `main`. Vincule um repositório privado do GitHub como remoto para versionar o código. A ação em `.github/workflows/ci.yml` verifica o build do Worker e os tipos em pushes e pull requests.

O adaptador OpenNext empacota o App Router e as rotas autenticadas para **Cloudflare Workers**. O projeto usa o middleware Edge para renovação de sessão, pois o suporte do OpenNext ao Proxy em Node.js ainda é experimental. É possível começar com os planos gratuitos do Supabase e Cloudflare Workers, respeitando as cotas e os limites de tamanho e CPU do Worker.

```bash
npm run typecheck
npm run cf:build
npm run cf:preview
```

Com uma conta Cloudflare autorizada no Wrangler, execute `npm run cf:deploy`. Para deploy automático, conecte seu repositório ao Worker e configure `npm run cf:build` como comando de build e `npx opennextjs-cloudflare deploy` como comando de deploy. Configure as duas variáveis `NEXT_PUBLIC_SUPABASE_*` no ambiente de **build** do Workers Builds.

### Prévia atrás de proxy reverso

Se o proxy encaminhar um host diferente do endereço público, configure `SERVER_ACTIONS_ALLOWED_ORIGIN` no ambiente de build com o hostname exato exibido no navegador. Use apenas o host, sem protocolo, caminho ou curingas. Reconstrua o Worker após alterar a variável. Deixe-a vazia quando o proxy preservar o host público.

Se a máquina local depende de um proxy para alcançar o Supabase, rode o build e depois `npm run cf:preview:proxy` com Node.js 24. Esse comando executa o Worker com o Wrangler e usa o proxy HTTPS e os certificados já configurados no ambiente do Node para as chamadas ao Supabase. Em um ambiente com prévia privada, use `HUB_PREVIEW_HOST=0.0.0.0 HUB_PREVIEW_PORT=3000 npm run cf:preview:proxy` para atender ao portal. O deploy na Cloudflare continua usando a rede nativa dos Workers.

## Adicionar ferramentas

1. Inclua a ferramenta no registro [src/modules/tools.ts](src/modules/tools.ts). O painel e o menu lateral leem esse registro.
2. Crie a página em `src/app/(privado)/ferramentas/` e chame `requireUser()` antes de renderizar conteúdo privado. Aplique a mesma verificação em ações e handlers privados.
3. Adicione migrações em `supabase/migrations/` conforme o módulo passar a gravar dados.

O arquivo [EDITOR.html](src/modules/editor/EDITOR.html) contém os estilos, scripts e imagens originais. O Next.js o importa como texto no build. A rota `/ferramentas/editor/documento` verifica o acesso do usuário antes de entregar o HTML sem cache. A página exibe o documento em um iframe isolado, com scripts locais e exportação PNG habilitados. As fotos selecionadas ficam no navegador.


## Ativar o Calendário no Supabase

No projeto Supabase configurado no Hub, abra **SQL Editor → New query** e execute o conteúdo de [20261210000000_calendar_events.sql](supabase/migrations/20261210000000_calendar_events.sql) uma vez. Essa migração cria a tabela de eventos e as políticas de isolamento por conta. Os valores monetários são armazenados em centavos. Se usar o Supabase CLI com o projeto vinculado, você também pode aplicar as migrações com `supabase db push`.

A aplicação usa as mesmas variáveis da implantação existente. Cada conta já autorizada no Hub pode acessar apenas os próprios eventos.

Para habilitar a personalização de cores, aplique também [20261210000001_calendar_event_color.sql](supabase/migrations/20261210000001_calendar_event_color.sql) no mesmo projeto. A migração é aditiva. Eventos sem cor personalizada usam a indicação visual do status.

Para atualizar um banco que já tem o Calendário e as cores, execute [20261210000002_calendar_workflow.sql](supabase/migrations/20261210000002_calendar_workflow.sql) no **SQL Editor** antes de publicar o Calendário ampliado. A migração preserva as linhas existentes. O status antigo “Realizado” aparece como “Fotografado” na nova interface.

No resumo, “Pendentes” são as etapas anteriores à publicação. “Publicados” inclui eventos finalizados. As receitas do resumo são líquidas de comissões. As despesas excluem comissões, e o lucro é a receita após comissões menos as despesas. Os lembretes aparecem no Calendário com até sete dias de antecedência e seguem o horário de Brasília.

## Ativar o Estúdio de Artes

Antes de publicar a versão com o estúdio, execute [20261210000003_art_studio.sql](supabase/migrations/20261210000003_art_studio.sql) uma vez no **SQL Editor** do projeto Supabase do Hub. A migração cria as tabelas de projetos, biblioteca e identidade visual, o bucket privado `art-studio` e as políticas de acesso por conta autorizada. Use as mesmas variáveis Supabase já configuradas no deploy.

O estúdio salva a composição editável em JSON e mantém imagens separadas no armazenamento privado. O Editor de Stories original fica disponível no próprio módulo.
