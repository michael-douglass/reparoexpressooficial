---
name: PRD Reparo Expresso
overview: PRD e plano de implementação por fases do Reparo Expresso — marketplace estilo Uber para prestadores de serviço, com MVP enxuto (auth, catálogo, perfis, proximidade, solicitação e chat), banco Supabase reconstruído do zero, frontend web React/TypeScript com identidade Dark Industrial e base preparada para React Native.
todos:
  - id: phase-0-scaffold
    content: Criar monorepo pnpm (apps/web + packages/shared + packages/supabase), Tailwind, identidade visual e logos
    status: completed
  - id: phase-1-database
    content: "Recriar banco MVP via MCP Supabase: migrations, RLS, seeds de catálogo, bucket avatars, types TS"
    status: completed
  - id: phase-2-auth
    content: Implementar Auth Supabase, guards por role (admin/provider/client) e layouts base
    status: completed
  - id: phase-3-admin
    content: "Painel admin: CRUD profissões/sub-serviços e aprovação de prestadores"
    status: completed
  - id: phase-4-provider
    content: "Área prestador: perfil com foto, habilidades, geolocalização e toggle online"
    status: completed
  - id: phase-5-client-search
    content: Busca cliente por bairro/GPS com RPC find_nearby_providers e UI de resultados
    status: completed
  - id: phase-6-orders-chat
    content: Fluxo de pedidos (solicitar/aceitar/status) + chat realtime
    status: completed
  - id: phase-7-qa
    content: QA dos 3 papéis, responsividade mobile-web e README de setup
    status: completed
isProject: false
---

# PRD — Reparo Expresso

## 1. Visão do produto

**Reparo Expresso** é uma plataforma que conecta **clientes** que precisam de um serviço com **prestadores** disponíveis perto deles — no mesmo espírito do Uber: o cliente vê quem está mais próximo e solicita o profissional ideal.

**Problema:** encontrar encanador, eletricista, borracheiro ou guincho de confiança, rápido, perto de casa.

**Solução:** cadastro de prestadores por profissão e sub-serviços, busca por bairro ou GPS, solicitação em tempo real e acompanhamento do pedido.

**Público inicial:** moradores de cidades onde a plataforma estiver ativa; prestadores autônomos e pequenas empresas de serviço.

---

## 2. Objetivos do MVP (Fase 1 — Opção A)

| Objetivo | Critério de sucesso |
|----------|-------------------|
| Autenticação por papel | Admin, prestador e cliente entram e veem áreas diferentes |
| Catálogo administrável | Admin cadastra profissões e sub-serviços (ex.: Elétrica → chuveiro, lâmpada) |
| Perfil de prestador | Foto, profissão, sub-serviços, localização e status online |
| Busca do cliente | Por bairro digitado **ou** GPS; lista ordenada por distância |
| Fluxo de pedido | Cliente solicita → prestador aceita/recusa → status atualiza |
| Chat básico | Mensagens ligadas ao pedido ativo |

**Fora do MVP (fases futuras):** pagamentos, carteira, cupons, cashback, gamificação, fechamento quinzenal, app nativo publicado nas lojas.

---

## 3. Personas e papéis

```mermaid
flowchart TB
  subgraph users [Usuarios]
    Admin[Administrador]
    Provider[Prestador]
    Client[Cliente]
  end
  subgraph platform [Plataforma]
    Auth[Supabase Auth]
    Catalog[Catalogo de Servicos]
    Match[Busca por Proximidade]
    Orders[Pedidos de Servico]
    Chat[Chat do Pedido]
  end
  Admin --> Catalog
  Admin --> Auth
  Provider --> Catalog
  Provider --> Orders
  Client --> Match
  Client --> Orders
  Client --> Chat
  Provider --> Chat
```

### 3.1 Administrador
- **Quem:** equipe Reparo Expresso (conta inicial: `selvomichael@gmail.com` com role `admin` — credencial já existente no Supabase Auth; **não repetir senha no código ou documentação**).
- **Pode:** gerenciar profissões, sub-serviços, aprovar/bloquear prestadores, ver pedidos, configurar cidades/bairros atendidos.

### 3.2 Prestador de serviço
- **Cadastro:** nome, telefone, foto, CPF (opcional no MVP), endereço base, coordenadas (lat/lng).
- **Habilidades:** uma ou mais profissões + sub-serviços que executa.
- **Operação:** toggle "online/offline", receber solicitações, aceitar/recusar, atualizar status (a caminho, em execução, concluído).

### 3.3 Cliente
- **Cadastro:** nome, telefone, foto opcional.
- **Localização:** bairro/cidade digitados **ou** permissão de GPS do navegador.
- **Ação:** buscar prestadores, filtrar por profissão/sub-serviço, solicitar o mais próximo ou escolher da lista.

