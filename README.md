# Facter Boilerplate - API

Backend NestJS para o ecossistema Facter.

## Stack

- NestJS 11
- TypeScript
- Prisma (ORM)
- PostgreSQL
- JWT + Passport
- class-validator

## Quick Start

```bash
# Instalar dependências
pnpm install

# Configurar ambiente
cp .env.example .env

# Rodar migrations
pnpm prisma:migrate

# Rodar em desenvolvimento
pnpm dev
```

## Scripts

```bash
pnpm dev              # Desenvolvimento (porta 3001)
pnpm build            # Build de produção
pnpm start:prod       # Rodar build
pnpm lint             # Lint
pnpm test             # Testes
pnpm prisma:migrate   # Rodar migrations
pnpm prisma:studio    # Abrir Prisma Studio
pnpm prisma:seed      # Popular banco
```

## Estrutura

```
src/
├── modules/          # Módulos NestJS
│   ├── auth/         # Autenticação
│   ├── users/        # Usuários
│   ├── companies/    # Empresas
│   └── permissions/  # RBAC
├── common/           # Compartilhado
│   ├── decorators/
│   ├── guards/
│   ├── filters/
│   └── interceptors/
└── prisma/           # Prisma service
```

## Database

```bash
# Criar migration
pnpm prisma migrate dev --name nome_da_migration

# Reset banco
pnpm prisma migrate reset

# Ver banco
pnpm prisma studio
```
