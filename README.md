# Sistema de Conciliação Financeira

Sistema completo para conciliação automática de transações financeiras com suporte a múltiplas fontes de dados.

## 🚀 Como Começar

### Pré-requisitos
- Node.js 18+ instalado
- Conta Supabase (gratuita)

### Passo 1: Configurar o Banco de Dados

1. **Acesse seu projeto Supabase**
   - Abra [https://0ec90b57d6e95fcbda19832f.supabase.co](https://0ec90b57d6e95fcbda19832f.supabase.co)
   - Faça login com suas credenciais

2. **Execute o script de setup**
   - No dashboard do Supabase, vá em **SQL Editor**
   - Abra o arquivo `setup-db.sql` na raiz deste projeto
   - Copie todo o conteúdo
   - Cole no SQL Editor e clique em **Run**
   - Aguarde a confirmação de sucesso

3. **Verifique as tabelas**
   - Vá em **Table Editor** no Supabase
   - Você deve ver 6 tabelas criadas: `companies`, `operator_configs`, `reconciliation_configs`, `upload_batches`, `transactions`, `reconciliation_groups`

### Passo 2: Iniciar a Aplicação

1. **Instalar dependências**
   ```bash
   npm install
   ```

2. **Iniciar o servidor de desenvolvimento**
   ```bash
   npm run dev
   ```

3. **Acessar a aplicação**
   - Abra seu navegador em `http://localhost:5173`
   - Se você configurou o banco corretamente, verá a tela inicial do sistema
   - Clique em **Inicializar Sistema** para criar a empresa padrão

### Passo 3: Configurar (Opcional)

Antes de fazer o upload de transações, você pode:
1. Ir na aba **Configurações**
2. Adicionar configurações de operadoras (Stone, Cielo, etc)
3. Definir taxas esperadas por forma de pagamento
4. Ajustar tolerância para dinheiro (padrão: 2%)

## 📁 Estrutura do Projeto

```
├── src/
│   ├── components/           # Componentes React
│   │   ├── ConfigPanel.tsx   # Painel de configurações
│   │   ├── Dashboard.tsx     # Dashboard com KPIs
│   │   ├── FileUpload.tsx    # Upload de arquivos
│   │   └── TransactionsTable.tsx  # Tabela de transações
│   ├── utils/               # Utilitários
│   │   ├── fileParser.ts    # Parser de CSV
│   │   ├── reconciliation.ts # Lógica de conciliação
│   │   └── export.ts        # Exportação CSV/PDF
│   ├── lib/
│   │   └── supabase.ts      # Cliente Supabase
│   └── App.tsx              # Componente principal
├── setup-db.sql             # Script de setup do banco
├── exemplo-transacoes.csv   # Arquivo de exemplo
└── INSTRUCOES.md            # Documentação detalhada
```

## 🔧 Solução de Problemas

### "Nada aparece no preview"

Se você está vendo uma tela em branco ou loading infinito:

1. **Verifique a conexão com Supabase**
   - Certifique-se de ter executado o `setup-db.sql` no SQL Editor
   - Verifique se as variáveis no `.env` estão corretas

2. **Verifique as políticas RLS**
   - O script `setup-db.sql` atualizado inclui políticas permissivas para acesso anônimo
   - Se você executou o script antigo, execute o novo para corrigir as políticas

3. **Limpe o cache do navegador**
   - Pressione `Ctrl+Shift+R` (ou `Cmd+Shift+R` no Mac)
   - Ou abra em aba anônima

4. **Veja os erros no console**
   - Pressione `F12` para abrir o Developer Tools
   - Vá na aba **Console**
   - Se houver erros de banco, a aplicação agora os exibirá na tela

### "Erro de conexão com o banco"

A aplicação agora exibe mensagens de erro claras na tela. Se você vir este erro:
- Verifique se executou o `setup-db.sql` completo
- Confirme que as tabelas foram criadas no Supabase
- Tente clicar em **Tentar Novamente**

## 📊 Como Usar

### 1. Upload de Arquivos
- Arraste arquivos CSV para a área de upload
- Selecione o tipo de fonte (Caixa, POS, Extrato)
- Clique em **Processar Arquivos**
- Aguarde a importação e conciliação automática

### 2. Visualizar Resultados
- Acesse a aba **Dashboard** para ver KPIs
- Use filtros por data e status
- Veja detalhes na tabela de transações

### 3. Exportar Relatórios
- Na tabela, clique em **Exportar CSV** ou **Exportar PDF**
- O arquivo será baixado automaticamente

## 🎯 Funcionalidades

- ✅ Upload múltiplo de arquivos CSV
- ✅ Conciliação automática de transações
- ✅ Suporte a Cartão, PIX e Dinheiro
- ✅ Dashboard com KPIs em tempo real
- ✅ Configuração de taxas por operadora
- ✅ Exportação para CSV e PDF
- ✅ Tratamento de erros com mensagens claras
- ✅ Interface responsiva e moderna

## 📋 Formato dos Arquivos CSV

Veja o arquivo `exemplo-transacoes.csv` para referência.

Colunas suportadas:
```csv
data,hora,valor_bruto,taxa,valor_liquido,forma,bandeira,nsu,autorizacao,operadora,caixa,descricao,txid
```

O sistema reconhece variações nos nomes das colunas automaticamente.

## 🛠️ Scripts Disponíveis

- `npm run dev` - Inicia servidor de desenvolvimento
- `npm run build` - Compila para produção
- `npm run preview` - Preview da build de produção
- `npm run lint` - Executa linter
- `npm run typecheck` - Verifica tipos TypeScript

## 📚 Documentação Completa

Para documentação detalhada sobre regras de conciliação, estrutura do banco e casos de uso, veja o arquivo `INSTRUCOES.md`.

## 🔒 Segurança

- Row Level Security (RLS) habilitado
- Políticas configuradas para acesso anônimo (ideal para uso interno)
- Em produção, considere adicionar autenticação de usuários

## 🚀 Deploy

Para fazer deploy em produção:

1. **Build**
   ```bash
   npm run build
   ```

2. **Deploy**
   - Hospede a pasta `dist/` em qualquer serviço (Vercel, Netlify, etc)
   - Configure as variáveis de ambiente do Supabase

## 📞 Suporte

Se encontrar problemas:
1. Verifique os passos de setup acima
2. Consulte o arquivo `INSTRUCOES.md`
3. Veja os logs no console do navegador (F12)
