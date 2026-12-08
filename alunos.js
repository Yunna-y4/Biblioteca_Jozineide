/**
 * ============================================================================
 * PORTAL DO ALUNO — LAYOUT COMPACTO (4 ABAS), XP 10 NÍVEIS & DESBLOQUEIO HÍBRIDO
 * ============================================================================
 */

const esc = BibliotecaStore.escaparHTML;
let categoriaSelecionada = 'Todas';
let trilhaSelecionada = 'Todas';
let rascunhoEstudio = null;

const ESTILO_CAPA = {
    Literatura: { bg: '#5c1828', icone: 'feather' },
    'Literatura Brasileira': { bg: '#5c1828', icone: 'feather' },
    Ficção: { bg: '#2c3d5e', icone: 'compass' },
    Ciências: { bg: '#215044', icone: 'flask' },
    História: { bg: '#6a4427', icone: 'building' },
    HQs: { bg: '#7b3822', icone: 'layers' },
    Default: { bg: '#4c1220', icone: 'book' }
};

function hidratarIconesEstaticos() {
    const mapa = {
        'ico-brand-aluno': Icons.svg('book-open', 'ico', 24),
        'ico-sair-aluno': Icons.svg('log-out', 'ico', 15),
        'ico-personalizar': Icons.svg('sliders', 'ico', 14),
        'ico-baixar-cartao': Icons.svg('share', 'ico', 14),
        'ico-ouvir-passaporte': Icons.svg('volume', 'ico', 14),
        'tab-ico-inicio': Icons.svg('clock', 'ico', 16),
        'tab-ico-acervo': Icons.svg('book', 'ico', 16),
        'tab-ico-faixa': Icons.svg('award', 'ico', 16),
        'tab-ico-vitrine': Icons.svg('users', 'ico', 16),
        'ico-missoes': Icons.svg('target', 'ico', 19),
        'ico-carimbos': Icons.svg('award', 'ico', 19),
        'ico-estante': Icons.svg('book', 'ico', 19),
        'ico-lupa-estante': Icons.svg('search', 'ico', 17),
        'ico-emprestimos': Icons.svg('clock', 'ico', 19),
        'ico-solicitacoes': Icons.svg('bookmark', 'ico', 17),
        'ico-vitrine': Icons.svg('users', 'ico', 19),
        'ico-turmas': Icons.svg('trophy', 'ico', 17),
        'mob-ico-inicio': Icons.svg('clock', 'ico', 18),
        'mob-ico-acervo': Icons.svg('book', 'ico', 18),
        'mob-ico-faixa': Icons.svg('award', 'ico', 18),
        'mob-ico-vitrine': Icons.svg('users', 'ico', 18)
    };
    Object.entries(mapa).forEach(([id, svg]) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = svg;
    });
}

function obterAlunoAtual() {
    const sessao = store.exigirSessao('Aluno');
    if (!sessao) return null;
    return store.buscarUsuarioPorRA(sessao.ra);
}

let alunoAtual = obterAlunoAtual();

['click', 'keydown'].forEach((ev) => {
    document.addEventListener(ev, () => store.registrarAtividadeSessao(), { passive: true });
});

// ============================================================================
// NAVEGAÇÃO EM 4 ABAS (SINCRONIZADA ENTRE DESKTOP E BARRA MOBILE)
// ============================================================================
function abrirAbaAluno(idAba) {
    document.querySelectorAll('.aluno-aba-conteudo').forEach((sec) => {
        sec.classList.toggle('ativa', sec.id === idAba);
    });
    document.querySelectorAll('.aluno-aba-btn').forEach((btn) => {
        const ativa = btn.dataset.aba === idAba;
        btn.classList.toggle('ativa', ativa);
        btn.setAttribute('aria-selected', String(ativa));
    });
    document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
        btn.classList.toggle('ativo', btn.dataset.aba === idAba);
    });
}

