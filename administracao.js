/**
 * ============================================================================
 * SALA DE LEITURA (ADMIN) — EDITORIAL, ZERO EMOJIS, QR OPCIONAL & PRODUTIVIDADE
 * ============================================================================
 */

const esc = BibliotecaStore.escaparHTML;
let textoComprovanteAtual = '';
let scannerQRInstancia = null;

function hidratarIconesAdmin() {
    const mapa = {
        'ico-brand-admin': Icons.svg('building', 'ico', 22),
        'ico-senha-admin': Icons.svg('key', 'ico', 14),
        'ico-sair-admin': Icons.svg('log-out', 'ico', 15),
        'kpi-ico-acervo': Icons.svg('book', 'ico', 22),
        'kpi-ico-ativos': Icons.svg('book-open', 'ico', 22),
        'kpi-ico-atrasos': Icons.svg('clock', 'ico', 22),
        'kpi-ico-solicitacoes': Icons.svg('inbox', 'ico', 22),
        'ico-h2-balcao': Icons.svg('book-open', 'ico', 18),
        'ico-btn-camera': Icons.svg('camera', 'ico', 16),
        'ico-h2-ativos': Icons.svg('clock', 'ico', 18),
        'ico-h2-cad-livro': Icons.svg('plus', 'ico', 18),
        'ico-btn-isbn': Icons.svg('search', 'ico', 16),
        'ico-btn-titulo': Icons.svg('book-open', 'ico', 15),
        'ico-btn-foto-capa': Icons.svg('upload', 'ico', 15),
        'ico-h2-acervo': Icons.svg('book', 'ico', 18),
        'ico-h2-temporada': Icons.svg('clock', 'ico', 18),
        'ico-h2-criar-missao': Icons.svg('target', 'ico', 18),
        'ico-h2-conta': Icons.svg('users', 'ico', 18),
        'ico-importar-csv': Icons.svg('file-spreadsheet', 'ico', 16),
        'ico-modelo-csv': Icons.svg('download', 'ico', 15),
        'ico-upload-csv': Icons.svg('upload', 'ico', 15),
        'ico-h2-lista-contas': Icons.svg('users', 'ico', 18),
        'ico-h2-suspensao': Icons.svg('alert', 'ico', 18),
        'ico-h2-historico': Icons.svg('history', 'ico', 18),
        'ico-btn-csv': Icons.svg('download', 'ico', 15),
        'ico-h2-auditoria': Icons.svg('shield', 'ico', 18),
        'ico-h2-solicitacoes': Icons.svg('inbox', 'ico', 18),
        'mob-adm-balcao': Icons.svg('book-open', 'ico', 18),
        'mob-adm-acervo': Icons.svg('book', 'ico', 18),
        'mob-adm-contas': Icons.svg('users', 'ico', 18),
        'mob-adm-pedidos': Icons.svg('inbox', 'ico', 18),
        'mob-adm-hist': Icons.svg('history', 'ico', 18)
    };
    Object.entries(mapa).forEach(([id, svg]) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = svg;
    });
}

// ==========================================
// 1. NAVEGAÇÃO POR ABAS & MODO QR CODE GLOBAL
// ==========================================
function abrirAba(idAba) {
    document.querySelectorAll('.aba-conteudo').forEach((aba) => aba.classList.remove('ativa'));
    document.querySelectorAll('.aba-btn').forEach((btn) => {
        const ativa = btn.dataset.aba === idAba;
        btn.classList.toggle('ativa', ativa);
        btn.setAttribute('aria-selected', String(ativa));
    });
    document.querySelectorAll('.mobile-nav-btn').forEach((btn) => {
        btn.classList.toggle('ativo', btn.dataset.aba === idAba);
    });

    const alvo = document.getElementById(idAba);
    if (alvo) alvo.classList.add('ativa');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function alternarModoQREscola() {
    const ativo = document.getElementById('toggle-qr-global').checked;
    store.salvarConfiguracoes({ usarQRCode: ativo });
    aplicarVisibilidadeQR();
    atualizarTudo();
    UIEffects.toast(
        ativo ? 'Modo QR Code da escola ativado.' : 'Modo QR Code desativado (operação por código digitado).',
        'info'
    );
}

function aplicarVisibilidadeQR() {
    const { usarQRCode } = store.getConfiguracoes();
    const toggle = document.getElementById('toggle-qr-global');
    if (toggle) toggle.checked = usarQRCode;

    const btnScanner = document.getElementById('btn-abrir-scanner-qr');
    if (btnScanner) btnScanner.style.display = usarQRCode ? 'inline-flex' : 'none';
}

// ==========================================
// 2. BALCÃO ÁGIL — DATAS & PREVIEW DO LEITOR
// ==========================================
function atualizarSugestaoDatas() {
    const inputRetirada = document.getElementById('emp-data-retirada');
    const inputLimite = document.getElementById('emp-data-limite');
    const raSelecionado = document.getElementById('emp-aluno').value;

    if (!inputRetirada.value) {
        inputRetirada.value = BibliotecaStore.hojeISO();
    }

    const leitor = store.buscarUsuarioPorRA(raSelecionado);
    const dias = leitor && leitor.permissao === 'Professor'
        ? REGRAS_EMPRESTIMO.prazoProfessorDias
        : REGRAS_EMPRESTIMO.prazoAlunoDias;

    inputLimite.value = BibliotecaStore.adicionarDiasISO(inputRetirada.value, dias);
    renderizarPreviewLeitor(leitor);
}

function renderizarPreviewLeitor(leitor) {
    const box = document.getElementById('preview-leitor');
    if (!leitor) {
        box.hidden = true;
        return;
    }

    const gam = store.calcularGamificacao(leitor.ra);
    const ativos = store.getEmprestimos().filter((e) => e.ra === leitor.ra).length;
    const rep = Number(leitor.reputacao ?? leitor.pontos ?? 100);
    const repBaixa = leitor.permissao === 'Aluno' && rep < REGRAS_EMPRESTIMO.reputacaoMinimaEmprestimo;
    const bloqueado = leitor.suspenso || repBaixa;

    box.hidden = false;
    box.className = `preview-leitor ${bloqueado ? 'bloqueado' : ''}`;
    box.innerHTML = `
        <div class="preview-leitor-info">
            <strong>${esc(leitor.nome)}</strong>
            <span>${esc(leitor.permissao)} &bull; ${esc(leitor.turma)} &bull; RA ${esc(leitor.ra)}</span>
        </div>
        <div class="preview-leitor-badges">
            ${leitor.permissao === 'Aluno' ? `<span class="tag-preview">Nv. ${esc(gam.nivelAtual.nivel)} (${esc(gam.xp)} XP)</span>` : ''}
            ${leitor.permissao === 'Aluno' ? `<span class="tag-preview">Reputação ${esc(rep)}/100</span>` : ''}
            <span class="tag-preview">${ativos} empréstimo(s) ativo(s)</span>
            <span class="tag-preview ${bloqueado ? 'tag-alerta' : 'tag-ok'}">
                ${leitor.suspenso ? `Suspenso: ${esc(leitor.motivoSuspensao)}` : (repBaixa ? 'Reputação abaixo de 40' : 'Liberado para retirada')}
            </span>
        </div>
    `;
}

document.getElementById('emp-aluno').addEventListener('change', atualizarSugestaoDatas);
document.getElementById('emp-data-retirada').addEventListener('change', atualizarSugestaoDatas);

// ==========================================
// 3. LIVROS: ISBN, UPLOAD DE CAPA, EDIÇÃO E ESTOQUE (+/-)
// ==========================================
function exibirPreviewCapa(url, mensagem = 'Pré-visualização da capa', alternativas = [], automatico = false) {
    const box = document.getElementById('preview-capa-isbn');
    const img = document.getElementById('img-preview-capa');
    const txt = document.getElementById('texto-fonte-isbn');

    const fila = [url, ...(Array.isArray(alternativas) ? alternativas : [])]
        .map((u) => String(u || '').trim())
        .filter((u, i, arr) => u && /^(https?:\/\/|data:image\/)/i.test(u) && arr.indexOf(u) === i);

    if (!fila.length) {
        img.removeAttribute('src');
        box.hidden = true;
        return;
    }

    let indice = 0;
    img.referrerPolicy = 'no-referrer';

    const tentarProxima = () => {
        if (indice >= fila.length) {
            img.removeAttribute('src');
            box.hidden = true;
            if (automatico) {
                document.getElementById('livro-capa-url').value = '';
                UIEffects.toast('Livro encontrado, mas sem capa disponível online. Você pode enviar uma foto da capa.', 'info');
            } else {
                UIEffects.toast('Não foi possível carregar a imagem da capa informada. Tente outra URL ou envie uma foto.', 'aviso');
            }
            return;
        }

        const atual = fila[indice++];
        img.onerror = tentarProxima;
        img.onload = () => {
            // Descarta placeholders invisíveis 1x1 retornados por algumas APIs
            if (img.naturalWidth <= 1 || img.naturalHeight <= 1) {
                tentarProxima();
                return;
            }
            document.getElementById('livro-capa-url').value = atual;
            txt.textContent = mensagem;
            box.hidden = false;
        };
        img.src = atual;
    };

    tentarProxima();
}

function atualizarPreviewCapaManual() {
    const url = document.getElementById('livro-capa-url').value.trim();
    if (!url) {
        limparCapaLivro();
        return;
    }
    exibirPreviewCapa(url, 'Capa carregada via URL');
}

function limparCapaLivro() {
    document.getElementById('livro-capa-url').value = '';
    const inputFoto = document.getElementById('input-foto-capa');
    if (inputFoto) inputFoto.value = '';
    const img = document.getElementById('img-preview-capa');
    img.removeAttribute('src');
    document.getElementById('preview-capa-isbn').hidden = true;
}

function carregarFotoCapa(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
        const imgTemp = new Image();
        imgTemp.onload = () => {
            // Redimensiona para até 240x360px em JPEG leve para não pesar no armazenamento
            const maxW = 240;
            const maxH = 360;
            const escala = Math.min(1, maxW / imgTemp.width, maxH / imgTemp.height);
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(imgTemp.width * escala);
            canvas.height = Math.round(imgTemp.height * escala);
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imgTemp, 0, 0, canvas.width, canvas.height);

            const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
            document.getElementById('livro-capa-url').value = dataUrl;
            exibirPreviewCapa(dataUrl, `Foto "${file.name}" carregada e otimizada.`);
            UIEffects.toast('Foto da capa carregada com sucesso.', 'sucesso');
        };
        imgTemp.src = reader.result;
    };
    reader.readAsDataURL(file);
}

