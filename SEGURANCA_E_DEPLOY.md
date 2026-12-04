# Guia de Publicação Gratuita, Banco em Nuvem e Cibersegurança — Biblioteca Jozineide

**Projeto:** Sistema de Gestão de Empréstimos Escolares — Biblioteca Jozineide  
**Autora:** Nathalia Tavares Neri  
**Turma:** Desenvolvimento de Sistemas - 3ª Série A (2026)

---

## 1. Passo a Passo Completo para Colocar Online de Graça (10 Minutos)

A arquitetura usa duas plataformas gratuitas e profissionais:
- **Supabase (plano Free):** banco de dados **PostgreSQL em nuvem** que sincroniza automaticamente o computador da Sala de Leitura com os celulares dos alunos.
- **Vercel (plano Hobby):** hospedagem **HTTPS gratuita** com cabeçalhos de segurança (`vercel.json`) e **link personalizável** (ex.: `https://biblioteca-jozineide.vercel.app`).

### Etapa A — Criar o Banco de Dados Gratuito no Supabase (3 min)
1. Acesse [https://supabase.com](https://supabase.com) e entre com sua conta GitHub ou e-mail.
2. Clique em **New Project**, dê o nome `biblioteca-jozineide`, crie uma senha forte para o banco e escolha a região **South America (São Paulo)** (ou a mais próxima disponível).
3. Aguarde ~1 minuto até o projeto ficar pronto.
4. No menu lateral esquerdo, clique em **SQL Editor** → **New query**.
5. Abra o arquivo [supabase/schema.sql](supabase/schema.sql) deste projeto, copie **todo o conteúdo**, cole no editor do Supabase e clique em **Run**.
   - Isso cria a tabela de sincronização `biblioteca_estado` (usada pelo conector `supabase-sync.js`) e também toda a estrutura relacional + políticas **RLS** + funções **RPC**.
6. No menu lateral, vá em **Project Settings → API** (ou **Connect → App Frameworks**) e copie:
   - **Project URL** (ex.: `https://abcdefghijkl.supabase.co`)
   - **anon public key** (começa com `eyJ...`) — *nunca use a chave `service_role` no front-end!*

### Etapa B — Conectar o Site ao Supabase (1 min)
1. Abra o arquivo [supabase-config.js](supabase-config.js) na pasta do projeto.
2. Cole os dois valores copiados:
   ```js
   const SUPABASE_CONFIG = {
       url: 'https://SEU-PROJETO.supabase.co',
       anonKey: 'SUA-CHAVE-ANON-AQUI'
   };
   ```
3. Salve o arquivo. A partir desse momento:
   - No primeiro acesso, o sistema envia automaticamente a base limpa (com a conta administrativa `SalaLeituraJozi`) para o Supabase.
   - O selo no topo do Painel da Sala de Leitura muda de **Modo Local** para **Nuvem Supabase** (e você pode clicar nele a qualquer momento para forçar sincronização imediata).
   - Todo livro cadastrado, conta de aluno criada, empréstimo ou devolução sincroniza entre o PC da biblioteca e o celular dos alunos!

### Etapa C — Subir no GitHub e Publicar na Vercel com Link Personalizado (5 min)
1. Crie uma conta gratuita em [https://github.com](https://github.com) e crie um novo repositório (ex.: `biblioteca-jozineide`).
2. Envie todos os arquivos desta pasta para o repositório (pelo GitHub Desktop, VS Code ou `git push`). O arquivo `.gitignore` já mantém o repositório limpo.
3. Acesse [https://vercel.com](https://vercel.com), entre com sua conta do **GitHub** e clique em **Add New → Project**.
4. Selecione o repositório `biblioteca-jozineide` e clique em **Deploy** (não precisa configurar comando de build — o projeto é HTML/CSS/JS puro!).
5. Em menos de 1 minuto o site estará no ar com **HTTPS** (necessário para câmera de QR Code e instalação PWA no celular) e cabeçalhos de segurança do [vercel.json](vercel.json).

### Etapa D — Editar / Personalizar o Link na Vercel (1 min)
1. No painel do seu projeto na Vercel, abra **Settings → Domains**.
2. Clique em **Edit** no domínio padrão `.vercel.app` (ou **Add**) e escolha o endereço desejado, por exemplo:
   - `biblioteca-jozineide.vercel.app`
   - `saladeleitura-jozineide.vercel.app`
   - `jozineide-livros.vercel.app`
3. Salve! O link personalizado fica ativo imediatamente com certificado SSL (cadeado HTTPS) gratuito.
4. *(Opcional)* Se a escola tiver um domínio próprio (ex.: `biblioteca.escolajozineide.com.br`), basta adicioná-lo nessa mesma aba **Settings → Domains** e apontar o registro `CNAME` no provedor de DNS.

---

## 2. Boas Práticas de Operação na Escola

- **Primeiro acesso da Sala de Leitura:** faça login com `SalaLeituraJozi` e utilize o botão **Alterar Senha** no topo do painel caso deseje trocar a senha inicial periodicamente.
- **Backup preventivo:** use o botão **Exportar CSV** na aba *Histórico e Auditoria* ao final de cada bimestre.
- **Modo Offline automático:** se a internet da escola cair momentaneamente, o sistema continua exibindo o cache local sem travar a tela e avisa no indicador de conexão (**Nuvem Offline**).

---

## 3. Matriz de Cibersegurança & LGPD Escolar (Art. 14 — Menores de Idade)

Como o sistema trata dados de estudantes menores de idade, a arquitetura foi desenhada seguindo a **LGPD (Lei nº 13.709/2018)** e boas práticas da **OWASP Top 10**:

| Ameaça / Requisito | Proteção Implementada no Projeto |
| :--- | :--- |
| **Privacidade de Menores (LGPD Art. 14)** | **Minimização de dados:** armazenamos apenas `RA`, `Nome` e `Turma`. Nenhum dado sensível (CPF, endereço, telefone) é coletado. O *Mural de Turmas* exibe apenas totais agregados por sala, e a *Vitrine* usa apenas **Apelido Literário** opt-in sem expor o `RA`. |
| **Acesso Indevido & Rotas Protegidas** | Guarda obrigatória de sessão (`exigirSessao`), expiração automática após 30 minutos de inatividade e **Row-Level Security (RLS)** habilitado em 100% das tabelas no PostgreSQL (`supabase/schema.sql`). |
| **Força Bruta & Enumeração de Contas** | Bloqueio progressivo após 5 tentativas inválidas (60 segundos + log `LOGIN_BLOQUEADO`) e mensagem genérica de erro que nunca revela se o RA existe ou não. |
| **Criação de Contas Não Autorizadas** | Somente a **Sala de Leitura (Admin)** cria contas. Alunos recebem senha temporária e são obrigados a definir uma **senha pessoal forte** (`8+` caracteres com letras e números) no primeiro acesso. |
| **Senhas Expostas** | Zero senhas em texto puro no código-fonte ou no armazenamento (todas passam por hash com sal `v2$...`). |
| **XSS & Injeção de URLs** | Todas as saídas HTML passam por `BibliotecaStore.escaparHTML()`, URLs de capa são filtradas por `sanitizarCapaUrl()` (bloqueando `javascript:` e `data:text/html`) + `Content-Security-Policy (CSP)` em `vercel.json`. |
| **Clickjacking, HSTS & MIME Sniffing** | Cabeçalhos `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-Permitted-Cross-Domain-Policies: none` e `Referrer-Policy` ativos em `vercel.json`. |
| **Rastreabilidade (Auditoria)** | Painel de **Log de Auditoria** registrando criações de conta, resets de senha, alterações de senha admin, bloqueios de login, empréstimos, devoluções e suspensões. |

---

## 4. Acessibilidade Inclusiva (WCAG 2.1 AA/AAA, eMAG & VLibras)

O sistema foi construído para atender estudantes e educadores com diferentes necessidades visuais, auditivas, motoras e cognitivas:

- **Painel de Acessibilidade persistente (`accessibility.js`):** disponível em todas as telas com controle de tamanho de texto (`90%` a `135%`), **Modo Alto Contraste (WCAG AAA)** (> 12:1), **Modo Leitura / Dislexia** (maior espaçamento entre letras, palavras e linhas) e **Reduzir Animações** (respeitando também `prefers-reduced-motion`).
- **Navegação 100% por Teclado e Leitores de Tela:** link *"Ir para o conteúdo principal"* (Skip Link), anel de foco `:focus-visible` nítido, tecla `ESC` fechando modais e atributos ARIA (`role="tablist"`, `aria-selected`, `aria-live`, `aria-label`).
- **Leitura em Voz Alta (`Web Speech API` pt-BR):** botões discretos **Ouvir** no *Passaporte do Leitor* e nos cards da *Estante Viva* para apoiar alunos com baixa visão ou dislexia.
- **Língua Brasileira de Sinais (VLibras):** integração oficial e gratuita do widget **VLibras** do Governo Federal, com carregamento assíncrono seguro autorizado no `Content-Security-Policy` de `vercel.json`.