// ============================================================================
// 1. PASSAPORTE COMPACTO (XP 10 NÍVEIS, REPUTAÇÃO & PRÓXIMO DESBLOQUEIO)
// ============================================================================
function renderizarPassaporte() {
    alunoAtual = obterAlunoAtual();
    const badge = document.getElementById('aluno-logado-badge');
    const hero = document.getElementById('secao-passaporte');

    if (!alunoAtual) {
        badge.textContent = 'Sem cadastro';
        document.getElementById('aluno-nome-hero').textContent = 'Nenhum aluno cadastrado';
        return;
    }

    const gam = store.calcularGamificacao(alunoAtual.ra);
    const pers = store.getPersonalizacaoAluno(alunoAtual.ra);

    hero.className = `passaporte-hero tema-${pers.temaPassaporte || 'vinho'}`;

    badge.textContent = `${pers.apelido || alunoAtual.nome} • ${alunoAtual.turma}`;
    document.getElementById('passaporte-avatar').innerHTML = AvatarStudio.renderAvatarSVG(pers.avatar, 78);
    document.getElementById('nivel-nome').textContent = `Nv. ${gam.nivelAtual.nivel} • ${gam.nivelAtual.nome}`;
    document.getElementById('titulo-equipado').textContent = pers.tituloEquipado || 'Leitor da Escola';
    document.getElementById('aluno-nome-hero').textContent = alunoAtual.nome;
    document.getElementById('aluno-sub-hero').textContent = `Apelido: ${pers.apelido} • RA ${alunoAtual.ra} • ${alunoAtual.turma}`;
    document.getElementById('aluno-xp').textContent = `${gam.xp} XP`;

    const repEl = document.getElementById('aluno-reputacao');
    if (alunoAtual.suspenso) {
        repEl.textContent = `Suspenso (${alunoAtual.motivoSuspensao})`;
        repEl.className = 'pill-status alerta';
    } else if (gam.reputacao < REGRAS_EMPRESTIMO.reputacaoMinimaEmprestimo) {
        repEl.textContent = `Reputação ${gam.reputacao}/100 (Bloqueado)`;
        repEl.className = 'pill-status alerta';
    } else if (gam.reputacao < 70) {
        repEl.textContent = `Reputação ${gam.reputacao}/100 (Atenção)`;
        repEl.className = 'pill-status aviso';
    } else {
        repEl.textContent = `Reputação ${gam.reputacao}/100`;
        repEl.className = 'pill-status ok';
    }

    document.getElementById('contador-faixa-topo').textContent =
        `Faixa Literária: ${gam.totalDesbloqueadas}/${gam.conquistas.length} insígnias`;

    const destaques = (pers.insigniasDestaque || [])
        .map((id) => gam.conquistas.find((c) => c.id === id && c.desbloqueada))
        .filter(Boolean);

    const pinsEl = document.getElementById('pins-destaque');
    if (destaques.length) {
        pinsEl.innerHTML = destaques.map((c) => `
            <span class="pin-insignia">
                ${Icons.svg(c.icone, 'ico', 13)}
                <span>${esc(c.titulo)}</span>
            </span>
        `).join('');
    } else {
        pinsEl.innerHTML = '<span class="pin-vazio">Fixe até 3 insígnias na aba Faixa e Missões</span>';
    }

    const xpTexto = document.getElementById('xp-texto');
    if (gam.proximoNivel) {
        xpTexto.textContent = `Faltam ${gam.faltamXP} XP para Nv. ${gam.proximoNivel.nivel} (${gam.proximoNivel.nome})`;
    } else {
        xpTexto.textContent = 'Nível máximo (Nv. 10) alcançado na Biblioteca Jozineide';
    }
    document.getElementById('xp-percentual').textContent = `${gam.percentualXP}%`;
    document.getElementById('xp-fill').style.width = `${gam.percentualXP}%`;

    // Próximo desbloqueio de Avatar/Cor por Nível
    const proxDesb = AvatarStudio.proximoDesbloqueioPorNivel(gam.nivelAtual.nivel);
    const desbEl = document.getElementById('proximo-desbloqueio');
    if (proxDesb) {
        desbEl.innerHTML = `Próximo desbloqueio no <strong>Nível ${proxDesb.nivel}</strong>: ${esc(proxDesb.texto)}`;
    } else {
        desbEl.textContent = 'Todos os estilos e cores de nível já foram desbloqueados.';
    }

    document.getElementById('stat-livros-lidos').textContent = gam.livrosLidos;
    document.getElementById('stat-streak').textContent = `${gam.streakAtual}x`;
    document.getElementById('stat-paginas').textContent = gam.paginasTotais;
    document.getElementById('stat-categorias').textContent = gam.categoriasLidas;
}