---

## 4. Catálogo de serviços (pré-cadastro MVP)

Estrutura em **2 níveis**: **Profissão (grupo)** → **Sub-serviços (itens)**.

### Grupo: Casa e Reforma
| Profissão | Sub-serviços |
|-----------|--------------|
| Encanador / Hidráulica | Vazamento, troca de torneira, desentupimento, caixa d'água, chuveiro |
| Eletricista | Lâmpada, chuveiro elétrico, tomada/interruptor, quadro de luz, instalação predial |
| Pedreiro / Alvenaria | Reboco, assentamento de piso, pequenos reparos, muro/mureta |
| Pintor | Pintura interna, externa, textura |
| Marceneiro | Móvel planejado, conserto de móvel, portas |
| Serralheiro | Portão, grade, fechadura/cadeado |
| Ar condicionado | Instalação, limpeza, recarga de gás |
| Limpeza / Faxina | Residencial, pós-obra, caixa d'água |
| Reparo geral | Pequenos consertos diversos |

### Grupo: Veículo e Auto socorro
| Profissão | Sub-serviços |
|-----------|--------------|
| Borracheiro | Troca de pneu, conserto de pneu, calibragem |
| Guincho / Reboque | Pane seca, reboque curto/longo, socorro na via |
| Mecânico leve | Bateria, partida auxiliar, diagnóstico inicial |
| Chaveiro automotivo | Abertura de veículo, chave codificada (sob consulta) |

### Grupo: Outros
| Profissão | Sub-serviços |
|-----------|--------------|
| Chaveiro residencial | Fechadura, cópia de chave, troca de segredo |
| Montador | TV, móveis, eletrodomésticos |
| Jardineiro | Corte de grama, poda, paisagismo básico |

> No admin, cada profissão terá: nome, ícone Lucide, descrição ("o que este profissional faz"), grupo, ordem de exibição e lista editável de sub-serviços.

---

## 5. Jornadas principais

### 5.1 Cliente solicita serviço (fluxo Uber-like)

```mermaid
sequenceDiagram
  participant C as Cliente
  participant App as App Web
  participant DB as Supabase
  participant P as Prestador

  C->>App: Escolhe profissao e sub-servico
  C->>App: Informa bairro ou usa GPS
  App->>DB: Busca prestadores online aprovados
  DB-->>App: Lista ordenada por distancia
  C->>App: Solicita prestador escolhido
  App->>DB: Cria pedido status aguardando
  DB-->>P: Notificacao realtime
  P->>App: Aceita ou recusa
  App->>DB: Atualiza status
  DB-->>C: Notificacao status
  C->>App: Acompanha pedido e chat
```

**Regras de matching (MVP):**
- Prestador deve estar `is_online = true`, `is_approved = true`, não bloqueado.
- Deve atender a profissão/sub-serviço solicitado.
- Ordenação: distância Haversine (lat/lng) — fallback por bairro/cidade se GPS indisponível.
- Raio padrão configurável pelo admin (ex.: 15 km).

### 5.2 Prestador se cadastra
1. Registro (email/senha ou magic link).
2. Preenche perfil + upload de foto (Storage Supabase).
3. Seleciona profissões e sub-serviços.
4. Informa endereço base (geocoding → lat/lng).
5. Aguarda aprovação do admin (`is_approved`).
6. Após aprovado, pode ficar online e receber pedidos.

### 5.3 Admin gerencia plataforma
- CRUD de grupos, profissões e sub-serviços.
- Fila de prestadores pendentes (aprovar/rejeitar com motivo).
- Visão de pedidos ativos e histórico.
- Cadastro de cidades/bairros atendidos (opcional no MVP, recomendado).

---

## 6. Status do pedido (MVP)

| Status | Quem altera | Cor na UI (identidade) |
|--------|-------------|------------------------|
| `aguardando` | sistema | Âmbar |
| `aceito` | prestador | Azul céu |
| `a_caminho` | prestador | Laranja |
| `em_andamento` | prestador | Âmbar primary |
| `concluido` | prestador | Verde |
| `cancelado` | cliente/prestador/admin | Vermelho |

---

## 7. Arquitetura técnica

### 7.1 Stack
| Camada | Tecnologia |
|--------|------------|
| Web (Fase 1) | Vite + React 18 + TypeScript |
| Mobile (Fase 3+) | React Native (Expo) — **mesmos tipos e hooks compartilhados** |
| UI | Shadcn UI + Radix + Tailwind |
| Backend | Supabase (Auth, Postgres, RLS, Storage, Realtime) |
| Validação | Zod |
| Ícones | Lucide React |
| Animação | Framer Motion |
| Package manager | pnpm |
| Dev server | porta **3000** |

