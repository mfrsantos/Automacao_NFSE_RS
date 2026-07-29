# ERP Vaccinar TI

Sistema de controle de contas a pagar para a empresa Vaccinar, focado no departamento de TI.

## Funcionalidades

- **Autenticação**: Login com Firebase Auth
- **Gestão de Contas**: Adicionar, editar, remover notas de serviço e produto
- **Filtros**: Por mês, filial e busca por texto
- **Ações**: Enviar e-mails para processamento, aprovação de valores altos, replicar para próximo mês
- **Importação CSV**: Importar dados de notas via arquivo CSV
- **Relatórios**: Totais pendentes e enviados

## Estrutura do Projeto

- `index.html`: Interface principal
- `style.css`: Estilos CSS
- `app.js`: Ponto de entrada da aplicação
- `auth.js`: Gerenciamento de autenticação
- `data.js`: Operações com Firebase Database
- `ui.js`: Funções de interface e eventos
- `utils.js`: Utilitários (formatação, validação, parsing)
- `config.js`: Configurações e constantes

## Como Executar

1. Clone o repositório
2. Inicie um servidor local (obrigatório para evitar erro de CORS com ES modules/Firebase):
	- Prompt/Explorer (Windows): `start-local.cmd`
	- PowerShell (Windows): `./start-local.ps1`
	- Alternativa manual: `python -m http.server 8000`
3. Acesse `http://localhost:8000`

### Importante

Não abra o projeto via `file://` (duplo clique no `index.html`).
Esse modo causa erro de CORS/origem nula no carregamento de `app.js` e nas chamadas ao Firebase.

## Configuração Firebase

As configurações estão em `config.js`. Para produção, considere mover para variáveis de ambiente.

## Segurança (Hardening)

O projeto recebeu reforços iniciais de segurança:

- Sanitização e escape de conteúdo dinâmico para reduzir risco de XSS.
- Notificações renderizadas com `textContent` em vez de HTML dinâmico.
- Remoção de handlers inline (`onclick`/`onblur`/`onchange`) da interface crítica da tabela, com uso de `addEventListener`.
- Limitação e normalização de campos de texto antes de salvar/atualizar.
- Limite de tamanho para arquivo CSV (5 MB).
- Logs detalhados da importação condicionados por flag interna de debug.
- Adição de Content Security Policy (CSP) básica em `index.html` para reduzir superfície de injeção.

### Regras do Realtime Database

Foi adicionado o arquivo `firebase.database.rules.json` com:

- Bloqueio global de leitura/escrita por padrão.
- Liberação apenas para usuários autenticados em `contas`.
- Validação de schema, tipos, tamanho de campos e valores permitidos.

Para publicar as regras:

1. Instale o Firebase CLI: `npm i -g firebase-tools`
2. Faça login: `firebase login`
3. Na pasta do projeto Firebase, publique as regras:
	`firebase deploy --only database`

Antes de publicar em produção, valide as regras no ambiente de homologação para confirmar compatibilidade com dados antigos.

## Isolamento de Base (Recomendado)

Para isolamento real de segurança e operação, prefira um projeto Firebase separado para homologação/backup (em vez de compartilhar o mesmo projeto).

- Produção: projeto atual
- Base original/espelho: novo projeto Firebase

### Backup e cópia da coleção contas

Scripts adicionados:

- `export-contas.ps1`: exporta `/contas` para JSON local em `backups/`
- `import-contas.ps1`: importa JSON para `/contas` de outro projeto

Exemplo de uso:

1. Exportar produção:
	`./export-contas.ps1 -ProjectId erp-green-tech`
2. Importar no projeto isolado:
	`./import-contas.ps1 -ProjectId SEU_PROJETO_ISOLADO -InputFile backups/contas-AAAAmmdd-HHmmss.json`

Observação: o script de importação sobrescreve `/contas` no destino e exige confirmação explícita.

## Melhorias Implementadas

- Refatoração em módulos ES6
- Tratamento de erros
- Validação de entrada (valores, datas)
- Indicadores de carregamento
- Configurações centralizadas
- Importação CSV funcional

## Tecnologias

- HTML5, CSS3, JavaScript ES6
- Firebase (Auth, Realtime Database)
- Font Awesome para ícones