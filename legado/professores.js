/**
 * ============================================================================
 * ÁREA DOS PROFESSORES — BIBLIOTECA JOZINEIDE
 * Integrada 100% ao BibliotecaStore (mesmo acervo, empréstimos e solicitações
 * do Painel Administrativo), utilizando painel dinâmico no lugar de prompts.
 * ============================================================================
 */

const esc = BibliotecaStore.escaparHTML;

function obterProfessorAtual() {
    const sessao = store.getSessao();
    if (sessao && sessao.permissao === 'Professor') {
        const encontrado = store.buscarUsuarioPorRA(sessao.ra);
        if (encontrado) return encontrado;
    }
    const professores = store.getUsuarios().filter((u) => u.permissao === 'Professor');
    return professores[0] || {
        ra: 'PROF01',
        nome: 'Professor(a)',
        turma: 'Docente',
        permissao: 'Professor'
    };
}

let professorAtual = obterProfessorAtual();

function atualizarSaudacao() {
    professorAtual = obterProfessorAtual();
    const el = document.getElementById('saudacao-professor');
    if (el) {
        el.textContent = `Bem-vindo(a), ${professorAtual.nome}! (${professorAtual.turma})`;
    }
}

function renderizarPainel(html) {
    const painel = document.getElementById('conteudo-dinamico');
    painel.innerHTML = html;
    painel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* =====================================
   NOTIFICAÇÕES E STATUS UNIFICADOS
===================================== */
function atualizarNotificacoes() {
    const lista = document.getElementById('lista-notificacoes');
    if (!lista) return;

    const minhasSolicitacoes = store.getSolicitacoes().filter((s) => s.ra === professorAtual.ra);
    const hoje = BibliotecaStore.hojeISO();
    const atrasados = store.getEmprestimos().filter((e) => e.ra === professorAtual.ra && hoje > e.dataLimite);

    const avisos = [];

    atrasados.forEach((e) => {
        avisos.push(`⚠️ Empréstimo em atraso: "${e.tituloLivro}" (vencimento em ${BibliotecaStore.formatarDataBR(e.dataLimite)})`);
    });

    minhasSolicitacoes.slice(0, 8).forEach((s) => {
        const icone = s.status === 'Aprovada' ? '✅' : (s.status === 'Recusada' ? '❌' : '⏳');
        avisos.push(`${icone} [${s.tipo}] ${s.tituloLivro || s.detalhes} — Status: ${s.status} (${BibliotecaStore.formatarDataBR(s.data)})`);
    });

    if (!avisos.length) {
        lista.innerHTML = '<p>Você não possui notificações no momento.</p>';
        return;
    }

    lista.innerHTML = avisos.map((msg) => `<p>${esc(msg)}</p>`).join('');
}

/* =====================================
   1. CONSULTAR ACERVO REAL
===================================== */
function consultarAcervo() {
    renderizarPainel(`
        <h2>🔎 Consultar Acervo da Biblioteca</h2>
        <input type="text" id="busca-acervo-prof" placeholder="Digite título, autor ou categoria..." oninput="filtrarAcervoProf()">
        <div class="tabela-wrapper-prof">
            <table class="tabela-prof">
                <thead>
                    <tr>
                        <th>Código</th>
                        <th>Título</th>
                        <th>Autor</th>
                        <th>Categoria</th>
                        <th>Disponível</th>
                        <th>Ação</th>
                    </tr>
                </thead>
                <tbody id="tbody-acervo-prof"></tbody>
            </table>
        </div>
    `);
    filtrarAcervoProf();
}

function filtrarAcervoProf() {
    const termo = (document.getElementById('busca-acervo-prof')?.value || '').toLowerCase();
    const livros = store.getLivros().filter((l) =>
        `${l.codigo} ${l.titulo} ${l.autor} ${l.categoria}`.toLowerCase().includes(termo)
    );
    const tbody = document.getElementById('tbody-acervo-prof');
    if (!tbody) return;

    if (!livros.length) {
        tbody.innerHTML = '<tr><td colspan="6">Nenhum livro encontrado para esta busca.</td></tr>';
        return;
    }

    tbody.innerHTML = livros.map((l) => `
        <tr>
            <td><strong>${esc(l.codigo)}</strong></td>
            <td>${esc(l.titulo)}</td>
            <td>${esc(l.autor)}</td>
            <td>${esc(l.categoria)}</td>
            <td><strong>${l.qtd > 0 ? `${esc(l.qtd)} un.` : 'Indisponível'}</strong></td>
            <td>
                <button type="button" onclick="enviarReservaRapida('${esc(l.codigo)}', '${esc(l.titulo)}')">
                    Reservar
                </button>
            </td>
        </tr>
    `).join('');
}

function enviarReservaRapida(codigoLivro, tituloLivro) {
    store.criarSolicitacao({
        tipo: 'Reserva',
        ra: professorAtual.ra,
        nomeUsuario: professorAtual.nome,
        perfil: 'Professor',
        codigoLivro,
        tituloLivro,
        detalhes: `Reserva docente (${professorAtual.turma})`
    });
    atualizarNotificacoes();
    alert(`Reserva do livro "${tituloLivro}" enviada para a administração!`);
}

/* =====================================
   2. MEUS EMPRÉSTIMOS REAIS
===================================== */
function verEmprestimos() {
    const meus = store.getEmprestimos().filter((e) => e.ra === professorAtual.ra);
    const hoje = BibliotecaStore.hojeISO();

    if (!meus.length) {
        renderizarPainel(`
            <h2>📖 Meus Empréstimos Ativos</h2>
            <p>Você não possui livros emprestados no momento.</p>
        `);
        return;
    }

    renderizarPainel(`
        <h2>📖 Meus Empréstimos Ativos</h2>
        <div class="tabela-wrapper-prof">
            <table class="tabela-prof">
                <thead>
                    <tr>
                        <th>Livro</th>
                        <th>Retirada</th>
                        <th>Devolução</th>
                        <th>Situação</th>
                        <th>Ação</th>
                    </tr>
                </thead>
                <tbody>
                    ${meus.map((e) => {
                        const atrasado = hoje > e.dataLimite;
                        return `
                            <tr>
                                <td><strong>${esc(e.tituloLivro)}</strong> (${esc(e.codigoLivro)})</td>
                                <td>${esc(BibliotecaStore.formatarDataBR(e.dataRetirada))}</td>
                                <td><strong>${esc(BibliotecaStore.formatarDataBR(e.dataLimite))}</strong></td>
                                <td>${atrasado ? 'Em atraso' : 'No prazo'}</td>
                                <td>
                                    <button type="button" onclick="enviarRenovacao('${esc(e.codigoLivro)}', '${esc(e.tituloLivro)}')">
                                        Solicitar Renovação
                                    </button>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    `);
}

/* =====================================
   3. RENOVAR EMPRÉSTIMO
===================================== */
function renovarEmprestimo() {
    const meus = store.getEmprestimos().filter((e) => e.ra === professorAtual.ra);

    if (!meus.length) {
        renderizarPainel(`
            <h2>🔄 Renovar Empréstimo</h2>
            <p>Você não possui empréstimos ativos para renovar no momento.</p>
        `);
        return;
    }

    renderizarPainel(`
        <h2>🔄 Solicitar Renovação de Empréstimo</h2>
        <p>Escolha um dos seus livros emprestados para solicitar prorrogação (+${REGRAS_EMPRESTIMO.prazoProfessorDias} dias):</p>
        <form id="form-renovacao-prof">
            <select id="select-livro-renovacao" required>
                ${meus.map((e) => `
                    <option value="${esc(e.codigoLivro)}" data-titulo="${esc(e.tituloLivro)}">
                        ${esc(e.tituloLivro)} (${esc(e.codigoLivro)}) — Vence em ${esc(BibliotecaStore.formatarDataBR(e.dataLimite))}
                    </option>
                `).join('')}
            </select>
            <button type="submit">Enviar Solicitação de Renovação</button>
        </form>
    `);

    document.getElementById('form-renovacao-prof').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const select = document.getElementById('select-livro-renovacao');
        const codigo = select.value;
        const titulo = select.options[select.selectedIndex].dataset.titulo;
        enviarRenovacao(codigo, titulo);
    });
}

function enviarRenovacao(codigoLivro, tituloLivro) {
    store.criarSolicitacao({
        tipo: 'Renovação',
        ra: professorAtual.ra,
        nomeUsuario: professorAtual.nome,
        perfil: 'Professor',
        codigoLivro,
        tituloLivro,
        detalhes: `Renovação docente (+${REGRAS_EMPRESTIMO.prazoProfessorDias} dias)`
    });
    atualizarNotificacoes();
    alert(`Solicitação de renovação para "${tituloLivro}" enviada!`);
}

/* =====================================
   4. RESERVAR LIVROS
===================================== */
function reservarLivro() {
    const livros = store.getLivros();

    renderizarPainel(`
        <h2>📌 Reservar Livro do Acervo</h2>
        <form id="form-reserva-prof">
            <select id="select-livro-reserva" required>
                <option value="">Selecione um livro do acervo...</option>
                ${livros.map((l) => `
                    <option value="${esc(l.codigo)}" data-titulo="${esc(l.titulo)}">
                        ${esc(l.titulo)} — ${esc(l.autor)} (${l.qtd > 0 ? `${l.qtd} un.` : 'Indisponível'})
                    </option>
                `).join('')}
            </select>
            <input type="text" id="obs-reserva-prof" placeholder="Observação opcional (ex: uso em aula na sexta-feira)">
            <button type="submit">Confirmar Reserva</button>
        </form>
    `);

    document.getElementById('form-reserva-prof').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const select = document.getElementById('select-livro-reserva');
        const codigo = select.value;
        const titulo = select.options[select.selectedIndex]?.dataset.titulo || '';
        const obs = document.getElementById('obs-reserva-prof').value.trim();

        store.criarSolicitacao({
            tipo: 'Reserva',
            ra: professorAtual.ra,
            nomeUsuario: professorAtual.nome,
            perfil: 'Professor',
            codigoLivro: codigo,
            tituloLivro: titulo,
            detalhes: obs || `Reserva docente (${professorAtual.turma})`
        });

        ev.target.reset();
        atualizarNotificacoes();
        alert(`Reserva do livro "${titulo}" registrada com sucesso!`);
    });
}

/* =====================================
   5. HISTÓRICO REAL
===================================== */
function verHistorico() {
    const meuHistorico = store.getHistorico().filter((h) => h.ra === professorAtual.ra);

    if (!meuHistorico.length) {
        renderizarPainel(`
            <h2>📚 Histórico de Empréstimos</h2>
            <p>Você ainda não possui devoluções registradas no histórico.</p>
        `);
        return;
    }

    renderizarPainel(`
        <h2>📚 Histórico de Empréstimos</h2>
        <div class="tabela-wrapper-prof">
            <table class="tabela-prof">
                <thead>
                    <tr>
                        <th>Livro</th>
                        <th>Retirada</th>
                        <th>Devolução</th>
                        <th>Observação</th>
                    </tr>
                </thead>
                <tbody>
                    ${meuHistorico.map((h) => `
                        <tr>
                            <td><strong>${esc(h.tituloLivro)}</strong></td>
                            <td>${esc(BibliotecaStore.formatarDataBR(h.dataRetirada))}</td>
                            <td>${esc(BibliotecaStore.formatarDataBR(h.dataDevolucao))}</td>
                            <td>${esc(h.obs)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `);
}

/* =====================================
   6. MATERIAIS PARA AULAS
===================================== */
function solicitarMaterial() {
    renderizarPainel(`
        <h2>🎓 Solicitar Materiais para Aulas</h2>
        <form id="form-material-prof">
            <input type="text" id="mat-nome" placeholder="Material desejado (ex: 15 exemplares de paradidático, projetor)" required>
            <input type="text" id="mat-disciplina" placeholder="Disciplina" value="${esc(professorAtual.turma)}" required>
            <input type="text" id="mat-turma" placeholder="Turma (ex: 9º Ano B)" required>
            <button type="submit">Enviar Solicitação para a Biblioteca</button>
        </form>
    `);

    document.getElementById('form-material-prof').addEventListener('submit', (ev) => {
        ev.preventDefault();
        const material = document.getElementById('mat-nome').value.trim();
        const disciplina = document.getElementById('mat-disciplina').value.trim();
        const turma = document.getElementById('mat-turma').value.trim();

        store.criarSolicitacao({
            tipo: 'Material Pedagógico',
            ra: professorAtual.ra,
            nomeUsuario: professorAtual.nome,
            perfil: 'Professor',
            tituloLivro: material,
            detalhes: `Disciplina: ${disciplina} | Turma: ${turma}`
        });

        ev.target.reset();
        atualizarNotificacoes();
        alert('Solicitação de material enviada para a administração!');
    });
}

/* =====================================
   SAIR
===================================== */
function sair() {
    if (confirm('Deseja realmente sair da área dos professores?')) {
        store.encerrarSessao();
        window.location.href = 'index.html';
    }
}

/* =====================================
   INICIALIZAÇÃO
===================================== */
atualizarSaudacao();
atualizarNotificacoes();
BibliotecaStore.renderizarRodapeAutoria('rodape-autoria');
