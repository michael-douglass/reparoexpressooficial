# Reparo Expresso

Plataforma estilo Uber para conectar clientes a prestadores de serviço por proximidade.

## Stack

- **Frontend:** Vite + React + TypeScript + Tailwind + Shadcn-style UI
- **Backend:** Supabase (Auth, Postgres, RLS, Storage, Realtime)
- **Monorepo:** pnpm workspaces (`apps/web`, `packages/shared`, `packages/supabase`)

## Pré-requisitos

- Node.js 20+
- pnpm 9+

## Configuração

1. Instale dependências na raiz:

```bash
pnpm install
```

2. Configure variáveis em `apps/web/.env.local`:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon
```

3. Migrations estão em `supabase/migrations/` (aplicadas via Supabase MCP).

## Desenvolvimento

```bash
pnpm dev
```

Abre em **http://localhost:3000**

## Papéis de usuário

| Papel | Rota inicial |
|-------|--------------|
| Admin | `/admin` |
| Cliente | `/cliente` |
| Prestador | `/prestador` |

## Fluxo MVP

1. **Admin** gerencia profissões/sub-serviços e aprova prestadores
2. **Prestador** completa perfil, habilidades, foto e fica online
3. **Cliente** escolhe profissão, busca por bairro/GPS e solicita prestador próximo
4. **Prestador** aceita pedido, atualiza status e conversa via chat

## Identidade visual

Dark Industrial — Electric Amber. Ver [Identidade-vizual.md](./Identidade-vizual.md).

## Estrutura

```
apps/web/          # App React
packages/shared/   # Tipos e schemas Zod
packages/supabase/ # Cliente Supabase
supabase/          # Migrations SQL
```

## Próximas fases

- App React Native (`apps/mobile`)
- Pagamentos (Mercado Pago / Stripe)
- Avaliações e push notifications