// ============================================================================
// 2. MISSÕES DA TEMPORADA (+40/+60/+80 XP)
// ============================================================================
function renderizarMissoes() {
    const grid = document.getElementById('grid-missoes');
    const badgeMissoes = document.getElementById('badge-missoes-prontas');
    const temp = store.getTemporadaAtual();

    const tituloTemp = document.getElementById('titulo-missoes-temporada');
    if (tituloTemp) tituloTemp.textContent = `Missões da Temporada — ${temp.nome}`;

    const subTemp = document.getElementById('sub-missoes-temporada');
    if (subTemp) {
        subTemp.textContent = `Contando leituras concluídas a partir de ${BibliotecaStore.formatarDataBR(temp.inicioEm)}. Ao virar a temporada, seu XP e suas Insígnias continuam intactos.`;
    }

    if (!alunoAtual) {
        grid.innerHTML = '';
        return;
    }

    const missoes = store.getMissoesTemporada(alunoAtual.ra);
    const prontas = missoes.filter((m) => m.concluida && !m.resgatada).length;
    if (badgeMissoes) {
        badgeMissoes.textContent = prontas;
        badgeMissoes.style.display = prontas > 0 ? 'inline-block' : 'none';
    }

    if (!missoes.length) {
        grid.innerHTML = '<p class="vazio-msg">Nenhuma missão ativa nesta temporada no momento.</p>';
        return;
    }

    grid.innerHTML = missoes.map((m) => `
        <div class="missao-card ${m.resgatada ? 'resgatada' : (m.concluida ? 'pronta' : '')}">
            <div class="missao-topo">
                <strong>${esc(m.titulo)}</strong>
                <span class="missao-xp">+${esc(m.xp)} XP</span>
            </div>
            <div class="missao-barra-wrap">
                <div class="missao-barra">
                    <div class="missao-fill" style="width: ${m.progressoPct}%;"></div>
                </div>
                <small>${esc(m.atual)} / ${esc(m.meta)}</small>
            </div>
            <div class="missao-acao">
                ${m.resgatada
                    ? '<span class="pill-status ok">XP resgatado</span>'
                    : (m.concluida
                        ? `<button type="button" class="btn-resgatar" onclick="resgatarMissaoAluno('${esc(m.id)}')">Resgatar +${esc(m.xp)} XP</button>`
                        : '<span class="missao-pendente">Em andamento</span>')}
            </div>
        </div>
    `).join('');
}

function resgatarMissaoAluno(missaoId) {
    if (!alunoAtual) return;
    const res = store.resgatarMissao(alunoAtual.ra, missaoId);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'aviso');
        return;
    }
    UIEffects.celebrar();
    UIEffects.toast(`Missão concluída! +${res.xp} XP adicionados ao seu Passaporte.`, 'sucesso');
    renderizarTudoAluno();
}

// ============================================================================
// 3. FAIXA LITERÁRIA (12 INSÍGNIAS EM 3 TRILHAS)
// ============================================================================
function renderizarFiltrosTrilha() {
    const trilhas = ['Todas', 'Explorador', 'Disciplina', 'Desafio'];
    document.getElementById('filtros-trilha').innerHTML = trilhas.map((t) => `
        <button
            type="button"
            class="pilula-cat ${t === trilhaSelecionada ? 'ativa' : ''}"
            onclick="selecionarTrilha('${t}')"
        >
            ${t === 'Todas' ? 'Todas as Trilhas (12)' : `Trilha ${t}`}
        </button>
    `).join('');
}

function selecionarTrilha(trilha) {
    trilhaSelecionada = trilha;
    renderizarFiltrosTrilha();
    renderizarFaixaLiteraria();
}

function renderizarFaixaLiteraria() {
    const grid = document.getElementById('grid-conquistas');
    if (!alunoAtual) {
        grid.innerHTML = '';
        return;
    }

    const gam = store.calcularGamificacao(alunoAtual.ra);
    const pers = store.getPersonalizacaoAluno(alunoAtual.ra);
    const fixadas = new Set(pers.insigniasDestaque || []);
    const lista = gam.conquistas.filter((c) => trilhaSelecionada === 'Todas' || c.trilha === trilhaSelecionada);

    grid.innerHTML = lista.map((c) => {
        const estaFixada = fixadas.has(c.id);
        const rarCls = c.raridade.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

        return `
            <article class="carimbo-card ${c.desbloqueada ? 'desbloqueada' : 'bloqueada'}">
                <div class="carimbo-selo">
                    ${Icons.stamp(c.desbloqueada ? c.icone : 'lock', c.desbloqueada)}
                </div>
                <div class="carimbo-texto">
                    <div class="carimbo-meta-top">
                        <span class="tag-raridade raridade-${rarCls}">${esc(c.raridade)}</span>
                        <span class="tag-trilha">${esc(c.trilha)}</span>
                    </div>
                    <strong>${esc(c.titulo)}</strong>
                    <small>${esc(c.descricao)}</small>

                    <div class="carimbo-progresso">
                        <div class="carimbo-barra">
                            <div class="carimbo-barra-fill" style="width: ${c.progressoPct}%;"></div>
                        </div>
                        <span>${esc(c.atual)}/${esc(c.meta)}</span>
                    </div>

                    <div class="carimbo-recompensa">
                        <span>Desbloqueia: <strong>${esc(c.recompensa)}</strong></span>
                    </div>

                    ${c.desbloqueada ? `
                        <button
                            type="button"
                            class="btn-fixar-faixa ${estaFixada ? 'fixada' : ''}"
                            onclick="alternarFixarInsignia('${esc(c.id)}')"
                        >
                            ${Icons.svg('pin', 'ico', 12)}
                            <span>${estaFixada ? 'Fixada na Faixa' : 'Fixar no Topo'}</span>
                        </button>
                    ` : ''}
                </div>
            </article>
        `;
    }).join('');
}

