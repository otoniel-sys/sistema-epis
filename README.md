# 🛡️ SafeGuard EPI - Sistema de Gestão e Controle de EPIs & Uniformes

[![Next.js](https://img.shields.io/badge/Next.js-16.3.3-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2.8-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma-5.22.0-2D3748?style=for-the-badge&logo=prisma)](https://www.prisma.io/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Supabase-336791?style=for-the-badge&logo=postgresql)](https://supabase.com/)
[![Apache ECharts](https://img.shields.io/badge/ECharts-6.1.0-AA344D?style=for-the-badge&logo=apacheecharts)](https://echarts.apache.org/)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

> Sistema corporativo Full-Stack desenvolvido para solucionar desafios críticos de **Saúde e Segurança do Trabalho (SST)** e conformidade com a **Norma Regulamentadora NR-6**, garantindo rastreabilidade completa na entrega, devolução e controle de vida útil de Equipamentos de Proteção Individual (EPIs) e uniformes.

---

## 🎯 Problema de Negócio & Solução

Nas operações industriais e logísticas, o controle manual de EPIs (planilhas ou fichas de papel) acarreta graves riscos:
- **Passivos trabalhistas** decorrentes da falta de comprovação de entrega ou uso de equipamentos vencidos.
- **Ruptura de estoque** em itens críticos de segurança que paralisam a operação.
- **Custos ocultos** gerados por reposições desnecessárias ou falta de controle de devoluções.

O **SafeGuard EPI** digitaliza todo esse ciclo com uma interface moderna, ágil e focada na experiência do usuário, fornecendo indicadores em tempo real para tomada de decisão e auditoria trabalhista.

---

## ✨ Principais Funcionalidades

### 📊 1. Dashboard Executivo em Tempo Real
- **Métricas Chave (KPIs)**: Total de EPIs em circulação, alertas de estoque crítico, colaboradores ativos e investimentos realizados.
- **Gráficos Interativos (Apache ECharts)**: Distribuição volumétrica por categoria (EPI vs. Uniforme) e comparativo de estoque atual vs. estoque ideal.

### ⏰ 2. Central Preventiva de Alertas de Vencimento
- **Abas Inteligentes por Janela Temporal**: Visualização segmentada em *Vencidos*, *Próximos 7 dias*, *Próximos 30 dias* e *Próximos 60 dias*.
- **Contagem Regressiva Visual**: Identificação imediata da urgência de reposição com badges de status e busca rápida por colaborador ou equipamento.

### 📦 3. Gestão de Estoque & Movimentações
- Cadastro completo de equipamentos com **Número do CA (Certificado de Aprovação)**, vida útil estimada em meses, valor unitário e critérios de descarte.
- Registro de entradas (compras/reposições) com cálculo de saldo e atualização automática em tempo real.
- Filtros dinâmicos por categoria e status de criticidade de estoque.

### 👥 4. Ficha Digital do Colaborador
- Histórico completo e detalhado de todas as entregas já realizadas para cada funcionário.
- Rastreamento de status de cada item: **Ativo**, **Devolvido** ou **Substituído**.
- Termo de entrega digital e histórico auditável para compliance trabalhista.

### 🔄 5. Fluxo de Devolução com Conciliação
- Modal intuitivo (via React Portals) para devolução de itens com justificativa documentada (desgaste, término de contrato, troca periódica).
- Recomposição automática do saldo de estoque com garantia de concorrência no banco de dados.

### 📈 6. Relatórios Mensais de Auditoria
- Visualização cronológica de movimentações (entradas, saídas e devoluções) filtradas por mês e ano.
- Consolidação financeira dos valores investidos em equipamentos no período.

### 🎨 7. Design System Dark Glassmorphism
- Interface desenvolvida com foco em ergonomia visual, microinterações fluidas e alto contraste, sem dependências pesadas de bibliotecas CSS genéricas.

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologia | Destaque / Propósito |
| :--- | :--- | :--- |
| **Framework Full-Stack** | Next.js 16 (App Router) | Server Components e Server Actions de alta performance |
| **Biblioteca de UI** | React 19 | Arquitetura moderna de componentes reativos e Portals |
| **Linguagem** | TypeScript 5 | Tipagem estática rigorosa de ponta a ponta |
| **ORM & Modelagem** | Prisma ORM 5 | Type-safe queries, migrações e seed automatizado |
| **Banco de Dados** | PostgreSQL (Supabase) | Conexões com transaction pooling via PgBouncer |
| **Visualização de Dados**| Apache ECharts | Gráficos responsivos, performáticos e interativos |
| **Ícones** | Lucide React | Pacote moderno de iconografia vetorial |
| **Estilização** | CSS Puro (CSS Modules & Tokens)| Glassmorphism, temas HSL dinâmicos e zero overhead de runtime |

---

## 🗄️ Modelo de Dados

O modelo relacional do projeto garante total integridade referencial:

```mermaid
erDiagram
    EMPLOYEE ||--o{ ASSIGNMENT : "possui"
    EQUIPMENT ||--o{ ASSIGNMENT : "entregue em"
    EQUIPMENT ||--o{ STOCK_TRANSACTION : "movimenta"

    EMPLOYEE {
        string id PK
        string name
        string role
        string department
        boolean isActive
        datetime createdAt
    }

    EQUIPMENT {
        string id PK
        string description
        string ca "Certificado de Aprovação"
        string type "EPI ou UNIFORME"
        int idealStock
        int currentStock
        float unitValue
        int lifespanMonths
        string replacementCriteria
        boolean isActive
    }

    ASSIGNMENT {
        string id PK
        string employeeId FK
        string equipmentId FK
        datetime assignedDate
        datetime expirationDate
        string status "ACTIVE, RETURNED, REPLACED"
        datetime returnDate
        string returnReason
        string notes
    }

    STOCK_TRANSACTION {
        string id PK
        string equipmentId FK
        int quantity
        float unitValue
        string type "ENTRADA, AJUSTE"
        datetime date
    }
```

---

## 🚀 Como Executar o Projeto Localmente

### 1. Pré-requisitos
- [Node.js](https://nodejs.org/) versão 18.17 ou superior
- Gerenciador de pacotes `npm`, `yarn` ou `pnpm`
- Instância do PostgreSQL (local ou em nuvem via [Supabase](https://supabase.com/))

### 2. Clonar o Repositório
```bash
git clone https://github.com/otoniel-sys/sistema-epis.git
cd sistema-epis
```

### 3. Instalar Dependências
```bash
npm install
```

### 4. Configurar as Variáveis de Ambiente
Copie o arquivo de exemplo e preencha as variáveis de conexão com o banco:
```bash
cp .env.example .env
```

Edite o arquivo `.env`:
```env
# Pooler de transações (porta 6543)
DATABASE_URL="postgresql://usuario:senha@host:6543/postgres?pgbouncer=true"

# Conexão direta para migrações (porta 5432)
DIRECT_URL="postgresql://usuario:senha@host:5432/postgres"
```

### 5. Sincronizar o Banco de Dados & Popular Dados Iniciais
```bash
# Executa as migrações no banco de dados
npx prisma db push

# Popula o banco com dados de teste (colaboradores e EPIs de demonstração)
node prisma/seed.js
```

### 6. Executar o Servidor de Desenvolvimento
```bash
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000) no seu navegador para acessar a aplicação.

---

## 📁 Estrutura do Projeto

```
sistema-epis/
├── prisma/
│   ├── schema.prisma         # Definição das entidades e conexões de banco
│   └── seed.js               # Script para população inicial de dados de teste
├── public/                   # Recursos estáticos e ícones
├── src/
│   ├── app/
│   │   ├── actions.ts        # Server Actions (mutações, baixas, devoluções)
│   │   ├── globals.css       # Design System, variáveis CSS e tema Dark Glass
│   │   ├── layout.tsx        # Shell da aplicação (Sidebar + Topbar + Content)
│   │   ├── page.tsx          # Dashboard analítico principal
│   │   ├── assignments/      # Gestão de entregas e atribuição de EPIs
│   │   ├── employees/        # Cadastro e prontuário individual de colaboradores
│   │   ├── inventory/        # Catálogo, entradas de estoque e controle de CAs
│   │   └── reports/          # Relatórios e auditoria mensal de movimentações
│   ├── components/           # Componentes reativos (DashboardCharts, Modais, Alertas)
│   └── lib/
│       └── prisma.ts         # Singleton do Prisma Client
├── .env.example              # Template seguro de variáveis de ambiente
├── package.json              # Dependências e scripts de automação
└── tsconfig.json             # Configuração estrita do TypeScript
```

---

## 🔒 Segurança & Boas Práticas Adotadas

- **Proteção de Credenciais**: Nenhuma chave secreta ou credencial de banco comitada no controle de versão (`.gitignore` auditado e `.env.example` sanitizado).
- **Prevenção de Injeção SQL**: Utilização exclusiva do Prisma ORM com queries parametrizadas por padrão.
- **Operações Seguras com Server Actions**: Mutações de estoque e atribuições validadas diretamente no servidor, garantindo concorrência e integridade referencial.
- **Arquitetura Desacoplada**: Separação clara entre camada de apresentação, lógica de negócios e persistência.

---

## 👨‍💻 Autor

Desenvolvido por **Otoniel Fraga**.

- **GitHub**: [@otoniel-sys](https://github.com/otoniel-sys)
- **LinkedIn**: [Otoniel Fraga](https://linkedin.com) *(atualize com o link do seu perfil)*
- **Email**: otonielsbf@gmail.com

---

## 📄 Licença

Este projeto está sob a licença [MIT](LICENSE) — sinta-se livre para utilizar, modificar e contribuir!
