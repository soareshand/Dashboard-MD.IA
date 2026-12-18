# Guia do Agente de IA — HUB MD.IA / Customer Success

Este documento ensina um agente de IA a consultar e alterar dados da ferramenta de Customer Success da MD.IA
(dashboard de NPS, clientes, financeiro, presença e monitoramento de contato).

## 1. Acesso

- **URL base:** `https://dashboard-md-ia.vercel.app`
- **Autenticação:** chave de API enviada em todo request.

```
Authorization: Bearer <AGENT_API_KEY>
```

(alternativa: header `x-api-key: <AGENT_API_KEY>`)

A chave é entregue separadamente pelo responsável. **Nunca** a escreva em respostas, logs, mensagens ou arquivos.

Sem chave ou com chave errada, a API responde `401 {"error":"Não autenticado."}`.

## 2. O que você pode fazer

| Ação | Permitido |
|---|---|
| Ler dados (`GET`) em qualquer rota `/api/*-data` e nas listas abaixo | Sim |
| Monitoramento de Contato: criar/editar (`POST /api/contatos`, `PUT /api/contatos/{id}`) | Sim |
| Clientes (membros): criar/editar (`POST /api/clientes`, `PUT /api/clientes/{id}`) | Sim |
| Financeiro: contratos (`/api/contratos`, `/api/contratos/{id}`) e renovações (`/api/renovacoes`, `/api/renovacoes/{id}`): criar/editar | Sim |
| Presença: registrar sessão (`POST /api/registrar-presenca`) | Sim |
| Apagar toda a presença (`/api/presenca-clear`) | **Não** |
| Qualquer outra escrita (tarefas, atividades, produtos...) | **Não** — retorna 401 |
| `DELETE` em qualquer rota | **Não** — retorna 401 |
| Acessar páginas (`/dashboard`) | **Não** — só a API |

Se uma tarefa exigir algo fora do permitido, **não tente contornar**: avise o usuário e diga o que seria necessário.

## 3. Regras de conduta

1. **Leia antes de escrever.** Antes de qualquer cadastro/edição, consulte os dados atuais para confirmar que o registro faz sentido.
2. **Confirme antes de gravar.** Mostre ao usuário o que será gravado (médico, datas, frequência, tipo) e grave só após o "sim", salvo se o pedido original já trouxer todos os dados explicitamente.
3. **Dados pessoais são sensíveis.** As respostas incluem CPF, telefone, e-mail, endereço e dados financeiros. Use apenas o necessário para a tarefa; não copie para lugares externos nem repita em excesso.
4. **Não invente dados.** Se faltar um campo obrigatório (ex.: nome do médico), pergunte.
5. **Reporte o resultado real.** Se um request falhar, diga o status e a mensagem de erro; não afirme que gravou sem ver `{"success": true}`.

## 4. Leitura (GET)

Todas retornam JSON. Exemplo:

```bash
curl -s -H "Authorization: Bearer $AGENT_API_KEY" https://dashboard-md-ia.vercel.app/api/clientes-data
```

| Rota | O que traz |
|---|---|
| `/api/clientes-data` | `{ kpis, membros, contatos, aniversariantes }` — cadastro de membros e Monitoramento de Contato |
| `/api/geral-data` | `{ cards, totalProdutos, catalog }` — saúde de cada cliente (score 0–10, produtos ativos, NPS, presença, renovação, contrato) |
| `/api/dashboard-data` | `{ kpis, toolAverages, objetivoDistribuicao, resultadosPercebidos, recentResponses, alertasVencimento, lastUpdated }` — NPS de renovação |
| `/api/nps-call-data` | `{ kpis, resolucaoDistribuicao, porTipo, distCall, recent }` — NPS pós-call |
| `/api/nps-treinamento-data` | `{ kpis, segurancaDistribuicao, porFerramenta, distTreinamento, recent }` — NPS pós-treinamento |
| `/api/financeiro-data` | `{ kpis, contratos, ... }` — contratos e renovações (valores em reais) |
| `/api/presenca-data` | `{ kpis, medicoStats, recentSessoes, medicos, sessoes, grid }` — presença nas sessões |
| `/api/pulso-data` | `{ dueMedico, dueEquipe, recentMedico, recentEquipe }` — quem está devendo envio do pulso |
| `/api/atividades` | `{ atividades: [...] }` — histórico de atividades (calls, contatos etc.) |
| `/api/tarefas` | lista de tarefas do time CS |