async function buscarDadosPorISBN() {
    const isbnInput = document.getElementById('livro-isbn');
    const btn = document.getElementById('btn-buscar-isbn');

    const isbn = isbnInput.value.trim();
    if (!isbn) {
        UIEffects.toast('Digite um número ISBN de 10 ou 13 dígitos.', 'aviso');
        return;
    }

    btn.disabled = true;
    btn.querySelector('span:last-child').textContent = 'Buscando...';

    const res = await BibliotecaStore.buscarLivroPorISBN(isbn);
    btn.disabled = false;
    btn.querySelector('span:last-child').textContent = 'Buscar por ISBN';

    if (!res.ok) {
        UIEffects.toast(res.erro, 'aviso');
        return;
    }

    const d = res.dados;
    if (d.titulo) document.getElementById('livro-titulo').value = d.titulo;
    if (d.autor) document.getElementById('livro-autor').value = d.autor;
    if (d.editora) document.getElementById('livro-editora').value = d.editora;
    if (d.paginas) document.getElementById('livro-paginas').value = d.paginas;
    if (d.categoria) document.getElementById('livro-categoria').value = d.categoria;
    if (d.capaUrl || (Array.isArray(d.capasAlternativas) && d.capasAlternativas.length)) {
        exibirPreviewCapa(
            d.capaUrl,
            `Dados e capa carregados via ${res.fonte}.`,
            d.capasAlternativas || [],
            true
        );
    } else {
        limparCapaLivro();
    }

    const codInput = document.getElementById('livro-codigo');
    if (!codInput.value.trim()) {
        const proxNum = String(store.getLivros().length + 1).padStart(3, '0');
        codInput.value = `JOZ-${proxNum}`;
    }

    UIEffects.toast(`Livro encontrado via ${res.fonte}. Confira os campos e salve.`, 'sucesso');
}

let ultimasSugestoesBusca = [];