function alternarFixarInsignia(insigniaId) {
    if (!alunoAtual) return;
    const pers = store.getPersonalizacaoAluno(alunoAtual.ra);
    let atual = [...(pers.insigniasDestaque || [])];

    if (atual.includes(insigniaId)) {
        atual = atual.filter((id) => id !== insigniaId);
    } else {
        if (atual.length >= 3) {
            UIEffects.toast('Você pode fixar no máximo 3 insígnias no topo da Faixa.', 'aviso');
            return;
        }
        atual.push(insigniaId);
    }

    store.salvarPersonalizacaoAluno(alunoAtual.ra, { insigniasDestaque: atual });
    renderizarPassaporte();
    renderizarFaixaLiteraria();
    renderizarVitrineLeitores();
}

// ============================================================================
// 4. ESTÚDIO DE PERSONALIZAÇÃO (DESBLOQUEIO HÍBRIDO: NÍVEL + INSÍGNIAS)
// ============================================================================
function abrirEstudioPersonalizacao() {
    if (!alunoAtual) return;
    const pers = store.getPersonalizacaoAluno(alunoAtual.ra);
    rascunhoEstudio = JSON.parse(JSON.stringify(pers));

    document.getElementById('input-apelido').value = rascunhoEstudio.apelido || '';
    document.getElementById('chk-mostrar-vitrine').checked = Boolean(rascunhoEstudio.mostrarNaVitrine);

    renderizarOpcoesEstudio();
    document.getElementById('modal-personalizar').hidden = false;
}

function fecharEstudioPersonalizacao() {
    document.getElementById('modal-personalizar').hidden = true;
}

function renderizarOpcoesEstudio() {
    if (!alunoAtual || !rascunhoEstudio) return;
    const gam = store.calcularGamificacao(alunoAtual.ra);
    const nivelAtualNum = gam.nivelAtual.nivel;
    const desbloqueadas = new Set(gam.conquistas.filter((c) => c.desbloqueada).map((c) => c.id));

    document.getElementById('estudio-avatar-preview').innerHTML =
        AvatarStudio.renderAvatarSVG(rascunhoEstudio.avatar, 92);

    // Estilos (desbloqueio por Nível)
    document.getElementById('opt-estilos').innerHTML = AvatarStudio.ESTILOS.map((e) => {
        const liberado = nivelAtualNum >= (e.nivelReq || 1);
        return `
            <button type="button" class="opt-btn ${rascunhoEstudio.avatar.estilo === e.id ? 'ativo' : ''} ${liberado ? '' : 'bloqueado'}"
                ${liberado ? `onclick="setEstudioCampo('estilo', '${e.id}')"` : `disabled title="Desbloqueia no Nível ${e.nivelReq}"`}>
                ${liberado ? '' : Icons.svg('lock', 'ico', 12)}
                <span>${esc(e.nome)}</span>
                ${liberado ? '' : `<small class="opt-dica">Nível ${e.nivelReq}</small>`}
            </button>
        `;
    }).join('');

    // Cores de fundo (desbloqueio por Nível)
    document.getElementById('opt-fundos').innerHTML = AvatarStudio.FUNDOS.map((f) => {
        const liberado = nivelAtualNum >= (f.nivelReq || 1);
        return `
            <button type="button" class="opt-cor ${rascunhoEstudio.avatar.fundo === f.id ? 'ativo' : ''} ${liberado ? '' : 'bloqueado'}"
                style="background:${f.cor};"
                title="${liberado ? esc(f.nome) : `${esc(f.nome)} — Desbloqueia no Nível ${f.nivelReq}`}"
                aria-label="${esc(f.nome)}"
                ${liberado ? `onclick="setEstudioCampo('fundo', '${f.id}')"` : 'disabled'}>
                ${liberado ? '' : `<span class="cor-lock">Nv.${f.nivelReq}</span>`}
            </button>
        `;
    }).join('');

    // Itens por Insígnia
    const renderListaReq = (lista, campo, valorAtual) => lista.map((item) => {
        const liberado = !item.insigniaReq || desbloqueadas.has(item.insigniaReq);
        const label = item.nome || item.id;
        return `
            <button
                type="button"
                class="opt-btn ${valorAtual === item.id ? 'ativo' : ''} ${liberado ? '' : 'bloqueado'}"
                ${liberado ? `onclick="setEstudioCampo('${campo}', '${esc(item.id)}')"` : `disabled title="${esc(item.dica || 'Bloqueado')}"`}
            >
                ${liberado ? '' : Icons.svg('lock', 'ico', 12)}
                <span>${esc(label)}</span>
                ${liberado ? '' : `<small class="opt-dica">${esc(item.dica || '')}</small>`}
            </button>
        `;
    }).join('');

    document.getElementById('opt-acessorios').innerHTML =
        renderListaReq(AvatarStudio.ACESSORIOS, 'acessorio', rascunhoEstudio.avatar.acessorio);
    document.getElementById('opt-molduras').innerHTML =
        renderListaReq(AvatarStudio.MOLDURAS, 'moldura', rascunhoEstudio.avatar.moldura);
    document.getElementById('opt-temas').innerHTML =
        renderListaReq(AvatarStudio.TEMAS, 'temaPassaporte', rascunhoEstudio.temaPassaporte);
    document.getElementById('opt-titulos').innerHTML =
        renderListaReq(AvatarStudio.TITULOS, 'tituloEquipado', rascunhoEstudio.tituloEquipado);
}