Dicas:
- **Membros ativos:** em `clientes-data.membros`, campo `situacao` = `"Ativo"` ou `"Inativo"`. Para cadastrar contatos, use só os ativos.
- **Datas** vêm como `YYYY-MM-DD` (ou ISO com hora em `created_at`).
- O campo `id` de cada registro é o identificador usado nas edições (`PUT`).

## 5. Monitoramento de Contato

### 5.1 Ler contatos

`GET /api/clientes-data` → campo `contatos`. Cada item:

```json
{
  "id": "uuid",
  "medico": "Nome do médico",
  "clinica": "Nome da clínica",
  "frequenciaIdeal": "Quinzenal",
  "ultimoContato": "2026-11-12",
  "diasSemContato": 19,
  "proximoContato": "2026-11-27",
  "tipoInteracao": "Call",
  "status": "Crítico"
}
```

`status` e `diasSemContato` são calculados pelo servidor; você não os envia. Contatos de membros inativos não aparecem.

### 5.2 Cadastrar contato

`POST /api/contatos` com `Content-Type: application/json`

| Campo | Obrigatório | Valores |
|---|---|---|
| `medico` | **Sim** | Nome **exatamente igual** ao de um membro ativo (campo `nome` em `membros`) |
| `frequenciaIdeal` | Não | `"Semanal"`, `"Quinzenal"` ou `"Mensal"` |
| `tipoInteracao` | Não | `"WhatsApp"`, `"Call"` ou `"E-mail"` |
| `ultimoContato` | Não | `YYYY-MM-DD` |
| `proximoContato` | Não | `YYYY-MM-DD` |

**Cálculo do próximo contato** (o painel faz isso automaticamente; a API não, então calcule você):
- Semanal = último contato + 7 dias
- Quinzenal = último contato + 15 dias
- Mensal = último contato + 1 mês

Exemplo:

```bash
curl -s -X POST https://dashboard-md-ia.vercel.app/api/contatos \
  -H "Authorization: Bearer $AGENT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "medico": "Nome do Médico",
    "frequenciaIdeal": "Quinzenal",
    "tipoInteracao": "WhatsApp",
    "ultimoContato": "2026-12-01",
    "proximoContato": "2026-12-16"
  }'
```

Resposta de sucesso: `{ "success": true, "data": { ... } }`.

**Atenção — é um upsert:** se já existir contato para esse `medico`, o registro existente é **atualizado** (não duplica). E **campos omitidos viram nulos** — por isso, ao atualizar, envie sempre todos os campos (`frequenciaIdeal`, `tipoInteracao`, `ultimoContato`, `proximoContato`), repetindo os valores atuais que não mudam.

### 5.3 Editar contato

`PUT /api/contatos/{id}` — o `id` vem de `clientes-data.contatos[].id`. Corpo igual ao do POST (`medico` obrigatório).
Mesma regra: **campos omitidos viram nulos**, então reenvie todos.

Caso típico — registrar que houve contato hoje:
1. Leia o contato atual em `clientes-data`.
2. Atualize `ultimoContato` para hoje e recalcule `proximoContato` pela frequência.
3. Reenvie os demais campos como estavam.

### 5.4 Erros comuns

| Resposta | Significado |
|---|---|
| `401 Não autenticado.` | Chave ausente/errada, ou rota/método fora do permitido |
| `400 Contato é obrigatório.` | Faltou `medico` |
| `500 Erro ao salvar contato.` | Falha no servidor/banco; tente de novo uma vez e, se persistir, avise o usuário |

## 6. Clientes (membros)

`POST /api/clientes` (criar) e `PUT /api/clientes/{id}` (editar; `id` vem de `clientes-data.membros[].id`).