async function buscarLivroPorTitulo() {
    const termo = document.getElementById('livro-isbn').value.trim();
    const btn = document.getElementById('btn-buscar-texto');
    const box = document.getElementById('sugestoes-busca-livro');

    if (termo.length < 3) {
        UIEffects.toast('Digite pelo menos 3 caracteres do título ou autor no campo acima.', 'aviso');
        return;
    }

    btn.disabled = true;
    btn.querySelector('span:last-child').textContent = 'Buscando...';

    const res = await BibliotecaStore.buscarLivrosPorTexto(termo);
    btn.disabled = false;
    btn.querySelector('span:last-child').textContent = 'Buscar por Título/Autor';

    if (!res.ok) {
        box.hidden = true;
        UIEffects.toast(res.erro, 'aviso');
        return;
    }

    ultimasSugestoesBusca = res.itens;
    box.innerHTML = `
        <div class="sugestoes-topo">
            <strong>Selecione o livro encontrado para preencher o formulário:</strong>
            <button type="button" class="btn-outline-sm" onclick="document.getElementById('sugestoes-busca-livro').hidden=true">Fechar</button>
        </div>
        <div class="sugestoes-lista">
            ${res.itens.map((item, i) => `
                <button type="button" class="sugestao-item" onclick="aplicarSugestaoLivro(${i})">
                    ${item.capaUrl ? `<img src="${esc(item.capaUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}
                    <div>
                        <strong>${esc(item.titulo)}</strong>
                        <small>${esc(item.autor)}${item.editora ? ` • ${esc(item.editora)}` : ''}${item.isbn ? ` • ISBN ${esc(item.isbn)}` : ''}</small>
                    </div>
                </button>
            `).join('')}
        </div>
    `;
    box.hidden = false;
}

function aplicarSugestaoLivro(idx) {
    const d = ultimasSugestoesBusca[idx];
    if (!d) return;

    document.getElementById('livro-isbn').value = d.isbn || '';
    document.getElementById('livro-titulo').value = d.titulo || '';
    document.getElementById('livro-autor').value = d.autor || '';
    document.getElementById('livro-editora').value = d.editora || '';
    document.getElementById('livro-paginas').value = d.paginas || 120;
    document.getElementById('livro-categoria').value = d.categoria || 'Literatura';
    if (d.capaUrl) {
        document.getElementById('livro-capa-url').value = d.capaUrl;
        exibirPreviewCapa(d.capaUrl, 'Dados e capa selecionados da busca por título.');
    }

    const codInput = document.getElementById('livro-codigo');
    if (!codInput.value.trim()) {
        const proxNum = String(store.getLivros().length + 1).padStart(3, '0');
        codInput.value = `JOZ-${proxNum}`;
    }

    document.getElementById('sugestoes-busca-livro').hidden = true;
    UIEffects.toast('Dados do livro preenchidos. Confira a quantidade e salve.', 'sucesso');
}

document.getElementById('form-livro').addEventListener('submit', (e) => {
    e.preventDefault();

    const editIndex = Number(document.getElementById('livro-edit-index').value);
    const dadosLivro = {
        codigo: document.getElementById('livro-codigo').value,
        isbn: document.getElementById('livro-isbn').value,
        titulo: document.getElementById('livro-titulo').value,
        autor: document.getElementById('livro-autor').value,
        editora: document.getElementById('livro-editora').value,
        paginas: document.getElementById('livro-paginas').value,
        categoria: document.getElementById('livro-categoria').value,
        capaUrl: document.getElementById('livro-capa-url').value,
        usarQRCode: document.getElementById('livro-usar-qr').checked,
        qtd: document.getElementById('livro-qtd').value
    };

    const resultado = editIndex >= 0
        ? store.atualizarLivro(editIndex, dadosLivro)
        : store.adicionarLivro(dadosLivro);

    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }

    cancelarEdicaoLivro();
    atualizarTudo();
    UIEffects.toast(
        editIndex >= 0 ? `Livro "${resultado.livro.titulo}" atualizado.` : `Livro "${resultado.livro.titulo}" cadastrado no acervo.`,
        'sucesso'
    );
});

function editarLivro(index) {
    const l = store.getLivros()[index];
    if (!l) return;

    document.getElementById('livro-edit-index').value = index;
    document.getElementById('livro-codigo').value = l.codigo;
    document.getElementById('livro-isbn').value = l.isbn || '';
    document.getElementById('livro-titulo').value = l.titulo;
    document.getElementById('livro-autor').value = l.autor;
    document.getElementById('livro-editora').value = l.editora;
    document.getElementById('livro-paginas').value = l.paginas;
    document.getElementById('livro-categoria').value = l.categoria;
    document.getElementById('livro-qtd').value = l.qtd;
    document.getElementById('livro-capa-url').value = l.capaUrl || '';
    document.getElementById('livro-usar-qr').checked = l.usarQRCode !== false;
    if (l.capaUrl) {
        exibirPreviewCapa(l.capaUrl, 'Capa atual do livro');
    } else {
        limparCapaLivro();
    }

    document.getElementById('titulo-form-livro').innerHTML = `${Icons.svg('edit', 'ico', 18)}<span>Editar Livro do Acervo</span>`;
    document.getElementById('btn-salvar-livro').textContent = 'Salvar Alterações';
    document.getElementById('btn-cancelar-livro').style.display = 'inline-block';
    document.getElementById('form-livro').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function cancelarEdicaoLivro() {
    document.getElementById('form-livro').reset();
    document.getElementById('livro-edit-index').value = '-1';
    document.getElementById('livro-isbn').value = '';
    document.getElementById('livro-usar-qr').checked = true;
    document.getElementById('preview-capa-isbn').hidden = true;
    document.getElementById('titulo-form-livro').innerHTML = `${Icons.svg('plus', 'ico', 18)}<span>Cadastrar Novo Livro no Acervo</span>`;
    document.getElementById('btn-salvar-livro').textContent = 'Cadastrar Livro';
    document.getElementById('btn-cancelar-livro').style.display = 'none';
}

function ajustarEstoque(index, delta) {
    const res = store.ajustarEstoqueLivro(index, delta);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }
    atualizarTudo();
}

function removerLivro(index) {
    if (!confirm('Deseja realmente excluir este livro do acervo?')) return;
    const resultado = store.removerLivro(index);
    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }
    atualizarTudo();
    UIEffects.toast('Livro removido do acervo.', 'info');
}

// ==========================================
// 4. CONTAS DE ALUNOS & IMPORTAÇÃO EM LOTE CSV
// ==========================================
document.getElementById('form-usuario').addEventListener('submit', (e) => {
    e.preventDefault();

    const editIndex = Number(document.getElementById('user-edit-index').value);
    const resultado = store.salvarUsuario({
        nome: document.getElementById('user-nome').value,
        ra: document.getElementById('user-ra').value,
        turma: document.getElementById('user-turma').value,
        permissao: document.getElementById('user-permissao').value,
        reputacao: document.getElementById('user-pontos').value,
        senhaTemporaria: document.getElementById('user-senha-temp').value
    }, editIndex);

    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }

    cancelarEdicaoUsuario();
    atualizarTudo();

    if (resultado.senhaTemporaria) {
        UIEffects.toast(
            `Conta criada. Senha temporária para ${resultado.usuario.nome}: ${resultado.senhaTemporaria}`,
            'sucesso',
            6500
        );
    } else {
        UIEffects.toast('Informações da conta atualizadas.', 'sucesso');
    }
});

function editarUsuario(index) {
    const u = store.getUsuarios()[index];
    if (!u) return;

    document.getElementById('user-edit-index').value = index;
    document.getElementById('user-nome').value = u.nome;
    document.getElementById('user-ra').value = u.ra;
    document.getElementById('user-turma').value = u.turma;
    document.getElementById('user-permissao').value = u.permissao;
    document.getElementById('user-pontos').value = u.reputacao ?? u.pontos ?? 100;
    document.getElementById('user-senha-temp').value = '';

    document.getElementById('titulo-form-usuario').innerHTML = `${Icons.svg('edit', 'ico', 18)}<span>Editar Conta</span>`;
    document.getElementById('btn-salvar-usuario').textContent = 'Salvar Alterações';
    document.getElementById('btn-cancelar-edicao').style.display = 'inline-block';
}

function cancelarEdicaoUsuario() {
    document.getElementById('form-usuario').reset();
    document.getElementById('user-edit-index').value = '-1';
    document.getElementById('user-pontos').value = REGRAS_EMPRESTIMO.pontosIniciais;
    document.getElementById('titulo-form-usuario').innerHTML = `${Icons.svg('users', 'ico', 18)}<span>Criar Conta de Aluno ou Leitor</span>`;
    document.getElementById('btn-salvar-usuario').textContent = 'Criar Conta';
    document.getElementById('btn-cancelar-edicao').style.display = 'none';
}

function resetarSenhaConta(ra, nome) {
    if (!confirm(`Redefinir a senha de ${nome} (RA: ${ra}) para uma nova senha temporária?`)) return;

    const res = store.redefinirSenhaTemporaria(ra);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }
    atualizarTudo();
    UIEffects.toast(`Nova senha temporária de ${nome}: ${res.senhaTemporaria}`, 'aviso', 6500);
}

function removerUsuario(index) {
    if (!confirm('Deseja realmente excluir esta conta?')) return;
    const resultado = store.removerUsuario(index);
    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }
    atualizarTudo();
    UIEffects.toast('Conta removida.', 'info');
}

function baixarModeloCSV() {
    const modelo = '\uFEFFRA;Nome;Turma\r\n2026301;Ana Clara Ferreira;3ª Série A\r\n2026302;Pedro Henrique Silva;3ª Série A\r\n';
    const blob = new Blob([modelo], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modelo-importacao-alunos-jozineide.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
}

function carregarArquivoCSV(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
        document.getElementById('texto-csv-alunos').value = reader.result || '';
        UIEffects.toast(`Arquivo "${file.name}" carregado. Clique em "Importar Alunos".`, 'info');
    };
    reader.readAsText(file, 'UTF-8');
}

function executarImportacaoCSV() {
    const texto = document.getElementById('texto-csv-alunos').value;
    const res = store.importarAlunosCSV(texto);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }
    document.getElementById('texto-csv-alunos').value = '';
    atualizarTudo();
    UIEffects.toast(
        `${res.importados} aluno(s) importado(s) com senha temporária automática (${res.ignorados} ignorado(s)).`,
        res.importados > 0 ? 'sucesso' : 'aviso',
        5500
    );
}

// ==========================================
// 5. EMPRÉSTIMOS, DEVOLUÇÕES & COMPROVANTE
// ==========================================
document.getElementById('form-emprestimo').addEventListener('submit', (e) => {
    e.preventDefault();

    const resultado = store.registrarEmprestimo({
        ra: document.getElementById('emp-aluno').value,
        codigoLivro: document.getElementById('emp-livro').value,
        dataRetirada: document.getElementById('emp-data-retirada').value,
        dataLimite: document.getElementById('emp-data-limite').value
    });

    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }

    e.target.reset();
    document.getElementById('preview-leitor').hidden = true;
    atualizarTudo();
    atualizarSugestaoDatas();
    UIEffects.toast(`Retirada de "${resultado.emprestimo.tituloLivro}" confirmada.`, 'sucesso');
});

function registrarDevolucao(idEmprestimo) {
    const resultado = store.registrarDevolucao(idEmprestimo);
    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }
    atualizarTudo();
    if (resultado.noPrazo) {
        UIEffects.celebrar();
        UIEffects.toast(`Devolução registrada: ${resultado.obs}`, 'sucesso');
    } else {
        UIEffects.toast(`Devolução registrada: ${resultado.obs}`, 'aviso');
    }
}

function abrirComprovanteEmprestimo(idEmprestimo) {
    const emp = store.getEmprestimos().find((e) => e.id === Number(idEmprestimo));
    if (!emp) return;

    const protocolo = `#${String(emp.id).slice(-4)}`;
    textoComprovanteAtual = [
        'COMPROVANTE DE EMPRÉSTIMO — BIBLIOTECA JOZINEIDE',
        `Protocolo: ${protocolo}`,
        `Leitor: ${emp.nomeAluno} (RA: ${emp.ra})`,
        `Livro: ${emp.tituloLivro} (${emp.codigoLivro})`,
        `Data da Retirada: ${BibliotecaStore.formatarDataBR(emp.dataRetirada)}`,
        `Devolução até: ${BibliotecaStore.formatarDataBR(emp.dataLimite)}`
    ].join('\n');

    document.getElementById('area-impressao-recibo').innerHTML = `
        <div class="recibo-topo">
            <strong>BIBLIOTECA JOZINEIDE</strong>
            <span>Comprovante de Empréstimo &bull; ${esc(protocolo)}</span>
        </div>
        <dl class="recibo-dados">
            <div><dt>Leitor</dt><dd>${esc(emp.nomeAluno)} (RA ${esc(emp.ra)})</dd></div>
            <div><dt>Livro</dt><dd>${esc(emp.tituloLivro)} (${esc(emp.codigoLivro)})</dd></div>
            <div><dt>Retirada</dt><dd>${esc(BibliotecaStore.formatarDataBR(emp.dataRetirada))}</dd></div>
            <div><dt>Devolução até</dt><dd><strong>${esc(BibliotecaStore.formatarDataBR(emp.dataLimite))}</strong></dd></div>
        </dl>
    `;
    document.getElementById('modal-comprovante').hidden = false;
}