function setEstudioCampo(campo, valor) {
    if (!rascunhoEstudio) return;
    if (['estilo', 'fundo', 'acessorio', 'moldura'].includes(campo)) {
        rascunhoEstudio.avatar[campo] = valor;
    } else {
        rascunhoEstudio[campo] = valor;
    }
    renderizarOpcoesEstudio();
}

function salvarEstudioPersonalizacao() {
    if (!alunoAtual || !rascunhoEstudio) return;
    rascunhoEstudio.apelido = document.getElementById('input-apelido').value.trim();
    rascunhoEstudio.mostrarNaVitrine = document.getElementById('chk-mostrar-vitrine').checked;

    const res = store.salvarPersonalizacaoAluno(alunoAtual.ra, rascunhoEstudio);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }

    fecharEstudioPersonalizacao();
    renderizarTudoAluno();
    UIEffects.toast('Avatar e Passaporte atualizados.', 'sucesso');
}

function baixarCartaoColecionavel() {
    if (!alunoAtual) return;
    const gam = store.calcularGamificacao(alunoAtual.ra);
    const personalizacao = store.getPersonalizacaoAluno(alunoAtual.ra);
    AvatarStudio.baixarCartaoPNG({ aluno: alunoAtual, gam, personalizacao });
    UIEffects.toast('Cartão Colecionável da sua Faixa baixado em PNG.', 'sucesso');
}

// ============================================================================
// 5. VITRINE & COMPARADOR DE FAIXAS
// ============================================================================
function renderizarVitrineLeitores() {
    const grid = document.getElementById('grid-vitrine');
    const vitrine = store.getVitrineLeitores();

    if (!vitrine.length) {
        grid.innerHTML = '<p class="vazio-msg">Nenhum leitor ativou a Vitrine ainda. Ative em "Personalizar" para aparecer com seu apelido.</p>';
        return;
    }

    grid.innerHTML = vitrine.map((v) => {
        const souEu = Boolean(v.ehProprio);
        const selosHTML = (v.destaques && v.destaques.length)
            ? `<div class="vitrine-destaques">
                ${v.destaques.slice(0, 3).map((c) => `
                    <span class="vitrine-pin" title="${esc(c.titulo)} (${esc(c.raridade)})">
                        ${Icons.svg(c.icone, 'ico', 12)}
                        <span>${esc(c.titulo)}</span>
                    </span>
                `).join('')}
               </div>`
            : '<div class="vitrine-destaques vazio"><span>Nenhuma insígnia fixada ainda</span></div>';

        return `
            <article class="vitrine-card ${souEu ? 'meu-card' : ''}">
                <div class="vitrine-topo">
                    ${AvatarStudio.renderAvatarSVG(v.avatar, 54)}
                    <div>
                        <strong>${esc(v.apelido)} ${souEu ? '<span class="tag-sua-turma">Você</span>' : ''}</strong>
                        <small>Nv. ${esc(v.nivelNum)} &bull; ${esc(v.titulo)} &bull; ${esc(v.turma)}</small>
                    </div>
                </div>
                <div class="vitrine-stats">
                    <span><strong>${esc(v.xp)}</strong> XP</span>
                    <span><strong>${esc(v.insignias)}/${esc(v.totalInsignias)}</strong> insígnias</span>
                    <span><strong>${esc(v.streakAtual)}x</strong> streak</span>
                </div>
                ${selosHTML}
                ${!souEu && alunoAtual ? `
                    <button type="button" class="btn-comparar" onclick="abrirComparador('${esc(v.idVitrine)}')">
                        Comparar Faixa
                    </button>
                ` : '<span class="vitrine-proprio-label">Seu perfil na Vitrine</span>'}
            </article>
        `;
    }).join('');
}

