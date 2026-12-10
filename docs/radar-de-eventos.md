# Radar de Eventos

## Primeira etapa

O catálogo começa vazio. Um administrador verifica o anúncio na fonte e publica os dados disponíveis. Envie sugestões e correções pelo Radar. Cada conta acompanha o histórico das suas contribuições. A revisão das contribuições pode ser feita no Supabase antes da publicação manual. A interface administrativa para filas, alterações e mesclagem fica para a etapa de expansão.

No Supabase de produção, abra **SQL Editor → New query**, cole o conteúdo integral de `supabase/migrations/20261210000005_event_radar.sql` e clique em **Run**. O retorno esperado é `Success. No rows returned`. Execute uma vez, antes do deploy desta etapa.

Para permitir publicação, conceda a flag administrativa somente à conta autorizada. Substitua o UUID pelo identificador encontrado em **Authentication → Users** e faça login novamente após executar.

```sql
update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || '{"radar_admin": true}'::jsonb
where id = 'UUID_DA_CONTA_ADMINISTRATIVA'::uuid;
```

A conta também precisa da autorização existente `hub_access`. As políticas SQL verificam as duas autorizações para publicar. Favoritos, pesquisas salvas e localização ficam privados. O importador verifica a origem, reaproveita compromissos compatíveis e retorna o compromisso existente após um segundo clique. Eventos cancelados e adiados ficam disponíveis para consulta.

## Serviços avaliados para as próximas etapas

- **Descoberta** por feeds RSS, calendários iCalendar, JSON ou APIs oficiais com autorização por fonte. O processamento pode usar Supabase Cron e Edge Functions. A atualização deve ser feita por fonte, com cache condicional, cursor, registros de falha e limites independentes do total de usuários. A cota depende do plano Supabase ativo e do tamanho dos feeds. A fonte deve autorizar reutilização dos campos e de eventuais imagens.
- **Pesquisa web** com uma API como Brave Search para descobrir novas fontes, após revisar preço, regras de armazenamento e redistribuição. O resultado seria pista de descoberta, com verificação na origem antes de publicação. Um teto por mês e deduplicação compartilhada limitariam o consumo.
- **Mapa** com Leaflet e um fornecedor de tiles que autorize o volume comercial projetado. Leaflet é uma biblioteca e a licença dos dados ou dos tiles vem do fornecedor. Os tiles públicos do OpenStreetMap têm política de uso e capacidade limitadas. Geocodificação de eventos e rotas podem usar fornecedor gerenciado após avaliar licenças, retenção e cotas. O primeiro estágio calcula apenas distância em linha reta para eventos com coordenadas verificadas.
- **Alertas** internos gerados em lote com base em alterações e preferências. E-mail, push e WhatsApp ficam condicionados à escolha de serviço e ao consentimento dos destinatários. Extração inicial com formatos estruturados evita custo de IA.

Referências para avaliação: [Supabase Cron](https://supabase.com/docs/guides/cron), [Supabase Pricing](https://supabase.com/pricing), [Brave Search API](https://brave.com/search/api/), [Leaflet](https://leafletjs.com/), [política de tiles do OSM](https://operations.osmfoundation.org/policies/tiles/) e [MapTiler Cloud](https://www.maptiler.com/cloud/pricing/).

### Cenários mensais para dimensionamento

Premissas: 20 feeds oficiais, duas leituras por dia durante 30 dias, cada anúncio geocodificado uma vez quando necessário, seis sessões de mapa por usuário e sem contratar serviços adicionais na primeira etapa. Os números futuros abaixo são volumes de planejamento, não cotas contratadas.

| Usuários | Leituras compartilhadas de feeds | Sessões de mapa se ativado | Chamadas de rota se cada usuário solicitar duas | Custo externo novo da primeira etapa |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 1.200 | 60 | 20 | R$ 0 |
| 100 | 1.200 | 600 | 200 | R$ 0 |
| 500 | 1.200 | 3.000 | 1.000 | R$ 0 |
| 1.000 | 1.200 | 6.000 | 2.000 | R$ 0 |

Esse valor pressupõe capacidade disponível na infraestrutura atual e exclui a assinatura existente. O custo futuro é a soma do excedente de cada franquia multiplicado pela tarifa contratada, acrescido do valor fixo do plano. Um limite piloto de 100 buscas web e 100 geocodificações por mês, compartilhado entre todos os usuários, mantém o orçamento previsível. Confirme preços e termos vigentes antes da configuração. Nenhum serviço pago foi ativado.

## Busca diária e publicação automática

O workflow **Atualizar catálogo do Radar** consulta fontes oficiais autorizadas com eventos estruturados em JSON-LD (`SportsEvent` ou `Event`), diariamente por volta de **07h23 de Brasília**. No piloto, aceita apenas anúncios no RS das três modalidades configuradas. É uma coleta de fontes selecionadas, sem uma API de busca geral. Novos anúncios elegíveis são publicados; anúncios ambíguos, fora do escopo ou sem data verificável são ignorados. Para entrar em **Eventos sugeridos**, o anúncio precisa trazer as coordenadas na fonte. O importador não estima a posição. O agendamento do GitHub pode sofrer atrasos.

1. Execute o arquivo integral `supabase/migrations/20261210000006_radar_source_import.sql` no **SQL Editor** do Supabase.
2. Crie e confirme uma conta de serviço em **Authentication → Users**. Use uma senha exclusiva e forte. Conceda somente a permissão do publicador no Radar. Substitua o UUID pelo da conta de serviço.

   ```sql
   update auth.users
   set raw_app_meta_data =
     (coalesce(raw_app_meta_data, '{}'::jsonb) - 'hub_access' - 'radar_admin')
     || '{"radar_publisher": true}'::jsonb
   where id = 'UUID_DA_CONTA_DE_SERVICO'::uuid;
   ```

3. No GitHub, em **Settings → Secrets and variables → Actions → Secrets**, guarde `RADAR_PUBLISHER_EMAIL` e `RADAR_PUBLISHER_PASSWORD`. Em **Variables**, cadastre `RADAR_SUPABASE_URL` e `RADAR_SUPABASE_PUBLISHABLE_KEY` com os mesmos valores públicos da aplicação.
4. Em **Variables**, cadastre `RADAR_SOURCES_JSON` com uma lista de páginas HTTPS oficiais que autorizem a reutilização de anúncios e publiquem eventos com JSON-LD. Cada item tem `key` (identificador fixo), `url` (página oficial) e `sport` (um de `Corrida de rua`, `Futebol de campo`, `Futsal`). Se uma página reunir esportes diferentes, cadastre apenas páginas separadas por modalidade. Use a URL final, pois o importador recusa redirecionamentos.
5. Em **Actions → Atualizar catálogo do Radar → Run workflow**, mantenha **Consultar fontes sem publicar** marcado. Confira os totais antes de executar com a opção desmarcada. A partir da configuração das fontes, as execuções agendadas publicam automaticamente.

A conta de serviço não usa chave administrativa. Ela somente chama a função de importação. O importador limita os lotes, evita duplicatas e preserva anúncios manuais. Um adiamento ou cancelamento altera somente anúncio importado anteriormente pela mesma fonte e URL. Para pausar, desative o workflow ou remova `RADAR_SOURCES_JSON`. Nenhum serviço pago é exigido. O uso do GitHub Actions depende da cota disponível no repositório.