### 7.2 Monorepo proposto (preparado para React Native)

```
reparo-expresso/
├── apps/
│   └── web/                    # Vite React (MVP)
│   └── mobile/                 # React Native (fase futura)
├── packages/
│   ├── shared/                 # tipos, schemas zod, constantes
│   ├── supabase/               # client, queries, hooks
│   └── ui-tokens/              # cores, tipografia (web usa Tailwind)
├── supabase/
│   ├── migrations/
│   └── functions/              # Edge Functions sensíveis
├── public/
│   ├── logo-titulo.png         # logo com título (transparente)
│   └── logo-re-transparente.png # só escudo RE
└── Identidade-vizual.md
```

**Logos:** copiar de `Arquitetura do sistema/logo com titulo fundo transparente.png` → `public/logo-titulo.png` e `logo com fundo transparente.png` → `public/logo-re-transparente.png`.

### 7.3 Identidade visual ([Identidade-vizual.md](Identidade-vizual.md))

- **Conceito:** Dark Industrial — Electric Amber
- **Primary:** `#FBBF24` (âmbar) em fundo `#0E1117`
- **Fontes:** Bebas Neue (títulos) + DM Sans (corpo)
- **Efeitos:** `circuit-bg`, cards escuros com borda âmbar no hover
- **Regra:** sem emojis na UI; ícones Lucide stroke 2.25
- **Login/Splash:** logo com título + glow âmbar sutil

---

## 8. Modelo de dados (banco novo — MVP enxuto)

> **Decisão:** apagar schema atual e recriar apenas o necessário via migrations no MCP Supabase Reparo Expresso.

### 8.1 Tabelas core

```mermaid
erDiagram
  profiles ||--o| providers : "user_id"
  profiles ||--o| clients : "user_id"
  service_groups ||--|{ professions : "group_id"
  professions ||--|{ sub_services : "profession_id"
  providers ||--|{ provider_professions : "provider_id"
  provider_professions }o--|| professions : "profession_id"
  providers ||--|{ provider_sub_services : "provider_id"
  provider_sub_services }o--|| sub_services : "sub_service_id"
  clients ||--|{ service_requests : "client_id"
  providers ||--o{ service_requests : "provider_id"
  service_requests ||--|{ chat_messages : "request_id"
  professions }o--|| service_groups : "group_id"
```

| Tabela | Propósito |
|--------|-----------|
| `profiles` | Extensão de `auth.users`: email, nome, avatar, role (`admin`/`provider`/`client`) |
| `service_groups` | Casa, Veículo, Outros |
| `professions` | Encanador, Eletricista, Borracheiro… |
| `sub_services` | Chuveiro, lâmpada, troca de pneu… |
| `providers` | Dados do prestador, lat/lng, is_online, is_approved |
| `provider_professions` | N:N prestador ↔ profissão |
| `provider_sub_services` | N:N prestador ↔ sub-serviço |
| `clients` | Dados do cliente, endereços salvos (jsonb) |
| `service_requests` | Pedido com status, localização cliente, profissão/sub-serviço |
| `chat_messages` | Mensagens por pedido |
| `cities` / `neighborhoods` | Cobertura geográfica (admin) |

### 8.2 Funções SQL essenciais
- `find_nearby_providers(lat, lng, profession_id, radius_km)` — retorna prestadores ordenados por distância.
- Trigger `on_auth_user_created` — cria `profiles` com role padrão `client`.
- RPC/Edge Function para operações sensíveis (aprovar prestador, alterar role).

### 8.3 Segurança (RLS)
- **Admin:** policies com `profiles.role = 'admin'`.
- **Prestador:** edita só seu `providers`; vê pedidos direcionados a ele.
- **Cliente:** vê prestadores aprovados (campos públicos); edita só seus pedidos.
- **Storage:** bucket `avatars` — usuário só faz upload na própria pasta; leitura pública de avatares aprovados.

### 8.4 Seed inicial (migration)
- Grupos, profissões e sub-serviços da seção 4.
- Conta admin com role `admin` (via Auth + update em `profiles`).
- 2–3 prestadores fictícios para teste de proximidade (opcional, ambiente dev).

---

## 9. Telas do MVP

### Público / Auth
- Splash com logo título
- Login / Registro (escolha: "Sou cliente" ou "Sou prestador")
- Recuperação de senha

### Cliente
- **Home:** campo de busca + botão "Usar minha localização"
- **Catálogo:** grupos → profissões → sub-serviços (cards estilo `OfferedServiceCard`)
- **Resultados:** lista/mapa simplificado de prestadores por distância (foto, nota, profissão, km)
- **Solicitar:** descrever problema, confirmar endereço, enviar pedido
- **Pedido ativo:** timeline de status + chat
- **Perfil:** dados pessoais, endereços salvos