function abrirComparador(idVitrineColega) {
    if (!alunoAtual) return;
    const vitrine = store.getVitrineLeitores();
    const colega = vitrine.find((v) => v.idVitrine === idVitrineColega);
    if (!colega) return;

    const meuGam = store.calcularGamificacao(alunoAtual.ra);
    const meuPers = store.getPersonalizacaoAluno(alunoAtual.ra);

    const linhas = [
        { label: 'Experiência Total', eu: meuGam.xp, outro: colega.xp, sufixo: ' XP' },
        { label: 'Insígnias na Faixa', eu: meuGam.totalDesbloqueadas, outro: colega.insignias, sufixo: '' },
        { label: 'Páginas Lidas', eu: meuGam.paginasTotais, outro: colega.paginasTotais, sufixo: ' p.' },
        { label: 'Sequência no Prazo', eu: meuGam.streakAtual, outro: colega.streakAtual, sufixo: 'x' },
        { label: 'Gêneros Explorados', eu: meuGam.categoriasLidas, outro: colega.categoriasLidas, sufixo: '' }
    ];

    document.getElementById('conteudo-comparador').innerHTML = `
        <div class="comp-cabecalho">
            <div class="comp-pessoa">
                ${AvatarStudio.renderAvatarSVG(meuPers.avatar, 64)}
                <strong>${esc(meuPers.apelido)}</strong>
                <small>Nv. ${esc(meuGam.nivelAtual.nivel)} &bull; ${esc(meuGam.nivelAtual.nome)}</small>
            </div>
            <span class="comp-vs">VS</span>
            <div class="comp-pessoa">
                ${AvatarStudio.renderAvatarSVG(colega.avatar, 64)}
                <strong>${esc(colega.apelido)}</strong>
                <small>${esc(colega.nivel)}</small>
            </div>
        </div>
        <div class="comp-linhas">
            ${linhas.map((l) => {
                const max = Math.max(1, l.eu, l.outro);
                const pctEu = Math.round((l.eu / max) * 100);
                const pctOutro = Math.round((l.outro / max) * 100);
                return `
                    <div class="comp-linha">
                        <div class="comp-linha-topo">
                            <strong class="${l.eu >= l.outro ? 'vencedor' : ''}">${esc(l.eu)}${l.sufixo}</strong>
                            <span>${esc(l.label)}</span>
                            <strong class="${l.outro >= l.eu ? 'vencedor' : ''}">${esc(l.outro)}${l.sufixo}</strong>
                        </div>
                        <div class="comp-barras-duplas">
                            <div class="comp-trilha esq"><div class="comp-fill eu" style="width:${pctEu}%"></div></div>
                            <div class="comp-trilha dir"><div class="comp-fill outro" style="width:${pctOutro}%"></div></div>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;

    document.getElementById('modal-comparar').hidden = false;
}

function fecharComparador() {
    document.getElementById('modal-comparar').hidden = true;
}

// ============================================================================
// 6. ACERVO, EMPRÉSTIMOS, MURAL DE TURMAS & ÁUDIO
// ============================================================================
function renderizarPilulasCategorias() {
    const livros = store.getLivros();
    const categorias = ['Todas', ...new Set(livros.map((l) => l.categoria).filter(Boolean))];
    document.getElementById('pilulas-categorias').innerHTML = categorias.map((cat) => `
        <button
            type="button"
            class="pilula-cat ${cat === categoriaSelecionada ? 'ativa' : ''}"
            onclick="selecionarCategoria('${esc(cat)}')"
        >
            ${esc(cat)}
        </button>
    `).join('');
}

function selecionarCategoria(cat) {
    categoriaSelecionada = cat;
    renderizarPilulasCategorias();
    renderizarEstante();
}