function abrirComprovanteHistorico(index) {
    const h = store.getHistorico()[index];
    if (!h) return;

    textoComprovanteAtual = [
        'COMPROVANTE DE DEVOLUÇÃO — BIBLIOTECA JOZINEIDE',
        `Leitor: ${h.nomeAluno} (RA: ${h.ra})`,
        `Livro: ${h.tituloLivro} (${h.codigoLivro || '-'})`,
        `Retirada: ${BibliotecaStore.formatarDataBR(h.dataRetirada)}`,
        `Devolvido em: ${BibliotecaStore.formatarDataBR(h.dataDevolucao)}`,
        `Situação: ${h.obs}`
    ].join('\n');

    document.getElementById('area-impressao-recibo').innerHTML = `
        <div class="recibo-topo">
            <strong>BIBLIOTECA JOZINEIDE</strong>
            <span>Comprovante de Devolução</span>
        </div>
        <dl class="recibo-dados">
            <div><dt>Leitor</dt><dd>${esc(h.nomeAluno)} (RA ${esc(h.ra)})</dd></div>
            <div><dt>Livro</dt><dd>${esc(h.tituloLivro)} (${esc(h.codigoLivro || '-')})</dd></div>
            <div><dt>Retirada</dt><dd>${esc(BibliotecaStore.formatarDataBR(h.dataRetirada))}</dd></div>
            <div><dt>Devolvido em</dt><dd><strong>${esc(BibliotecaStore.formatarDataBR(h.dataDevolucao))}</strong></dd></div>
            <div><dt>Observação</dt><dd>${esc(h.obs)}</dd></div>
        </dl>
    `;
    document.getElementById('modal-comprovante').hidden = false;
}