### Prestador
- **Dashboard:** toggle online/offline, pedidos pendentes
- **Perfil:** foto, bio, profissões/sub-serviços, endereço base
- **Pedido:** aceitar/recusar, mudar status, chat
- **Histórico:** pedidos concluídos

### Admin
- **Dashboard:** KPIs básicos (prestadores pendentes, pedidos hoje)
- **Profissões:** CRUD grupos, profissões, sub-serviços
- **Prestadores:** fila de aprovação, bloqueio
- **Pedidos:** listagem e detalhe
- **Cobertura:** cidades/bairros (opcional MVP)

---

## 10. APIs e integrações

| Integração | MVP | Fase 2+ |
|------------|-----|---------|
| Supabase Auth | Sim | — |
| Supabase Realtime (pedidos + chat) | Sim | — |
| Geolocation (browser API) | Sim | GPS nativo no RN |
| Geocoding (Nominatim ou Google) | Sim (endereço → lat/lng) | — |
| Mercado Pago / Stripe (MCPs disponíveis) | Não | Sim |
| Push notifications | Não | Sim (FCM + RN) |

**Edge Functions MVP:**
- `geocode-address` — converte bairro/endereço em coordenadas (evita expor API keys no client).
- `approve-provider` — só admin altera `is_approved`.

---

## 11. Plano de implementação por fases

### Fase 0 — Fundação (semana 1)
- Scaffold monorepo pnpm (`apps/web`, `packages/shared`, `packages/supabase`)
- Configurar Tailwind + tokens de [Identidade-vizual.md](Identidade-vizual.md) em `src/index.css`
- Copiar logos para `public/`
- `.env.local` com URL e anon key do Supabase (MCP `get_project_url` + `get_publishable_api_key`)

### Fase 1 — Banco limpo (semana 1)
- Migration: drop/recriar schema MVP (via MCP `apply_migration`)
- RLS + seeds de catálogo + admin role
- Storage bucket `avatars`
- Gerar types TypeScript (`generate_typescript_types`)

### Fase 2 — Auth e layouts (semana 2)
- Login/registro com redirect por role
- Layouts: `AdminLayout`, `ClientLayout`, `ProviderLayout`
- Guards de rota por papel
- Componentes base: `BrandTitleLogo`, botões, cards, busca

### Fase 3 — Admin catálogo (semana 2–3)
- CRUD profissões e sub-serviços
- Aprovação de prestadores

### Fase 4 — Perfil prestador (semana 3)
- Formulário completo + upload foto
- Seleção de habilidades (profissão/sub-serviço)
- Toggle online/offline

### Fase 5 — Busca cliente + proximidade (semana 4)
- Geolocation + geocoding
- RPC `find_nearby_providers`
- UI de resultados ordenados por distância

### Fase 6 — Pedidos e chat (semana 4–5)
- Criar solicitação, aceitar/recusar
- Timeline de status
- Chat realtime por pedido

### Fase 7 — QA e polish (semana 5)
- Testes manuais dos 3 papéis
- Ajustes de acessibilidade e responsividade mobile-web
- Documentar README de setup

### Fase 8+ (futuro)
- React Native app (`apps/mobile`) reutilizando `packages/shared` e `packages/supabase`
- Pagamentos, avaliações, notificações push

---

## 12. Métricas de sucesso (MVP)

- Tempo médio para cliente encontrar prestador online: **< 30 segundos**
- Taxa de pedidos aceitos: **> 60%** (com prestadores seed/dev)
- Cadastro de prestador completo em **< 5 minutos**
- Zero credenciais secretas no frontend

---

## 13. Riscos e mitigações

| Risco | Mitigação |
|-------|-----------|
| Poucos prestadores no lançamento | Seed dev + admin cadastra prestadores manualmente |
| GPS impreciso | Fallback bairro/cidade + geocoding |
| Senha admin exposta em chat | Nunca commitar; usar variáveis de ambiente |
| Schema antigo conflitando | Banco recriado do zero conforme decisão do projeto |
| UI genérica | Seguir skill frontend-design + identidade âmbar/escuro |

---

## 14. Definição de pronto (MVP)

- [ ] Admin loga e gerencia catálogo completo da seção 4
- [ ] Prestador cadastra perfil com foto e habilidades; admin aprova
- [ ] Cliente busca por GPS ou bairro e vê prestadores ordenados por distância
- [ ] Cliente solicita serviço; prestador aceita e atualiza status até concluído
- [ ] Chat funciona no pedido ativo
- [ ] Identidade visual aplicada (logo, cores, fontes, dark mode)
- [ ] RLS ativo em todas as tabelas
- [ ] `pnpm dev` sobe na porta 3000 sem erros TypeScript