function renderizarEstante() {
    const termo = (document.getElementById('filtro-acervo')?.value || '').trim().toLowerCase();
    const livros = store.getLivros().filter((l) => {
        const bateCat = categoriaSelecionada === 'Todas' || l.categoria === categoriaSelecionada;
        const bateBusca = `${l.codigo} ${l.titulo} ${l.autor} ${l.categoria}`.toLowerCase().includes(termo);
        return bateCat && bateBusca;
    });

    const grid = document.getElementById('grid-estante');
    if (!livros.length) {
        grid.innerHTML = '<p class="vazio-msg">Nenhum livro encontrado para este filtro.</p>';
        return;
    }

    grid.innerHTML = livros.map((l) => {
        const capa = ESTILO_CAPA[l.categoria] || ESTILO_CAPA.Default;
        const dispTexto = l.qtd > 1
            ? `${l.qtd} disponíveis`
            : (l.qtd === 1 ? 'Último exemplar' : 'Indisponível');
        const dispClasse = l.qtd > 1 ? 'ok' : (l.qtd === 1 ? 'aviso' : 'alerta');
        const temCapaReal = Boolean(l.capaUrl && /^(https?:\/\/|data:image\/)/i.test(l.capaUrl));

        return `
            <article class="livro-card">
                <div class="livro-capa ${temCapaReal ? 'com-foto' : ''}" style="background-color: ${capa.bg};">
                    <div class="livro-capa-topo">
                        <span class="livro-codigo">${esc(l.codigo)}</span>
                        <span class="livro-cat-tag">${esc(l.categoria)}</span>
                    </div>
                    <div class="livro-capa-midia">
                        ${temCapaReal
                            ? `<img class="livro-capa-foto" src="${esc(l.capaUrl)}" alt="Capa de ${esc(l.titulo)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-flex';"><span class="livro-icone-fallback" style="display:none;" aria-hidden="true">${Icons.svg(capa.icone, 'ico', 34)}</span>`
                            : `<span class="livro-icone-fallback" aria-hidden="true">${Icons.svg(capa.icone, 'ico', 34)}</span>`}
                    </div>
                </div>
                <div class="livro-corpo">
                    <h3>${esc(l.titulo)}</h3>
                    <p class="livro-autor">${esc(l.autor)}</p>
                    <p class="livro-meta">${esc(l.editora)} &bull; ${esc(l.paginas)} pág.</p>
                </div>
                <div class="livro-rodape">
                    <span class="pill-status ${dispClasse}">${esc(dispTexto)}</span>
                    <div class="livro-acoes-rodape">
                        <button
                            type="button"
                            class="btn-ouvir-card"
                            onclick="ouvirLivro('${esc(l.codigo)}')"
                            aria-label="Ouvir informações do livro ${esc(l.titulo)}"
                            title="Ouvir detalhes do livro"
                        >
                            ${Icons.svg('volume', 'ico', 15)}
                        </button>
                        <button
                            type="button"
                            class="btn-reservar"
                            onclick="solicitarReserva('${esc(l.codigo)}', '${esc(l.titulo)}')"
                        >
                            Reservar
                        </button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderizarMeusEmprestimos() {
    const container = document.getElementById('lista-meus-emprestimos');
    if (!alunoAtual) {
        container.innerHTML = '<p class="vazio-msg">Faça login com seu RA para ver seus empréstimos.</p>';
        return;
    }

    const meusEmp = store.getEmprestimos().filter((e) => e.ra === alunoAtual.ra);
    if (!meusEmp.length) {
        container.innerHTML = '<p class="vazio-msg">Você não possui empréstimos ativos no momento. Explore a aba Acervo.</p>';
        return;
    }

    container.innerHTML = meusEmp.map((emp) => {
        const diasRestantes = BibliotecaStore.diferencaDias(emp.dataLimite);
        let seloClasse = 'ok';
        let seloTexto = `Faltam ${diasRestantes} dias`;

        if (diasRestantes < 0) {
            seloClasse = 'alerta';
            seloTexto = `Atrasado há ${Math.abs(diasRestantes)} dia(s)`;
        } else if (diasRestantes === 0) {
            seloClasse = 'aviso pulso';
            seloTexto = 'Vence hoje';
        } else if (diasRestantes === 1) {
            seloClasse = 'aviso';
            seloTexto = 'Vence amanhã';
        }

        return `
            <div class="emprestimo-card">
                <div class="emp-info">
                    <strong>${esc(emp.tituloLivro)}</strong>
                    <small>Código ${esc(emp.codigoLivro)} &bull; Retirado em ${esc(BibliotecaStore.formatarDataBR(emp.dataRetirada))}</small>
                    <small>Devolver até: <strong>${esc(BibliotecaStore.formatarDataBR(emp.dataLimite))}</strong></small>
                </div>
                <div class="emp-acoes">
                    <span class="pill-status ${seloClasse}">${esc(seloTexto)}</span>
                    <button
                        type="button"
                        class="btn-renovar"
                        onclick="solicitarRenovacao('${esc(emp.codigoLivro)}', '${esc(emp.tituloLivro)}')"
                    >
                        Pedir Renovação
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function renderizarMinhasSolicitacoes() {
    const container = document.getElementById('lista-minhas-solicitacoes');
    if (!alunoAtual) {
        container.innerHTML = '';
        return;
    }

    const minhas = store.getSolicitacoes().filter((s) => s.ra === alunoAtual.ra);
    if (!minhas.length) {
        container.innerHTML = '<p class="vazio-msg">Nenhuma reserva ou pedido de renovação enviado ainda.</p>';
        return;
    }

    container.innerHTML = minhas.map((s) => {
        const cls = s.status === 'Aprovada' ? 'ok' : (s.status === 'Recusada' ? 'alerta' : 'aviso');
        return `
            <div class="solicitacao-item">
                <div>
                    <strong>${esc(s.tipo)}: ${esc(s.tituloLivro)}</strong>
                    <small>Enviado em ${esc(BibliotecaStore.formatarDataBR(s.data))}</small>
                </div>
                <span class="pill-status ${cls}">${esc(s.status)}</span>
            </div>
        `;
    }).join('');
}

function renderizarMuralTurmas() {
    const ranking = store.getRankingTurmas();
    const container = document.getElementById('mural-turmas');

    if (!ranking.length) {
        container.innerHTML = '<p class="vazio-msg">As turmas aparecerão aqui conforme os empréstimos forem concluídos.</p>';
        return;
    }

    const maxLeituras = Math.max(1, ...ranking.map((r) => r.totalLeituras));
    container.innerHTML = ranking.map((t, idx) => {
        const largura = Math.max(12, Math.round((t.totalLeituras / maxLeituras) * 100));
        const minhaTurma = alunoAtual && alunoAtual.turma === t.turma;

        return `
            <div class="turma-barra-item ${minhaTurma ? 'minha-turma' : ''}">
                <div class="turma-barra-topo">
                    <strong>
                        <span class="pos-turma">${idx + 1}º</span> ${esc(t.turma)}
                        ${minhaTurma ? '<span class="tag-sua-turma">Sua turma</span>' : ''}
                    </strong>
                    <span>${esc(t.totalLeituras)} leitura(s) &bull; média ${esc(t.mediaXP)} XP</span>
                </div>
                <div class="turma-trilha">
                    <div class="turma-fill" style="width: ${largura}%;"></div>
                </div>
            </div>
        `;
    }).join('');
}

function solicitarReserva(codigoLivro, tituloLivro) {
    if (!alunoAtual) {
        UIEffects.toast('Faça login com seu RA para reservar livros.', 'erro');
        return;
    }
    if (alunoAtual.suspenso) {
        UIEffects.toast('Sua conta está suspensa no momento.', 'erro');
        return;
    }

    store.criarSolicitacao({
        tipo: 'Reserva',
        ra: alunoAtual.ra,
        nomeUsuario: alunoAtual.nome,
        perfil: 'Aluno',
        codigoLivro,
        tituloLivro,
        detalhes: `Reserva pelo Portal do Aluno (${alunoAtual.turma})`
    });

    renderizarMinhasSolicitacoes();
    UIEffects.toast(`Reserva de "${tituloLivro}" enviada para a Sala de Leitura.`, 'sucesso');
}

function solicitarRenovacao(codigoLivro, tituloLivro) {
    if (!alunoAtual) return;

    store.criarSolicitacao({
        tipo: 'Renovação',
        ra: alunoAtual.ra,
        nomeUsuario: alunoAtual.nome,
        perfil: 'Aluno',
        codigoLivro,
        tituloLivro,
        detalhes: `Prorrogação (+${REGRAS_EMPRESTIMO.prazoAlunoDias} dias)`
    });

    renderizarMinhasSolicitacoes();
    UIEffects.toast(`Pedido de renovação para "${tituloLivro}" enviado.`, 'info');
}

function ouvirResumoPassaporte() {
    if (!alunoAtual || typeof AccessibilityManager === 'undefined') return;
    const gam = store.calcularGamificacao(alunoAtual.ra);
    const pers = store.getPersonalizacaoAluno(alunoAtual.ra);
    const texto = `Passaporte do Leitor de ${alunoAtual.nome}, apelido ${pers.apelido}. ` +
        `Nível ${gam.nivelAtual.nivel}, ${gam.nivelAtual.nome}, com ${gam.xp} de experiência e reputação ${gam.reputacao} de 100. ` +
        `Você conquistou ${gam.totalDesbloqueadas} de ${gam.conquistas.length} insígnias na Faixa Literária.`;
    AccessibilityManager.falar(texto);
}

function ouvirLivro(codigoLivro) {
    if (typeof AccessibilityManager === 'undefined') return;
    const l = store.getLivros().find((item) => item.codigo === codigoLivro);
    if (!l) return;
    const disp = l.qtd > 0 ? `${l.qtd} exemplar ou exemplares disponíveis` : 'atualmente indisponível';
    AccessibilityManager.falar(`Livro ${l.titulo}, de ${l.autor}. Editora ${l.editora}, categoria ${l.categoria}, ${l.paginas} páginas. Situação: ${disp}.`);
}

function renderizarTudoAluno() {
    renderizarPassaporte();
    renderizarMissoes();
    renderizarFiltrosTrilha();
    renderizarFaixaLiteraria();
    renderizarPilulasCategorias();
    renderizarEstante();
    renderizarMeusEmprestimos();
    renderizarMinhasSolicitacoes();
    renderizarVitrineLeitores();
    renderizarMuralTurmas();
}

hidratarIconesEstaticos();
renderizarTudoAluno();
BibliotecaStore.renderizarRodapeAutoria('rodape-autoria');

if (typeof store.sincronizarDaNuvem === 'function') {
    store.sincronizarDaNuvem().then((res) => {
        if (res && res.ok) {
            renderizarTudoAluno();
        }
    });
}
