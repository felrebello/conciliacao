
# Migração Supabase ➜ Firebase (Firestore)

Este projeto foi ajustado para usar **Firebase** em vez de **Supabase**, preservando o caminho de importação `src/lib/supabase.ts`.

## O que foi feito
- Substituí `src/lib/supabase.ts` por um **shim** que inicializa o Firebase (Firestore/Auth/Storage) e expõe funções equivalentes:
  - `listCompanies`, `upsertCompany`, `deleteCompany`
  - `listOperatorConfigs`, `upsertOperatorConfig`, `deleteOperatorConfig`
  - `getReconciliationConfig`, `upsertReconciliationConfig`
  - `listTransactions`, `upsertTransaction`, `deleteTransaction`
- Atualizei `package.json` para remover `@supabase/supabase-js` e adicionar `firebase`.
- Atualizei o `.env` removendo as variáveis do Supabase e adicionando placeholders do Firebase.
- Criei `firestore.rules` com regra simples (apenas para testes): requer autenticação para ler/escrever.

## Como configurar
1. `npm i`
2. Crie um projeto no Firebase e ative Firestore (modo Production).
3. Em **Configurações do projeto** ➜ **SDK Web**, copie as credenciais e preencha o `.env` com:
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
4. (Opcional, recomendado) Configure regras com o Firebase CLI:
   ```bash
   firebase init firestore
   firebase deploy --only firestore:rules
   ```
5. Rode o app:
   ```bash
   npm run dev
   ```

## Observações de consultas
- Filtros múltiplos + ordenação podem exigir **índices compostos** no Firestore. Se um erro de índice aparecer, siga o link gerado pelo console para criar o índice automaticamente.
- Datas: este shim assume `transaction_date` como **string ISO**; você pode converter para `Timestamp` e ajustar filtros se preferir.

## Próximos passos
- Revisar onde o código chamava diretamente APIs do Supabase (por ex. `.from('tabela').select()`); idealmente, troque esses pontos para usar as funções acima.
- Se precisar de **upload de arquivos**, use `getStorage(app)` com `uploadBytes` / `getDownloadURL`.
