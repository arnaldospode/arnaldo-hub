# Piloto de assinaturas com Asaas Sandbox

A integração usa checkout hospedado para cartão de crédito com recorrência mensal. As contas do piloto conservam as mesmas permissões de acesso aos módulos. O preço inicial é R$ 19,99. O teste de sete dias é iniciado pelo usuário sem informar cartão. Para assinar após o teste, o usuário abre o checkout do Asaas.

## Preparar o ambiente

1. Crie uma conta de testes no [Asaas Sandbox](https://sandbox.asaas.com/). No painel do Sandbox, gere a chave de API em **Integrações → Chaves de API**.
2. Use um projeto Supabase de testes com as migrações anteriores e aplique o [SQL completo do piloto](../supabase/migrations/20261211000001_billing_sandbox.sql) em **SQL Editor → New query → Run**. A função de associação da plataforma vem das migrações anteriores.
3. Crie ou use uma conta de teste nesse Supabase, com o acesso ao Hub já autorizado. Copie o UUID dessa conta em **Authentication → Users**.
4. Na Vercel, configure as variáveis abaixo no ambiente **Preview** da implantação de testes. Use nesse ambiente as duas variáveis públicas do Supabase de testes. Gere uma nova implantação após salvar.

| Variável | Valor |
| --- | --- |
| `BILLING_SANDBOX_ENABLED` | `true` |
| `BILLING_SANDBOX_USERS` | UUIDs das contas de teste, separados por vírgulas |
| `BILLING_SANDBOX_RETURN_URL` | URL HTTPS estável da implantação de teste |
| `BILLING_SUPABASE_SECRET_KEY` | Chave secreta do projeto de teste, em **Supabase → Project Settings → API Keys** |
| `ASAAS_SANDBOX_API_KEY` | Chave gerada no painel do Asaas Sandbox |
| `ASAAS_SANDBOX_WEBHOOK_TOKEN` | Token exclusivo com 32 a 50 caracteres, criado para autenticar o webhook |
| `BILLING_TERMS_URL` | URL HTTPS dos termos da plataforma |
| `BILLING_PRIVACY_URL` | URL HTTPS da política de privacidade da plataforma |

Na branch `preview/asaas-sandbox`, com o piloto ativo, o Hub usa as páginas locais do Sandbox quando os links oficiais estão ausentes. As páginas dispensam login no Hub e seguem a proteção de acesso da prévia configurada na Vercel.

5. No painel do Asaas Sandbox, em **Integrações → Webhooks**, configure o endereço `https://<preview>/api/billing/asaas` e o mesmo token da Vercel. Use eventos de checkout e cobrança, incluindo expiração, cancelamento, confirmação, recusa e estorno. Verifique se o Asaas consegue alcançar especificamente esse endpoint. O token é checado pelo servidor em cada entrega.
6. Entre no Hub com a conta de teste, abra **Meu Perfil → Minha assinatura** e confira o teste sem cartão, checkout com cartão de teste, confirmação, renovação, recusa e cancelamento. Verifique o histórico de entregas no Asaas. O retorno do checkout sinaliza o fim da navegação. A confirmação usa a consulta à API do Asaas.

O registro `public.billing_configuration` permite configurar os dias de teste, a tolerância e o preço inicial no Supabase de testes. Uma conta autorizada pelo administrador pode ter `billing_free_access: true` no `app_metadata`. Essa indicação é exibida na assinatura e o acesso ao Hub continua seguindo a autorização existente.

Se houver falha entre a criação do checkout e o registro do identificador no Supabase, consulte o painel do Asaas Sandbox para reconciliar a tentativa antes de liberar uma nova. O sistema mantém a tentativa reservada para evitar duas contratações.

## Referências do Asaas

- [Checkout com assinatura recorrente](https://docs.asaas.com/docs/checkout-com-assinatura-recorrente)
- [Eventos de checkout](https://docs.asaas.com/docs/eventos-para-checkout)
- [Consulta de cobrança](https://docs.asaas.com/reference/retrieve-a-single-payment)