function fecharModalComprovante() {
    document.getElementById('modal-comprovante').hidden = true;
}

function copiarTextoComprovante() {
    if (!textoComprovanteAtual) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textoComprovanteAtual)
            .then(() => UIEffects.toast('Comprovante copiado para a área de transferência.', 'sucesso'))
            .catch(() => UIEffects.toast('Não foi possível copiar automaticamente.', 'aviso'));
    }
}

function imprimirModal(idArea) {
    document.querySelectorAll('.area-impressao-ativa').forEach((el) => el.classList.remove('area-impressao-ativa'));
    const alvo = document.getElementById(idArea);
    if (alvo) alvo.classList.add('area-impressao-ativa');
    window.print();
}

// ==========================================
// 6. SUSPENSÕES E SOLICITAÇÕES
// ==========================================
document.getElementById('form-suspensao').addEventListener('submit', (e) => {
    e.preventDefault();
    const resultado = store.aplicarSuspensao(
        document.getElementById('susp-aluno').value,
        document.getElementById('susp-motivo').value,
        document.getElementById('susp-dias').value
    );
    if (!resultado.ok) {
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }
    e.target.reset();
    atualizarTudo();
    UIEffects.toast('Suspensão aplicada.', 'aviso');
});

function encerrarSuspensao(ra) {
    store.encerrarSuspensao(ra);
    atualizarTudo();
    UIEffects.toast('Suspensão encerrada. Aluno liberado.', 'sucesso');
}

function responderSolicitacao(id, status) {
    const res = store.atualizarStatusSolicitacao(id, status);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }
    atualizarTudo();
    UIEffects.toast(`Solicitação marcada como ${status}.`, status === 'Aprovada' ? 'sucesso' : 'info');
}

// ==========================================
// 7. ATUALIZAÇÃO DE KPIs, SELECTS E TABELAS
// ==========================================
function atualizarKPIs() {
    const livros = store.getLivros();
    const emprestimos = store.getEmprestimos();
    const solicitacoes = store.getSolicitacoes();
    const hoje = BibliotecaStore.hojeISO();

    const totalExemplares = livros.reduce((acc, l) => acc + Number(l.qtd || 0), 0);
    const totalAtrasos = emprestimos.filter((e) => hoje > e.dataLimite).length;
    const totalPendentes = solicitacoes.filter((s) => s.status === 'Pendente').length;

    document.getElementById('kpi-acervo').textContent = totalExemplares;
    document.getElementById('kpi-ativos').textContent = emprestimos.length;
    document.getElementById('kpi-atrasos').textContent = totalAtrasos;
    document.getElementById('kpi-solicitacoes').textContent = totalPendentes;

    document.getElementById('kpi-card-atrasos').classList.toggle('tem-alerta', totalAtrasos > 0);

    const badge = document.getElementById('badge-pendentes');
    badge.textContent = totalPendentes;
    badge.style.display = totalPendentes > 0 ? 'inline-block' : 'none';
}

function atualizarSelectsBalcao() {
    const filtroLeitor = (document.getElementById('filtro-balcao-leitor')?.value || '').trim().toLowerCase();
    const filtroLivro = (document.getElementById('filtro-balcao-livro')?.value || '').trim().toLowerCase();
    const selectLeitor = document.getElementById('emp-aluno');
    const selectLivro = document.getElementById('emp-livro');
    const valorLeitorAnterior = selectLeitor.value;
    const valorLivroAnterior = selectLivro.value;

    const leitores = store.getUsuarios().filter((u) =>
        ['Aluno', 'Professor'].includes(u.permissao) &&
        `${u.nome} ${u.ra} ${u.turma}`.toLowerCase().includes(filtroLeitor)
    );

    selectLeitor.innerHTML = '<option value="">Selecione o Leitor...</option>' + leitores.map((u) => `
        <option value="${esc(u.ra)}">${esc(u.nome)} (${esc(u.permissao)} — RA: ${esc(u.ra)})</option>
    `).join('');
    if (leitores.some((u) => u.ra === valorLeitorAnterior)) selectLeitor.value = valorLeitorAnterior;

    const livros = store.getLivros().filter((l) =>
        l.qtd > 0 &&
        `${l.codigo} ${l.titulo} ${l.autor}`.toLowerCase().includes(filtroLivro)
    );

    selectLivro.innerHTML = '<option value="">Selecione o Livro...</option>' + livros.map((l) => `
        <option value="${esc(l.codigo)}">${esc(l.titulo)} (${esc(l.codigo)}) — ${esc(l.qtd)} un.</option>
    `).join('');
    if (livros.some((l) => l.codigo === valorLivroAnterior)) selectLivro.value = valorLivroAnterior;
}