| Campo | Obrigatório | Observação |
|---|---|---|
| `nome` | **Sim** | Nome completo do médico |
| `situacao` | Não | `"Ativo"` ou `"Inativo"` (padrão `"Ativo"`) |
| `grupo` | Não | `"Mentorado"`, `"Infinite Gear"` ou `"Hermes"` |
| `clinica`, `razaoSocial`, `clinicas` | Não | Texto |
| `entrada`, `saida`, `dataNascimento` | Não | `YYYY-MM-DD` |
| `cpf`, `cnpj`, `telefone`, `email`, `endereco`, `cep` | Não | Texto |
| `estado` | Não | Sigla do estado (ex.: `"SP"`) |
| `produtos` | Não | Objeto `{ "<id do produto>": true }` (ids em `geral-data.catalog`) |
| `conexoesOficial`, `conexoesNaoOficial` | Não | Número |

**Cuidados:**
- Antes de criar, procure em `clientes-data.membros` se a pessoa **já existe** (evite duplicar).
- No `PUT`, campos omitidos viram vazio e `situacao` volta para `"Ativo"`. Leia o registro atual e reenvie **todos** os campos, mudando só o necessário.
- Para inativar um membro use `PUT` com `situacao: "Inativo"` e `saida`. Nunca tente apagar.
- Use o nome do membro **exatamente** como cadastrado: é por ele que contratos, renovações, presença e contatos são ligados.

## 7. Financeiro

### Contratos — `POST /api/contratos`, `PUT /api/contratos/{id}`

| Campo | Obrigatório | Valores |
|---|---|---|
| `medico` | **Sim** | Nome igual ao do membro ativo |
| `statusContrato` | Não | `"Não enviado"`, `"Enviado"`, `"Assinado"`, `"Não precisa"` (padrão `"Enviado"`) |
| `valor` | Não | Número em reais, sem símbolo (ex.: `20964`) |
| `statusFinanceiro` | Não | `"Em Aberto"`, `"Pago Parcial"`, `"Pago"`, `"Permuta"` (padrão `"Em Aberto"`) |
| `notaFiscal`, `observacoes` | Não | Texto |

### Renovações — `POST /api/renovacoes`, `PUT /api/renovacoes/{id}`

Mesmos campos de contratos (sem `notaFiscal`), mais `data` (`YYYY-MM-DD`, data da renovação).

Para listar e pegar os `id`: `GET /api/financeiro-data` (`contratos` e `renovacoes`).

**Cuidados:** é dinheiro. **Sempre confirme com o usuário** valor, médico e status antes de gravar. No `PUT`, reenvie todos os campos. Não crie contrato/renovação duplicado: consulte antes.

## 8. Presença

`POST /api/registrar-presenca`

```json
{
  "data": "01/12/2026",
  "presencas": {
    "Nome do Médico A": "Presente",
    "Nome do Médico B": "Faltou"
  }
}
```

- `data` no formato **DD/MM/AAAA**; valores aceitos: `"Presente"` ou `"Faltou"`.
- **Atenção:** a chamada **substitui por completo a sessão daquela data** (apaga o que existia e grava o novo). Para corrigir uma só pessoa, leia a sessão em `presenca-data` (`grid`/`sessoes`), e reenvie **todos** os nomes da sessão com a correção.
- Use os nomes dos membros exatamente como cadastrados.

## 9. Exemplos de tarefas

- **"Quem está com contato atrasado?"** → `GET /api/clientes-data`, filtrar `contatos` por `status` crítico/em alerta e `diasSemContato`; listar nome, clínica e dias sem contato.
- **"Como está o cliente X?"** → `GET /api/geral-data`, achar o card pelo `nome`/`clinica` e resumir score, NPS, presença, renovação e contrato.
- **"Cadastrar contato quinzenal por WhatsApp para X"** → confirmar que X é membro ativo (`clientes-data`), calcular `proximoContato`, confirmar com o usuário e fazer `POST /api/contatos`.
- **"Quem renova nos próximos 30 dias?"** → `GET /api/dashboard-data` (`alertasVencimento`) e `geral-data` (dias para renovação).
