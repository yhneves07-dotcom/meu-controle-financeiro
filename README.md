# Meu Controle Financeiro — primeira versão PWA

## O que já funciona nesta versão
- Dashboard mensal com navegação entre meses.
- Cadastro, edição e exclusão de receitas, despesas e valores guardados.
- Categorias iniciais: Casa, Amor, Coisas Amor, Empréstimos, Pessoal, Investimentos e Outros.
- Status pago/pendente e identificação visual de despesas atrasadas.
- Orçamento mensal por categoria e alertas visuais em 80% e 100%.
- Persistência local no IndexedDB do navegador.
- Exportação de backup JSON, restauração e exportação CSV.
- Instalação como PWA e cache básico para abertura offline após o primeiro acesso.

## Como publicar usando somente o celular
1. Crie uma conta no GitHub pelo navegador do Android.
2. Crie um repositório chamado `meu-controle-financeiro`.
3. Envie todos os arquivos e a pasta `assets` deste projeto para a raiz do repositório.
4. Nas configurações do repositório, abra **Pages**.
5. Em **Build and deployment**, escolha **Deploy from a branch**, selecione `main` e `/ (root)`, e salve.
6. Aguarde a publicação e abra o endereço HTTPS informado pelo GitHub Pages no Chrome do Android.
7. No menu do Chrome, escolha **Adicionar à tela inicial** ou **Instalar app**.

## Limitações importantes desta primeira entrega
- Os dados ficam no IndexedDB deste navegador/aparelho. Não há sincronização em nuvem nesta versão.
- Limpar os dados do site/navegador pode apagar os lançamentos. Faça backups JSON regularmente.
- Ainda não estão implementados cartões/faturas/parcelas automáticas, recorrências, calendário, gráficos, relatórios PDF/Excel ou autenticação.
- O status atrasado é calculado a partir da data atual, mas o registro continua salvo como pendente.
- O valor guardado é registrado separadamente; o saldo exibido subtrai valores guardados e despesas pagas das receitas do mês.

## Próximas etapas
1. Conectar banco remoto autenticado (ex.: Supabase) para backup/sincronização.
2. Implementar cartões, fechamento de fatura e parcelas distribuídas por competência.
3. Implementar recorrências e calendário.
4. Implementar gráficos e relatórios PDF/XLSX.
5. Testes de consistência dos cálculos e regras de virada de mês.

Não inserir dados fictícios: o banco inicia vazio.