function atualizarTabelaLivros() {
    const { usarQRCode } = store.getConfiguracoes();
    const termo = (document.getElementById('filtro-tabela-livros')?.value || '').trim().toLowerCase();
    const filtrados = store.getLivros()
        .map((l, idx) => ({ l, idx }))
        .filter(({ l }) => `${l.codigo} ${l.titulo} ${l.autor} ${l.categoria}`.toLowerCase().includes(termo));

    document.getElementById('tabela-livros-body').innerHTML = filtrados.length ? filtrados.map(({ l, idx }) => {
        const permiteQR = usarQRCode && l.usarQRCode !== false;
        const temFoto = Boolean(l.capaUrl && /^(https?:\/\/|data:image\/)/i.test(l.capaUrl));
        return `
            <tr>
                <td class="col-codigo"><strong>${esc(l.codigo)}</strong></td>
                <td>
                    <div class="celula-livro-titulo">
                        ${temFoto
                            ? `<img class="thumb-livro" src="${esc(l.capaUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'thumb-livro-fallback'}))">`
                            : `<span class="thumb-livro-fallback" aria-hidden="true">${Icons.svg('book', 'ico', 14)}</span>`}
                        <span>${esc(l.titulo)}</span>
                    </div>
                </td>
                <td>${esc(l.autor)}</td>
                <td>${esc(l.editora)}</td>
                <td class="col-nowrap">${esc(l.paginas)} p.</td>
                <td>${esc(l.categoria)}</td>
                <td>
                    <div class="estoque-ctrl">
                        <button type="button" class="btn-qtd" onclick="ajustarEstoque(${idx}, -1)" aria-label="Diminuir estoque">${Icons.svg('minus', 'ico', 13)}</button>
                        <strong class="${l.qtd > 0 ? 'status-ok' : 'status-atraso'}">${esc(l.qtd)}</strong>
                        <button type="button" class="btn-qtd" onclick="ajustarEstoque(${idx}, 1)" aria-label="Aumentar estoque">${Icons.svg('plus', 'ico', 13)}</button>
                    </div>
                </td>
                <td class="celula-acoes">
                    <button class="btn-editar inline-ico" onclick="editarLivro(${idx})" title="Editar livro">${Icons.svg('edit', 'ico', 13)}<span>Editar</span></button>
                    ${permiteQR ? `<button class="btn-outline-sm inline-ico" onclick="abrirEtiquetaQR('${esc(l.codigo)}', '${esc(l.titulo)}')" title="Gerar etiqueta QR Code">${Icons.svg('qr-code', 'ico', 13)}<span>QR</span></button>` : ''}
                    <button class="btn-perigo btn-sm" onclick="removerLivro(${idx})">Excluir</button>
                </td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="8">Nenhum livro encontrado.</td></tr>';
}

function atualizarTudo() {
    const usuarios = store.getUsuarios();
    const emprestimos = store.getEmprestimos();
    const historico = store.getHistorico();
    const solicitacoes = store.getSolicitacoes();

    atualizarKPIs();
    atualizarSelectsBalcao();
    atualizarTabelaLivros();

    // TABELA DE USUÁRIOS
    document.getElementById('tabela-usuarios-body').innerHTML = usuarios.length ? usuarios.map((u, i) => {
        const gamU = u.permissao === 'Aluno' ? store.calcularGamificacao(u.ra) : null;
        const repU = Number(u.reputacao ?? u.pontos ?? 100);
        return `
        <tr>
            <td><strong>${esc(u.ra)}</strong></td>
            <td>${esc(u.nome)}</td>
            <td>${esc(u.turma)}</td>
            <td>${esc(u.permissao)}</td>
            <td>
                ${u.permissao === 'Aluno'
                    ? `<strong>Nv. ${esc(gamU.nivelAtual.nivel)}</strong> (${esc(gamU.xp)} XP)<small class="sub-acesso">Reputação: ${esc(repU)}/100</small>`
                    : '—'}
            </td>
            <td>
                <span class="${u.suspenso || (u.permissao === 'Aluno' && repU < REGRAS_EMPRESTIMO.reputacaoMinimaEmprestimo) ? 'status-suspenso' : 'status-ok'}">
                    ${u.suspenso ? 'Suspenso' : (u.permissao === 'Aluno' && repU < REGRAS_EMPRESTIMO.reputacaoMinimaEmprestimo ? 'Reputação baixa' : 'Regular')}
                </span>
                ${u.permissao === 'Aluno' ? `<small class="sub-acesso">${u.precisaTrocarSenha ? '1º acesso pendente' : 'Senha pessoal ativa'}</small>` : ''}
            </td>
            <td class="celula-acoes">
                <button class="btn-editar" onclick="editarUsuario(${i})">Editar</button>
                <button class="btn-reset inline-ico" onclick="resetarSenhaConta('${esc(u.ra)}', '${esc(u.nome)}')" title="Gerar nova senha temporária">${Icons.svg('key', 'ico', 13)}<span>Resetar</span></button>
                <button class="btn-perigo btn-sm" onclick="removerUsuario(${i})">Excluir</button>
            </td>
        </tr>
    `;
    }).join('') : '<tr><td colspan="7">Nenhuma conta cadastrada.</td></tr>';

    // TABELA DE EMPRÉSTIMOS ATIVOS
    const hoje = BibliotecaStore.hojeISO();
    document.getElementById('tabela-emprestimos-body').innerHTML = emprestimos.length ? emprestimos.map((emp) => {
        const atrasado = hoje > emp.dataLimite;
        const leitor = store.buscarUsuarioPorRA(emp.ra);
        const perfil = emp.perfilLeitor || (leitor ? leitor.permissao : 'Aluno');
        return `
            <tr>
                <td>#${esc(String(emp.id).slice(-4))}</td>
                <td><strong>${esc(emp.nomeAluno)}</strong> (${esc(emp.ra)})</td>
                <td>${esc(perfil)}</td>
                <td><strong>${esc(emp.tituloLivro)}</strong> (${esc(emp.codigoLivro)})</td>
                <td>${esc(BibliotecaStore.formatarDataBR(emp.dataRetirada))}</td>
                <td><strong>${esc(BibliotecaStore.formatarDataBR(emp.dataLimite))}</strong></td>
                <td class="${atrasado ? 'status-atraso' : 'status-ok'}">${atrasado ? 'Em atraso' : 'No prazo'}</td>
                <td class="celula-acoes">
                    <button class="btn-devolver" onclick="registrarDevolucao(${emp.id})">Devolver</button>
                    <button class="btn-outline-sm inline-ico" onclick="abrirComprovanteEmprestimo(${emp.id})" title="Ver comprovante">${Icons.svg('receipt', 'ico', 13)}<span>Recibo</span></button>
                </td>
            </tr>
        `;
    }).join('') : '<tr><td colspan="8">Nenhum empréstimo ativo no momento.</td></tr>';

    // TABELA DE SUSPENSÕES
    const suspensos = usuarios.filter((u) => u.suspenso);
    document.getElementById('tabela-suspensoes-body').innerHTML = suspensos.length ? suspensos.map((u) => `
        <tr>
            <td><strong>${esc(u.nome)}</strong></td>
            <td>${esc(u.ra)}</td>
            <td>${esc(u.motivoSuspensao)}</td>
            <td>${esc(u.diasSuspensao)} dias</td>
            <td>
                <button class="btn-devolver" onclick="encerrarSuspensao('${esc(u.ra)}')">Encerrar</button>
            </td>
        </tr>
    `).join('') : '<tr><td colspan="5">Nenhum aluno suspenso.</td></tr>';

    // TABELA DE HISTÓRICO
    document.getElementById('tabela-historico-body').innerHTML = historico.length ? historico.map((h, idx) => `
        <tr>
            <td><strong>${esc(h.nomeAluno)}</strong></td>
            <td>${esc(h.ra)}</td>
            <td>${esc(h.tituloLivro)} (${esc(h.codigoLivro || '-')})</td>
            <td>${esc(BibliotecaStore.formatarDataBR(h.dataRetirada))}</td>
            <td>${esc(BibliotecaStore.formatarDataBR(h.dataLimite))}</td>
            <td>${esc(BibliotecaStore.formatarDataBR(h.dataDevolucao))}</td>
            <td>${esc(h.obs)}</td>
            <td>
                <button class="btn-outline-sm inline-ico" onclick="abrirComprovanteHistorico(${idx})">${Icons.svg('receipt', 'ico', 13)}<span>Recibo</span></button>
            </td>
        </tr>
    `).join('') : '<tr><td colspan="8">Nenhuma devolução registrada.</td></tr>';

    // TABELA DE SOLICITAÇÕES
    document.getElementById('tabela-solicitacoes-body').innerHTML = solicitacoes.length ? solicitacoes.map((s) => `
        <tr>
            <td><strong>${esc(s.tipo)}</strong></td>
            <td>${esc(s.nomeUsuario)} (${esc(s.ra)})</td>
            <td>${esc(s.tituloLivro || '-')} ${s.codigoLivro ? `(${esc(s.codigoLivro)})` : ''}</td>
            <td>${esc(s.detalhes || '-')}</td>
            <td>${esc(BibliotecaStore.formatarDataBR(s.data))}</td>
            <td class="${s.status === 'Recusada' ? 'status-atraso' : 'status-ok'}">${esc(s.status)}</td>
            <td class="celula-acoes">
                ${s.status === 'Pendente'
                    ? `<button class="btn-devolver" onclick="responderSolicitacao(${s.id}, 'Aprovada')">Aprovar</button>
                       <button class="btn-perigo btn-sm" onclick="responderSolicitacao(${s.id}, 'Recusada')">Recusar</button>`
                    : 'Concluída'}
            </td>
        </tr>
    `).join('') : '<tr><td colspan="7">Nenhuma solicitação recebida até o momento.</td></tr>';

    // SELECT DE ALUNOS PARA SUSPENSÃO
    const opcoesAlunos = usuarios
        .filter((u) => u.permissao === 'Aluno')
        .map((u) => `<option value="${esc(u.ra)}">${esc(u.nome)} — RA: ${esc(u.ra)}</option>`)
        .join('');
    document.getElementById('susp-aluno').innerHTML = '<option value="">Selecione o Aluno...</option>' + opcoesAlunos;

    // AUDITORIA
    const auditoria = store.getAuditoria();
    const tbodyAuditoria = document.getElementById('tabela-auditoria-body');
    if (tbodyAuditoria) {
        tbodyAuditoria.innerHTML = auditoria.length ? auditoria.slice(0, 30).map((log) => `
            <tr>
                <td>${esc(log.dataHora)}</td>
                <td><strong>${esc(log.ator)}</strong></td>
                <td><span class="tag-auditoria">${esc(log.acao)}</span></td>
                <td>${esc(log.detalhes)}</td>
            </tr>
        `).join('') : '<tr><td colspan="4">Nenhum evento registrado.</td></tr>';
    }

    // TEMPORADA E MISSÕES (ABA 6)
    atualizarAbaMissoes();
}

// ==========================================
// 7B. TEMPORADA E CRIADOR DE MISSÕES (ABA 6)
// ==========================================
function atualizarCampoCategoriaMissao() {
    const tipo = document.getElementById('missao-tipo')?.value;
    const inputCat = document.getElementById('missao-categoria');
    if (!inputCat) return;
    const precisa = tipo === 'categoria_especifica';
    inputCat.style.display = precisa ? 'block' : 'none';
    inputCat.required = precisa;
}

const formNovaTemporada = document.getElementById('form-nova-temporada');
if (formNovaTemporada) {
    formNovaTemporada.addEventListener('submit', (e) => {
        e.preventDefault();
        const nome = document.getElementById('input-nome-temporada').value.trim();
        if (!confirm(`Iniciar a nova temporada "${nome}"?\n\nAs missões passarão a contar leituras a partir de hoje, mantendo XP, Níveis e Insígnias dos alunos intactos.`)) {
            return;
        }
        const res = store.iniciarNovaTemporada(nome);
        if (!res.ok) {
            UIEffects.toast(res.erro, 'erro');
            return;
        }
        e.target.reset();
        atualizarTudo();
        UIEffects.toast(`Nova temporada "${res.temporada.nome}" iniciada!`, 'sucesso');
    });
}

const formMissao = document.getElementById('form-missao');
if (formMissao) {
    formMissao.addEventListener('submit', (e) => {
        e.preventDefault();
        const res = store.criarMissaoAdmin({
            titulo: document.getElementById('missao-titulo').value,
            tipo: document.getElementById('missao-tipo').value,
            categoriaAlvo: document.getElementById('missao-categoria').value,
            meta: document.getElementById('missao-meta').value,
            xp: document.getElementById('missao-xp').value
        });
        if (!res.ok) {
            UIEffects.toast(res.erro, 'erro');
            return;
        }
        e.target.reset();
        atualizarCampoCategoriaMissao();
        atualizarTudo();
        UIEffects.toast(`Missão "${res.missao.titulo}" criada para os alunos!`, 'sucesso');
    });
}

function alternarStatusMissao(id) {
    const res = store.alternarMissaoAtiva(id);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }
    atualizarTudo();
    UIEffects.toast(res.ativa ? 'Missão ativada.' : 'Missão pausada.', 'info');
}

function excluirMissaoAdmin(id) {
    if (!confirm('Deseja excluir esta missão?')) return;
    const res = store.removerMissaoAdmin(id);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }
    atualizarTudo();
    UIEffects.toast('Missão removida.', 'info');
}

function atualizarAbaMissoes() {
    const temp = store.getTemporadaAtual();
    const infoEl = document.getElementById('info-temporada-atual');
    if (infoEl) {
        infoEl.innerHTML = `Temporada ativa: <strong>${esc(temp.nome)}</strong> (contando leituras a partir de <strong>${esc(BibliotecaStore.formatarDataBR(temp.inicioEm))}</strong>). Ao iniciar uma nova temporada, o progresso das missões reinicia mantendo 100% do XP e das Insígnias dos alunos.`;
    }

    const labelsTipo = {
        livros: 'Livros lidos',
        paginas: 'Páginas lidas',
        generos: 'Gêneros diferentes',
        prazo: 'Devoluções no prazo',
        categoria_especifica: 'Categoria específica'
    };

    const tbody = document.getElementById('tabela-missoes-body');
    if (!tbody) return;

    const missoes = store.getMissoesCadastradas();
    tbody.innerHTML = missoes.length ? missoes.map((m) => `
        <tr>
            <td><strong>${esc(m.titulo)}</strong></td>
            <td>${esc(labelsTipo[m.tipo] || m.tipo)}${m.categoriaAlvo ? ` (${esc(m.categoriaAlvo)})` : ''}</td>
            <td class="col-nowrap">${esc(m.meta)}</td>
            <td class="col-nowrap"><strong>+${esc(m.xp)} XP</strong></td>
            <td class="${m.ativa ? 'status-ok' : 'status-atraso'}">${m.ativa ? 'Ativa' : 'Pausada'}</td>
            <td class="celula-acoes">
                <button class="btn-outline-sm" onclick="alternarStatusMissao('${esc(m.id)}')">${m.ativa ? 'Pausar' : 'Ativar'}</button>
                <button class="btn-perigo btn-sm" onclick="excluirMissaoAdmin('${esc(m.id)}')">Excluir</button>
            </td>
        </tr>
    `).join('') : '<tr><td colspan="6">Nenhuma missão cadastrada.</td></tr>';
}

// ==========================================
// 8. QR CODE & RELATÓRIO CSV
// ==========================================
function abrirEtiquetaQR(codigo, titulo) {
    const modal = document.getElementById('modal-etiqueta-qr');
    const container = document.getElementById('qr-etiqueta-canvas');
    document.getElementById('etiqueta-codigo').textContent = codigo;
    document.getElementById('etiqueta-titulo').textContent = titulo;
    container.innerHTML = '';

    if (typeof QRCode === 'function') {
        new QRCode(container, {
            text: codigo,
            width: 150,
            height: 150,
            colorDark: '#4c1220',
            colorLight: '#ffffff'
        });
    } else {
        container.innerHTML = `<p class="dica-scanner">QR Code indisponível offline. Código: <strong>${esc(codigo)}</strong></p>`;
    }

    modal.hidden = false;
}

function fecharModalEtiqueta() {
    document.getElementById('modal-etiqueta-qr').hidden = true;
}

function abrirScannerQR() {
    const modal = document.getElementById('modal-scanner-qr');
    modal.hidden = false;

    if (typeof Html5Qrcode !== 'function') {
        UIEffects.toast('Leitor de QR Code requer internet para carregar o módulo da câmera.', 'aviso');
        return;
    }

    scannerQRInstancia = new Html5Qrcode('qr-reader');
    scannerQRInstancia.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (codigoLido) => {
            const codigoLimpo = String(codigoLido || '').trim().toUpperCase();
            fecharScannerQR();

            document.getElementById('filtro-balcao-livro').value = codigoLimpo;
            atualizarSelectsBalcao();

            const selectLivro = document.getElementById('emp-livro');
            const achou = Array.from(selectLivro.options).some((opt) => opt.value === codigoLimpo);
            if (achou) {
                selectLivro.value = codigoLimpo;
                UIEffects.toast(`Livro ${codigoLimpo} selecionado via QR Code.`, 'sucesso');
            } else {
                UIEffects.toast(`QR lido (${codigoLimpo}), mas o livro não está disponível no estoque.`, 'aviso');
            }
        },
        () => {}
    ).catch(() => {
        UIEffects.toast('Não foi possível acessar a câmera. Verifique as permissões do navegador.', 'erro');
    });
}

function fecharScannerQR() {
    document.getElementById('modal-scanner-qr').hidden = true;
    if (scannerQRInstancia) {
        scannerQRInstancia.stop().catch(() => {}).finally(() => {
            scannerQRInstancia = null;
        });
    }
}

function baixarRelatorioCSV() {
    const csv = store.exportarRelatorioCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio-biblioteca-jozineide-${BibliotecaStore.hojeISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    UIEffects.toast('Relatório CSV exportado.', 'sucesso');
}

// ==========================================
// 9. ALTERAR SENHA DO ADMIN & INICIALIZAÇÃO (COM GUARDA DE ROTA)
// ==========================================
function abrirModalSenhaAdmin() {
    document.getElementById('form-senha-admin').reset();
    document.getElementById('modal-senha-admin').hidden = false;
    document.getElementById('admin-senha-atual').focus();
}

function fecharModalSenhaAdmin() {
    document.getElementById('modal-senha-admin').hidden = true;
}

const formSenhaAdmin = document.getElementById('form-senha-admin');
if (formSenhaAdmin) {
    formSenhaAdmin.addEventListener('submit', (e) => {
        e.preventDefault();
        const atual = document.getElementById('admin-senha-atual').value;
        const nova = document.getElementById('admin-nova-senha').value;
        const confirma = document.getElementById('admin-confirma-senha').value;

        if (nova !== confirma) {
            UIEffects.toast('A confirmação da nova senha não confere.', 'erro');
            return;
        }
        const res = store.alterarSenhaAdmin(atual, nova);
        if (!res.ok) {
            UIEffects.toast(res.erro, 'erro');
            return;
        }
        fecharModalSenhaAdmin();
        atualizarTudo();
        UIEffects.toast('Senha administrativa atualizada com sucesso.', 'sucesso');
    });
}

function atualizarBadgeConexao(statusInfo) {
    const modoBadge = document.getElementById('modo-conexao-badge');
    if (!modoBadge) return;

    const modo = store.getModoConexao();
    if (modo !== 'supabase') {
        modoBadge.innerHTML = `${Icons.svg('hard-drive', 'ico', 14)}<span>Modo Local</span>`;
        modoBadge.classList.remove('modo-nuvem');
        return;
    }

    const status = (statusInfo && statusInfo.status) || (typeof SupabaseSync !== 'undefined' ? SupabaseSync.ultimoStatus : 'nuvem');
    if (status === 'sincronizando') {
        modoBadge.innerHTML = `${Icons.svg('cloud', 'ico', 14)}<span>Sincronizando...</span>`;
    } else if (status === 'offline') {
        modoBadge.innerHTML = `${Icons.svg('alert', 'ico', 14)}<span>Nuvem Offline</span>`;
    } else {
        const hora = (statusInfo && statusInfo.ultimaSincronizacao) || (typeof SupabaseSync !== 'undefined' ? SupabaseSync.ultimaSincronizacao : '');
        const sufixo = hora ? ` (${hora})` : '';
        modoBadge.innerHTML = `${Icons.svg('cloud', 'ico', 14)}<span>Nuvem Supabase${sufixo}</span>`;
    }
    modoBadge.classList.add('modo-nuvem');
}

async function sincronizarNuvemManual() {
    if (store.getModoConexao() !== 'supabase') {
        UIEffects.toast('Modo Local ativo. Preencha supabase-config.js para ativar a sincronização em nuvem.', 'info');
        return;
    }
    const res = await store.sincronizarDaNuvem();
    if (res && res.ok) {
        aplicarVisibilidadeQR();
        atualizarTudo();
        UIEffects.toast('Dados sincronizados com o Supabase.', 'sucesso');
    } else {
        UIEffects.toast('Não foi possível sincronizar agora. Operando com cache local.', 'aviso');
    }
}

window.addEventListener('jozineide-sync-status', (ev) => {
    atualizarBadgeConexao(ev.detail);
});

(function inicializarAdmin() {
    const sessao = store.exigirSessao('Admin');
    if (!sessao) return;

    ['click', 'keydown'].forEach((ev) => {
        document.addEventListener(ev, () => store.registrarAtividadeSessao(), { passive: true });
    });

    hidratarIconesAdmin();

    if (sessao.nome) {
        document.getElementById('admin-badge').textContent = sessao.nome;
    }

    atualizarBadgeConexao();
    aplicarVisibilidadeQR();
    atualizarTudo();
    atualizarSugestaoDatas();
    BibliotecaStore.renderizarRodapeAutoria('rodape-autoria');

    if (typeof store.sincronizarDaNuvem === 'function') {
        store.sincronizarDaNuvem().then((res) => {
            atualizarBadgeConexao();
            if (res && res.ok) {
                aplicarVisibilidadeQR();
                atualizarTudo();
            }
        });
    }
})();
