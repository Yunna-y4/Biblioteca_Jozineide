/**
 * ============================================================================
 * BIBLIOTECA JOZINEIDE — CAMADA UNIFICADA DE DADOS, AUTH E GAMIFICAÇÃO
 * ============================================================================
 * Projeto desenvolvido por: Nathalia Tavares Neri
 * Turma: Desenvolvimento de Sistemas - 3ª Série A (2026)
 *
 * Arquitetura em Programação Orientada a Objetos (POO), preparada para
 * futura migração limpa para Supabase (PostgreSQL + Auth + RLS na Fase 3).
 * ============================================================================
 */

const CREDITOS_SISTEMA = {
    projeto: 'Biblioteca Jozineide',
    autora: 'Nathalia Tavares Neri',
    turma: 'Desenvolvimento de Sistemas - 3ª Série A',
    ano: 2026
};

const REGRAS_EMPRESTIMO = {
    prazoAlunoDias: 7,
    prazoProfessorDias: 14,
    // Reputação / Conduta (0 a 100 — controla o direito a novos empréstimos)
    reputacaoInicial: 100,
    reputacaoMinimaEmprestimo: 40,
    reputacaoBonusPrazo: 5,
    reputacaoPenalidadeAtraso: 20,
    // Experiência / XP (começa em 0 e NUNCA regride)
    xpPorLivro: 50,
    xpPor10Paginas: 1,
    xpBonusNoPrazo: 25,
    xpPorInsignia: 30,
    // Alias legado
    pontosIniciais: 100
};

const NIVEIS_LEITOR = [
    { nivel: 1, nome: 'Leitor Aprendiz', icone: 'book-open', min: 0, max: 99 },
    { nivel: 2, nome: 'Curioso das Páginas', icone: 'book', min: 100, max: 219 },
    { nivel: 3, nome: 'Viajante Literário', icone: 'compass', min: 220, max: 379 },
    { nivel: 4, nome: 'Explorador de Histórias', icone: 'compass', min: 380, max: 579 },
    { nivel: 5, nome: 'Colecionador de Capítulos', icone: 'layers', min: 580, max: 819 },
    { nivel: 6, nome: 'Guardião do Acervo', icone: 'shield', min: 820, max: 1099 },
    { nivel: 7, nome: 'Cronista da Escola', icone: 'feather', min: 1100, max: 1449 },
    { nivel: 8, nome: 'Sábio das Estantes', icone: 'star', min: 1450, max: 1849 },
    { nivel: 9, nome: 'Mestre Literário', icone: 'trophy', min: 1850, max: 2299 },
    { nivel: 10, nome: 'Lenda da Jozineide', icone: 'award', min: 2300, max: Infinity }
];

const SEGURANCA_CONFIG = {
    adminPadraoLogin: 'SalaLeituraJozi',
    // Hash pré-calculado da credencial inicial da Sala de Leitura (nunca gravar senha literal no código)
    adminPadraoHash: 'v2$846b5d3f4c322de1',
    maxTentativasLogin: 5,
    bloqueioLoginSegundos: 60,
    expiracaoSessaoMinutos: 30,
    versaoProducao: 10
};

class BibliotecaStore {
    constructor() {
        this.KEYS = {
            livros: 'jozineide_livros',
            usuarios: 'jozineide_usuarios',
            emprestimos: 'jozineide_emprestimos',
            historico: 'jozineide_historico',
            solicitacoes: 'jozineide_solicitacoes',
            auditoria: 'jozineide_auditoria',
            config: 'jozineide_config',
            temporada: 'jozineide_temporada',
            missoes: 'jozineide_missoes',
            loginGuard: 'jozineide_login_guard',
            sessao: 'jozineide_sessao',
            versaoSchema: 'jozineide_schema_v'
        };

        this.CHAVES_SINCRONIZAVEIS = [
            this.KEYS.livros,
            this.KEYS.usuarios,
            this.KEYS.emprestimos,
            this.KEYS.historico,
            this.KEYS.solicitacoes,
            this.KEYS.auditoria,
            this.KEYS.config,
            this.KEYS.temporada,
            this.KEYS.missoes
        ];
        this._sincronizandoDaNuvem = false;

        this.migrarDadosLegados();
        this.inicializarSeedSeVazio();
    }

    // ========================================================================
    // UTILITÁRIOS ESTÁTICOS (SEGURANÇA, HASH DIDÁTICO E DATAS)
    // ========================================================================

    /**
     * Proteção contra XSS (Cross-Site Scripting).
     * Sempre escapar dados de entrada antes de renderizar via innerHTML.
     */
    static escaparHTML(texto) {
        return String(texto ?? '').replace(/[&<>"']/g, (char) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    /**
     * Hash determinístico com sal para o protótipo local (evita gravar senha
     * em texto puro no localStorage e funciona inclusive via file://).
     * NOTA DE SEGURANÇA (Fase 3): No Supabase, a autenticação usará bcrypt/Argon2
     * executado exclusivamente no servidor.
     */
    static gerarHashSenha(ra, senha) {
        const entrada = `jozineide-2026::${String(ra).toLowerCase()}::${String(senha)}`;
        let h1 = 0xdeadbeef ^ entrada.length;
        let h2 = 0x41c6ce57 ^ entrada.length;
        for (let i = 0; i < entrada.length; i++) {
            const ch = entrada.charCodeAt(i);
            h1 = Math.imul(h1 ^ ch, 2654435761);
            h2 = Math.imul(h2 ^ ch, 1597334677);
        }
        h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
        h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
        return `v2$${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
    }

    /**
     * Valida política mínima de senha pessoal (8+ caracteres, com letra e número).
     */
    static validarPoliticaSenha(senha) {
        const s = String(senha || '').trim();
        if (s.length < 8) {
            return { ok: false, erro: 'A senha deve ter pelo menos 8 caracteres.' };
        }
        if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) {
            return { ok: false, erro: 'A senha deve conter pelo menos uma letra e um número.' };
        }
        return { ok: true };
    }

    /**
     * Sanitiza URLs de capa bloqueando esquemas perigosos (ex: javascript:, data:text/html).
     */
    static sanitizarCapaUrl(url) {
        const limpa = String(url || '').trim();
        if (!limpa) return '';
        if (/^https:\/\/[^\s"'<>]+$/i.test(limpa)) return limpa;
        if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(limpa)) return limpa;
        return '';
    }

    static sugerirSenhaTemporaria(ra) {
        const limpo = String(ra || '').replace(/\s+/g, '');
        return limpo.length >= 4 ? limpo.slice(-4) : `joz${limpo}`;
    }

    static hojeISO() {
        return new Date().toLocaleDateString('en-CA');
    }

    static adicionarDiasISO(dataISO, dias) {
        const [ano, mes, dia] = String(dataISO).split('-').map(Number);
        const data = new Date(ano, mes - 1, dia);
        data.setDate(data.getDate() + Number(dias));
        return data.toLocaleDateString('en-CA');
    }

    static diferencaDias(dataAlvoISO, dataBaseISO = BibliotecaStore.hojeISO()) {
        const [a1, m1, d1] = String(dataBaseISO).split('-').map(Number);
        const [a2, m2, d2] = String(dataAlvoISO).split('-').map(Number);
        const t1 = new Date(a1, m1 - 1, d1).getTime();
        const t2 = new Date(a2, m2 - 1, d2).getTime();
        return Math.round((t2 - t1) / (1000 * 60 * 60 * 24));
    }

    static formatarDataBR(dataISO) {
        if (!dataISO || !String(dataISO).includes('-')) return dataISO || '-';
        const [ano, mes, dia] = String(dataISO).split('-');
        return `${dia}/${mes}/${ano}`;
    }

    // ========================================================================
    // LEITURA, ESCRITA, MIGRAÇÃO E SEED
    // ========================================================================

    _ler(chave, padrao = []) {
        try {
            const bruto = localStorage.getItem(chave);
            return bruto ? JSON.parse(bruto) : padrao;
        } catch (erro) {
            console.warn(`[BibliotecaStore] Erro ao ler ${chave}:`, erro);
            return padrao;
        }
    }

    _gravar(chave, valor, ignorarNuvem = false) {
        localStorage.setItem(chave, JSON.stringify(valor));
        if (
            !ignorarNuvem &&
            !this._sincronizandoDaNuvem &&
            typeof SupabaseSync !== 'undefined' &&
            SupabaseSync.ativo() &&
            Array.isArray(this.CHAVES_SINCRONIZAVEIS) &&
            this.CHAVES_SINCRONIZAVEIS.includes(chave)
        ) {
            // Sincronização assíncrona em segundo plano (mantém a UI instantânea)
            SupabaseSync.salvarChave(chave, valor);
        }
    }

    /**
     * Sincroniza o estado completo com o banco PostgreSQL do Supabase.
     * - Se o banco em nuvem ainda estiver vazio (1º uso), envia automaticamente
     *   a base limpa inicial (com a conta SalaLeituraJozi).
     * - Se já houver dados na nuvem, atualiza o cache local com os dados mais recentes.
     */
    async sincronizarDaNuvem() {
        if (typeof SupabaseSync === 'undefined' || !SupabaseSync.ativo()) {
            return { ok: false, modo: 'local' };
        }

        const resultado = await SupabaseSync.carregarTudo();
        if (!resultado.ok) {
            return { ok: false, modo: 'offline', erro: resultado.erro || 'Falha de conexão' };
        }

        const mapa = resultado.mapa || {};
        const chavesRecebidas = Object.keys(mapa).filter((k) => this.CHAVES_SINCRONIZAVEIS.includes(k));

        // Primeiro uso do banco em nuvem: envia a base inicial limpa para o Supabase
        if (chavesRecebidas.length === 0) {
            const loteInicial = {};
            this.CHAVES_SINCRONIZAVEIS.forEach((chave) => {
                const valor = this._ler(chave, null);
                if (valor !== null) {
                    loteInicial[chave] = valor;
                }
            });
            const envio = await SupabaseSync.salvarLote(loteInicial);
            return { ok: envio.ok, modo: envio.ok ? 'supabase' : 'offline', inicializado: true };
        }

        // Atualiza cache local sem disparar reenvio em loop
        this._sincronizandoDaNuvem = true;
        try {
            chavesRecebidas.forEach((chave) => {
                let dado = mapa[chave];
                // Blindagem: garante que o banco nunca fique sem ao menos 1 conta Admin
                if (chave === this.KEYS.usuarios && Array.isArray(dado)) {
                    if (!dado.some((u) => u && u.permissao === 'Admin')) {
                        dado = [...dado, this._criarObjetoAdminPadrao()];
                    }
                }
                this._gravar(chave, dado, true);
            });
        } finally {
            this._sincronizandoDaNuvem = false;
        }

        return { ok: true, modo: 'supabase', chavesAtualizadas: chavesRecebidas.length };
    }

    migrarDadosLegados() {
        const versaoAtual = Number(localStorage.getItem(this.KEYS.versaoSchema) || 0);

        // Migração para produção (v10): remove contas/dados de demonstração e ativa SalaLeituraJozi
        if (versaoAtual > 0 && versaoAtual < SEGURANCA_CONFIG.versaoProducao) {
            const rasDemo = new Set(['2026101', '2026102', '2026103', 'PROF01', 'ADMIN', 'MON01']);
            const codigosDemo = new Set(['JOZ-001', 'JOZ-002', 'JOZ-003', 'JOZ-004', 'JOZ-005', 'JOZ-006']);

            const usuariosAntigos = this._ler(this.KEYS.usuarios, []);
            const usuariosLimpos = usuariosAntigos.filter(
                (u) => !rasDemo.has(String(u.ra || u.matricula || '').toUpperCase())
            );
            if (!usuariosLimpos.some((u) => u.permissao === 'Admin')) {
                usuariosLimpos.push(this._criarObjetoAdminPadrao());
            }
            this._gravar(this.KEYS.usuarios, usuariosLimpos, true);

            const livrosLimpos = this._ler(this.KEYS.livros, []).filter(
                (l) => !codigosDemo.has(String(l.codigo || '').toUpperCase())
            );
            this._gravar(this.KEYS.livros, livrosLimpos, true);

            const empLimpos = this._ler(this.KEYS.emprestimos, []).filter(
                (e) => !rasDemo.has(String(e.ra || e.matricula || '').toUpperCase())
            );
            this._gravar(this.KEYS.emprestimos, empLimpos, true);

            const histLimpo = this._ler(this.KEYS.historico, []).filter(
                (h) => !rasDemo.has(String(h.ra || h.matricula || '').toUpperCase())
            );
            this._gravar(this.KEYS.historico, histLimpo, true);

            this.encerrarSessao();
            localStorage.setItem(this.KEYS.versaoSchema, String(SEGURANCA_CONFIG.versaoProducao));
        }

        // Normalização defensiva de registros existentes
        const usuarios = this._ler(this.KEYS.usuarios, null);
        if (Array.isArray(usuarios)) {
            let alterou = false;
            const migrados = usuarios
                .filter((u) => u.permissao !== 'Monitor')
                .map((u) => {
                    const ra = u.ra || (u.matricula ? String(u.matricula) : '');
                    const atualizado = { ...u, ra };
                    if (typeof atualizado.reputacao !== 'number') {
                        atualizado.reputacao = typeof atualizado.pontos === 'number'
                            ? Math.min(100, Math.max(0, atualizado.pontos))
                            : 100;
                        alterou = true;
                    }
                    if (typeof atualizado.xpBonusMissoes !== 'number') {
                        atualizado.xpBonusMissoes = 0;
                        alterou = true;
                    }
                    if (!u.ra && u.matricula) alterou = true;
                    return atualizado;
                });

            if (migrados.length !== usuarios.length) alterou = true;
            if (alterou) this._gravar(this.KEYS.usuarios, migrados, true);
        }
    }

    _criarObjetoAdminPadrao() {
        return {
            nome: 'Sala de Leitura',
            ra: SEGURANCA_CONFIG.adminPadraoLogin,
            turma: 'Biblioteca Jozineide',
            permissao: 'Admin',
            reputacao: 100,
            pontos: 100,
            xpBonusMissoes: 0,
            suspenso: false,
            motivoSuspensao: '',
            diasSuspensao: 0,
            senhaHash: SEGURANCA_CONFIG.adminPadraoHash,
            precisaTrocarSenha: false
        };
    }

    inicializarSeedSeVazio() {
        // Seed local usa ignorarNuvem=true para nunca sobrescrever um banco Supabase
        // já populado quando um celular novo abrir o sistema pela primeira vez.
        if (localStorage.getItem(this.KEYS.livros) === null) {
            this._gravar(this.KEYS.livros, [], true);
        }

        if (localStorage.getItem(this.KEYS.usuarios) === null) {
            this._gravar(this.KEYS.usuarios, [this._criarObjetoAdminPadrao()], true);
        }

        if (localStorage.getItem(this.KEYS.emprestimos) === null) {
            this._gravar(this.KEYS.emprestimos, [], true);
        }

        if (localStorage.getItem(this.KEYS.historico) === null) {
            this._gravar(this.KEYS.historico, [], true);
        }

        if (localStorage.getItem(this.KEYS.solicitacoes) === null) {
            this._gravar(this.KEYS.solicitacoes, [], true);
        }

        if (localStorage.getItem(this.KEYS.auditoria) === null) {
            this._gravar(this.KEYS.auditoria, [
                {
                    id: Date.now(),
                    dataHora: new Date().toLocaleString('pt-BR'),
                    ator: 'Sistema',
                    acao: 'INICIALIZACAO_PRODUCAO',
                    detalhes: 'Base de produção inicializada (sem contas de demonstração)'
                }
            ], true);
        }

        localStorage.setItem(this.KEYS.versaoSchema, String(SEGURANCA_CONFIG.versaoProducao));
    }

    getModoConexao() {
        if (typeof isSupabaseConfigurado === 'function' && isSupabaseConfigurado()) {
            return 'supabase';
        }
        return 'local';
    }

    // ========================================================================
    // CONFIGURAÇÕES DA BIBLIOTECA (EX: MODO QR CODE DA ESCOLA)
    // ========================================================================

    getConfiguracoes() {
        const padrao = { usarQRCode: true };
        const salvo = this._ler(this.KEYS.config, null);
        return salvo && typeof salvo === 'object' ? { ...padrao, ...salvo } : padrao;
    }

    salvarConfiguracoes(parcial) {
        const atual = this.getConfiguracoes();
        const nova = { ...atual, ...parcial };
        this._gravar(this.KEYS.config, nova);
        this.registrarAuditoria(
            'CONFIG_ATUALIZADA',
            `Modo QR Code da escola: ${nova.usarQRCode ? 'Ativado' : 'Desativado'}`
        );
        return nova;
    }

    // ========================================================================
    // AUDITORIA DE SEGURANÇA (RASTREABILIDADE DE AÇÕES)
    // ========================================================================

    getAuditoria() {
        return this._ler(this.KEYS.auditoria, []);
    }

    registrarAuditoria(acao, detalhes) {
        const logs = this.getAuditoria();
        const sessao = this.getSessao();
        logs.unshift({
            id: Date.now() + Math.floor(Math.random() * 1000),
            dataHora: new Date().toLocaleString('pt-BR'),
            ator: sessao ? `${sessao.nome} (${sessao.ra})` : 'Sala de Leitura (Admin)',
            acao,
            detalhes: String(detalhes || '')
        });
        // Mantém até os 120 eventos mais recentes no modo local
        this._gravar(this.KEYS.auditoria, logs.slice(0, 120));
    }

    /**
     * Valida o dígito verificador oficial de ISBN-10 (módulo 11) ou ISBN-13 (módulo 10).
     */
    static validarISBN(isbnBruto) {
        const limpo = String(isbnBruto || '').replace(/[^0-9Xx]/g, '').toUpperCase();
        if (limpo.length === 10) {
            let soma = 0;
            for (let i = 0; i < 10; i++) {
                const v = (i === 9 && limpo[i] === 'X') ? 10 : Number(limpo[i]);
                if (Number.isNaN(v)) return false;
                soma += v * (10 - i);
            }
            return soma % 11 === 0;
        }
        if (limpo.length === 13 && /^\d{13}$/.test(limpo)) {
            let soma = 0;
            for (let i = 0; i < 12; i++) {
                soma += Number(limpo[i]) * (i % 2 === 0 ? 1 : 3);
            }
            const digito = (10 - (soma % 10)) % 10;
            return digito === Number(limpo[12]);
        }
        return false;
    }

    /**
     * Gera variantes ISBN-13 e ISBN-10 equivalentes (para prefixo 978).
     */
    static variantesISBN(isbnBruto) {
        const limpo = String(isbnBruto || '').replace(/[^0-9Xx]/g, '').toUpperCase();
        const lista = [limpo];

        if (limpo.length === 13 && limpo.startsWith('978')) {
            const corpo9 = limpo.slice(3, 12);
            let soma = 0;
            for (let i = 0; i < 9; i++) soma += Number(corpo9[i]) * (10 - i);
            const resto = (11 - (soma % 11)) % 11;
            const dv = resto === 10 ? 'X' : String(resto);
            lista.push(`${corpo9}${dv}`);
        } else if (limpo.length === 10) {
            const corpo12 = `978${limpo.slice(0, 9)}`;
            let soma = 0;
            for (let i = 0; i < 12; i++) soma += Number(corpo12[i]) * (i % 2 === 0 ? 1 : 3);
            const dv = (10 - (soma % 10)) % 10;
            lista.push(`${corpo12}${dv}`);
        }

        return [...new Set(lista)];
    }

    /**
     * Busca blindada de livro por ISBN em 3 fontes:
     * 1) BrasilAPI (Câmara Brasileira do Livro — CBL)
     * 2) Google Books API (testando ISBN original e variante 13<->10)
     * 3) OpenLibrary API (testando ISBN original e variante 13<->10)
     */
    static async buscarLivroPorISBN(isbnBruto) {
        const isbn = String(isbnBruto || '').replace(/[^0-9Xx]/g, '').toUpperCase();
        if (isbn.length !== 10 && isbn.length !== 13) {
            return { ok: false, erro: 'Informe um ISBN de 10 ou 13 dígitos (com ou sem traços).' };
        }
        if (!this.validarISBN(isbn)) {
            return { ok: false, erro: 'ISBN inválido (dígito verificador incorreto). Confira se não houve erro de digitação.' };
        }

        const variantes = this.variantesISBN(isbn);
        let resultado = null;
        let fonte = '';
        const capasCandidatas = [];

        const adicionarCapaCandidata = (urlBruta) => {
            if (!urlBruta) return;
            const segura = String(urlBruta)
                .trim()
                .replace(/^http:\/\//i, 'https://')
                .replace(/&edge=curl/gi, '');
            if (segura.startsWith('https://') && !capasCandidatas.includes(segura)) {
                capasCandidatas.push(segura);
            }
        };

        // 1) BrasilAPI (base oficial brasileira CBL — excelente para livros nacionais)
        try {
            const resp = await fetch(`https://brasilapi.com.br/api/isbn/v1/${isbn}`);
            if (resp.ok) {
                const d = await resp.json();
                if (d && d.title) {
                    adicionarCapaCandidata(d.cover_url);
                    resultado = {
                        isbn: d.isbn || isbn,
                        titulo: d.title || '',
                        autor: Array.isArray(d.authors) ? d.authors.join(', ') : (d.authors || ''),
                        editora: d.publisher || '',
                        paginas: Number(d.page_count) || 120,
                        categoria: (Array.isArray(d.subjects) && d.subjects[0]) || 'Literatura',
                        capaUrl: capasCandidatas[0] || ''
                    };
                    fonte = 'BrasilAPI (CBL)';
                }
            }
        } catch (err) {
            console.warn('[ISBN] Falha BrasilAPI:', err);
        }

        // 2) Google Books (se não achou ainda OU para enriquecer candidatas de capa)
        for (const cand of variantes) {
            try {
                const resp = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${cand}`);
                if (resp.ok) {
                    const json = await resp.json();
                    const vol = json.items && json.items[0]?.volumeInfo;
                    if (vol) {
                        adicionarCapaCandidata(vol.imageLinks?.thumbnail);
                        adicionarCapaCandidata(vol.imageLinks?.smallThumbnail);
                        if (!resultado) {
                            resultado = {
                                isbn,
                                titulo: vol.title || '',
                                autor: (vol.authors && vol.authors.join(', ')) || '',
                                editora: vol.publisher || '',
                                paginas: Number(vol.pageCount) || 120,
                                categoria: (vol.categories && vol.categories[0]) || 'Literatura',
                                capaUrl: capasCandidatas[0] || ''
                            };
                            fonte = 'Google Books';
                        }
                        break;
                    }
                }
            } catch (err) {
                console.warn('[ISBN] Falha Google Books:', err);
            }
        }

        // 3) OpenLibrary (metadados + capa oficial)
        if (!resultado || capasCandidatas.length === 0) {
            for (const cand of variantes) {
                try {
                    const resp = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${cand}&format=json&jscmd=data`);
                    if (resp.ok) {
                        const json = await resp.json();
                        const info = json[`ISBN:${cand}`];
                        if (info) {
                            adicionarCapaCandidata(info.cover?.large);
                            adicionarCapaCandidata(info.cover?.medium);
                            if (!resultado) {
                                resultado = {
                                    isbn,
                                    titulo: info.title || '',
                                    autor: (info.authors && info.authors.map((a) => a.name).join(', ')) || '',
                                    editora: (info.publishers && info.publishers[0]?.name) || '',
                                    paginas: Number(info.number_of_pages) || 120,
                                    categoria: (info.subjects && info.subjects[0]?.name) || 'Literatura',
                                    capaUrl: capasCandidatas[0] || ''
                                };
                                fonte = 'OpenLibrary';
                            }
                            break;
                        }
                    }
                } catch (err) {
                    console.warn('[ISBN] Falha OpenLibrary:', err);
                }
            }
        }

        // 4) Fallback de capa por Título + Autor no Google Books (muito útil para ISBNs brasileiros sem capa na CBL)
        if (resultado && capasCandidatas.length === 0 && resultado.titulo) {
            try {
                const consulta = `${resultado.titulo} ${resultado.autor || ''}`.trim();
                const resp = await fetch(
                    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(consulta)}&maxResults=3`
                );
                if (resp.ok) {
                    const json = await resp.json();
                    (json.items || []).forEach((item) => {
                        adicionarCapaCandidata(item.volumeInfo?.imageLinks?.thumbnail);
                        adicionarCapaCandidata(item.volumeInfo?.imageLinks?.smallThumbnail);
                    });
                }
            } catch (err) {
                console.warn('[ISBN] Falha fallback de capa por título:', err);
            }
        }

        // 5) Fallback direto da OpenLibrary Covers API (com default=false para falhar limpo se não existir)
        variantes.forEach((cand) => {
            adicionarCapaCandidata(`https://covers.openlibrary.org/b/isbn/${cand}-L.jpg?default=false`);
        });

        if (resultado) {
            resultado.capaUrl = capasCandidatas[0] || '';
            resultado.capasAlternativas = capasCandidatas;
            return { ok: true, fonte, dados: resultado };
        }

        return {
            ok: false,
            erro: 'ISBN não encontrado nas bases online (BrasilAPI, Google Books e OpenLibrary). Tente "Buscar por Título/Autor" ou preencha manualmente.'
        };
    }

    /**
     * Busca alternativa por Título ou Autor (retorna até 5 sugestões clicáveis).
     */
    static async buscarLivrosPorTexto(termo) {
        const limpo = String(termo || '').trim();
        if (limpo.length < 3) {
            return { ok: false, erro: 'Digite pelo menos 3 caracteres do título ou autor.' };
        }

        try {
            const resp = await fetch(
                `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(limpo)}&maxResults=5&langRestrict=pt`
            );
            if (resp.ok) {
                const json = await resp.json();
                const itens = (json.items || []).map((item) => {
                    const vol = item.volumeInfo || {};
                    const ids = vol.industryIdentifiers || [];
                    const isbnObj = ids.find((x) => x.type === 'ISBN_13') || ids.find((x) => x.type === 'ISBN_10');
                    const capa = (vol.imageLinks?.thumbnail || vol.imageLinks?.smallThumbnail || '').replace('http://', 'https://');
                    return {
                        isbn: isbnObj ? isbnObj.identifier : '',
                        titulo: vol.title || 'Sem título',
                        autor: (vol.authors && vol.authors.join(', ')) || 'Autor não informado',
                        editora: vol.publisher || '',
                        paginas: Number(vol.pageCount) || 120,
                        categoria: (vol.categories && vol.categories[0]) || 'Literatura',
                        capaUrl: capa
                    };
                });
                if (itens.length) return { ok: true, itens };
            }
        } catch (err) {
            console.warn('[Busca Texto] Falha Google Books:', err);
        }

        return { ok: false, erro: 'Nenhum livro encontrado para este título/autor. Preencha manualmente.' };
    }

    /**
     * Gera relatório CSV (UTF-8 com BOM, separador ";") para Excel/Google Sheets.
     */
    exportarRelatorioCSV() {
        const escaparCSV = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const linhas = [];

        linhas.push('=== RESUMO POR TURMA (BIBLIOTECA JOZINEIDE) ===');
        linhas.push(['Turma', 'Total de Leituras', 'Media de Pontos', 'Qtd Alunos'].map(escaparCSV).join(';'));
        this.getRankingTurmas().forEach((t) => {
            linhas.push([t.turma, t.totalLeituras, t.mediaPontos, t.qtdAlunos].map(escaparCSV).join(';'));
        });

        linhas.push('');
        linhas.push('=== HISTORICO DE EMPRESTIMOS E DEVOLUCOES ===');
        linhas.push(['Leitor', 'RA', 'Livro', 'Codigo', 'Retirada', 'Data Limite', 'Devolucao', 'Observacao'].map(escaparCSV).join(';'));
        this.getHistorico().forEach((h) => {
            linhas.push([
                h.nomeAluno,
                h.ra,
                h.tituloLivro,
                h.codigoLivro || '',
                BibliotecaStore.formatarDataBR(h.dataRetirada),
                BibliotecaStore.formatarDataBR(h.dataLimite),
                BibliotecaStore.formatarDataBR(h.dataDevolucao),
                h.obs || ''
            ].map(escaparCSV).join(';'));
        });

        return '\uFEFF' + linhas.join('\r\n');
    }

    // ========================================================================
    // AUTENTICAÇÃO, ANTI FORÇA BRUTA, GUARDA DE ROTA & GESTÃO DE SENHAS
    // ========================================================================

    _lerLoginGuard() {
        return this._ler(this.KEYS.loginGuard, { falhas: 0, bloqueadoAte: 0 });
    }

    _gravarLoginGuard(guard) {
        this._gravar(this.KEYS.loginGuard, guard);
    }

    autenticar(perfilEsperado, identificador, senha) {
        const raLimpo = String(identificador || '').trim();
        const senhaLimpa = String(senha || '').trim();

        if (!raLimpo || !senhaLimpa) {
            return { ok: false, erro: 'Preencha seu identificador e a senha.' };
        }

        // Proteção anti força bruta (rate limiting)
        const guard = this._lerLoginGuard();
        const agora = Date.now();
        if (guard.bloqueadoAte && agora < guard.bloqueadoAte) {
            const segs = Math.ceil((guard.bloqueadoAte - agora) / 1000);
            return {
                ok: false,
                bloqueado: true,
                erro: `Muitas tentativas inválidas. Aguarde ${segs} segundo(s) para tentar novamente.`
            };
        }

        const erroGenerico = 'Credenciais inválidas. Verifique seu identificador e senha.';
        const registrarFalha = () => {
            const novasFalhas = (guard.falhas || 0) + 1;
            if (novasFalhas >= SEGURANCA_CONFIG.maxTentativasLogin) {
                const bloqueadoAte = Date.now() + SEGURANCA_CONFIG.bloqueioLoginSegundos * 1000;
                this._gravarLoginGuard({ falhas: 0, bloqueadoAte });
                this.registrarAuditoria(
                    'LOGIN_BLOQUEADO',
                    `Bloqueio temporário (${SEGURANCA_CONFIG.bloqueioLoginSegundos}s) após ${SEGURANCA_CONFIG.maxTentativasLogin} tentativas falhas`
                );
                return {
                    ok: false,
                    bloqueado: true,
                    erro: `Muitas tentativas inválidas. Aguarde ${SEGURANCA_CONFIG.bloqueioLoginSegundos} segundos.`
                };
            }
            this._gravarLoginGuard({ falhas: novasFalhas, bloqueadoAte: 0 });
            return { ok: false, erro: erroGenerico };
        };

        const usuario = this.buscarUsuarioPorRA(raLimpo);
        if (!usuario) return registrarFalha();

        const mapaPerfil = {
            aluno: ['Aluno'],
            admin: ['Admin']
        };

        if (!(mapaPerfil[perfilEsperado] || []).includes(usuario.permissao)) {
            return registrarFalha();
        }

        const hashInformado = BibliotecaStore.gerarHashSenha(usuario.ra, senhaLimpa);
        if (!usuario.senhaHash || usuario.senhaHash !== hashInformado) {
            return registrarFalha();
        }

        // Sucesso: limpa contador de falhas
        this._gravarLoginGuard({ falhas: 0, bloqueadoAte: 0 });

        if (usuario.precisaTrocarSenha) {
            return {
                ok: true,
                precisaTrocarSenha: true,
                usuario: {
                    ra: usuario.ra,
                    nome: usuario.nome,
                    turma: usuario.turma,
                    permissao: usuario.permissao
                }
            };
        }

        const sessao = {
            ra: usuario.ra,
            nome: usuario.nome,
            turma: usuario.turma,
            permissao: usuario.permissao,
            perfil: perfilEsperado,
            loginEm: new Date().toISOString(),
            ultimaAtividade: Date.now()
        };

        sessionStorage.setItem(this.KEYS.sessao, JSON.stringify(sessao));
        return { ok: true, precisaTrocarSenha: false, usuario: sessao };
    }

    alterarPropriaSenha(ra, novaSenha) {
        const pol = BibliotecaStore.validarPoliticaSenha(novaSenha);
        if (!pol.ok) return pol;

        const limpa = String(novaSenha).trim();
        const usuarios = this.getUsuarios();
        const usuario = usuarios.find((u) => String(u.ra).toLowerCase() === String(ra).toLowerCase());
        if (!usuario) return { ok: false, erro: 'Usuário não encontrado.' };

        usuario.senhaHash = BibliotecaStore.gerarHashSenha(usuario.ra, limpa);
        usuario.precisaTrocarSenha = false;
        this._gravar(this.KEYS.usuarios, usuarios);

        const sessao = {
            ra: usuario.ra,
            nome: usuario.nome,
            turma: usuario.turma,
            permissao: usuario.permissao,
            perfil: usuario.permissao === 'Admin' ? 'admin' : 'aluno',
            loginEm: new Date().toISOString(),
            ultimaAtividade: Date.now()
        };
        sessionStorage.setItem(this.KEYS.sessao, JSON.stringify(sessao));
        this.registrarAuditoria('SENHA_PESSOAL_DEFINIDA', `${usuario.nome} (${usuario.ra}) definiu sua senha pessoal`);
        return { ok: true, usuario: sessao };
    }

    alterarSenhaAdmin(senhaAtual, novaSenha) {
        const sessao = this.getSessao();
        if (!sessao || sessao.permissao !== 'Admin') {
            return { ok: false, erro: 'Sessão administrativa inválida.' };
        }

        const pol = BibliotecaStore.validarPoliticaSenha(novaSenha);
        if (!pol.ok) return pol;

        const usuarios = this.getUsuarios();
        const admin = usuarios.find((u) => String(u.ra).toLowerCase() === String(sessao.ra).toLowerCase());
        if (!admin) return { ok: false, erro: 'Conta administrativa não encontrada.' };

        const hashAtual = BibliotecaStore.gerarHashSenha(admin.ra, String(senhaAtual || '').trim());
        if (admin.senhaHash !== hashAtual) {
            return { ok: false, erro: 'A senha atual informada está incorreta.' };
        }

        admin.senhaHash = BibliotecaStore.gerarHashSenha(admin.ra, String(novaSenha).trim());
        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria('ADMIN_SENHA_ALTERADA', `Senha administrativa alterada por ${admin.ra}`);
        return { ok: true };
    }

    redefinirSenhaTemporaria(ra, senhaCustom = '') {
        const usuarios = this.getUsuarios();
        const usuario = usuarios.find((u) => String(u.ra).toLowerCase() === String(ra).toLowerCase());
        if (!usuario) return { ok: false, erro: 'Usuário não encontrado.' };

        const senhaTemp = String(senhaCustom || '').trim() || BibliotecaStore.sugerirSenhaTemporaria(usuario.ra);
        usuario.senhaHash = BibliotecaStore.gerarHashSenha(usuario.ra, senhaTemp);
        usuario.precisaTrocarSenha = usuario.permissao === 'Aluno';

        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria('SENHA_RESETADA', `Senha temporária gerada para ${usuario.nome} (${usuario.ra})`);
        return { ok: true, senhaTemporaria: senhaTemp };
    }

    getSessao() {
        try {
            const bruto = sessionStorage.getItem(this.KEYS.sessao);
            if (!bruto) return null;
            const sessao = JSON.parse(bruto);
            const limiteMs = SEGURANCA_CONFIG.expiracaoSessaoMinutos * 60 * 1000;
            if (sessao.ultimaAtividade && (Date.now() - sessao.ultimaAtividade) > limiteMs) {
                this.encerrarSessao();
                return null;
            }
            return sessao;
        } catch {
            return null;
        }
    }

    registrarAtividadeSessao() {
        const sessao = this.getSessao();
        if (!sessao) return;
        sessao.ultimaAtividade = Date.now();
        sessionStorage.setItem(this.KEYS.sessao, JSON.stringify(sessao));
    }

    /**
     * Guarda de rota obrigatória para telas internas (impede acesso direto pela URL).
     */
    exigirSessao(papelPermitido) {
        const sessao = this.getSessao();
        if (!sessao || sessao.permissao !== papelPermitido) {
            this.encerrarSessao();
            if (typeof window !== 'undefined' && window.location) {
                window.location.replace('index.html?motivo=sessao');
            }
            return null;
        }
        this.registrarAtividadeSessao();
        return sessao;
    }

    encerrarSessao() {
        sessionStorage.removeItem(this.KEYS.sessao);
    }

    // ========================================================================
    // LIVROS
    // ========================================================================

    getLivros() {
        return this._ler(this.KEYS.livros, []);
    }

    adicionarLivro(dados) {
        const livros = this.getLivros();
        const codigo = String(dados.codigo || '').trim().toUpperCase();

        if (!codigo) return { ok: false, erro: 'Informe o código do livro.' };
        if (livros.some((l) => String(l.codigo).toUpperCase() === codigo)) {
            return { ok: false, erro: 'Já existe um livro cadastrado com esse código.' };
        }
        if (Number(dados.qtd) < 0 || Number(dados.paginas) <= 0) {
            return { ok: false, erro: 'Informe uma quantidade válida de exemplares e páginas.' };
        }

        const novoLivro = {
            codigo,
            isbn: String(dados.isbn || '').replace(/[^0-9Xx]/g, ''),
            titulo: String(dados.titulo || '').trim(),
            autor: String(dados.autor || '').trim(),
            editora: String(dados.editora || '').trim(),
            paginas: Number(dados.paginas),
            categoria: String(dados.categoria || '').trim() || 'Literatura',
            capaUrl: BibliotecaStore.sanitizarCapaUrl(dados.capaUrl),
            usarQRCode: dados.usarQRCode !== false,
            qtd: Number(dados.qtd)
        };

        livros.push(novoLivro);
        this._gravar(this.KEYS.livros, livros);
        this.registrarAuditoria(
            'LIVRO_CADASTRADO',
            `${novoLivro.codigo} — ${novoLivro.titulo} (${novoLivro.usarQRCode ? 'Com QR' : 'Sem QR'})`
        );
        return { ok: true, livro: novoLivro };
    }

    atualizarLivro(index, dados) {
        const livros = this.getLivros();
        const anterior = livros[index];
        if (!anterior) return { ok: false, erro: 'Livro não encontrado.' };

        const codigo = String(dados.codigo || '').trim().toUpperCase();
        if (!codigo) return { ok: false, erro: 'Informe o código do livro.' };
        if (livros.some((l, i) => i !== index && String(l.codigo).toUpperCase() === codigo)) {
            return { ok: false, erro: 'Já existe outro livro com esse código.' };
        }
        if (Number(dados.qtd) < 0 || Number(dados.paginas) <= 0) {
            return { ok: false, erro: 'Informe uma quantidade válida de exemplares e páginas.' };
        }

        const atualizado = {
            ...anterior,
            codigo,
            isbn: String(dados.isbn || '').replace(/[^0-9Xx]/g, ''),
            titulo: String(dados.titulo || '').trim(),
            autor: String(dados.autor || '').trim(),
            editora: String(dados.editora || '').trim(),
            paginas: Number(dados.paginas),
            categoria: String(dados.categoria || '').trim() || 'Literatura',
            capaUrl: BibliotecaStore.sanitizarCapaUrl(dados.capaUrl),
            usarQRCode: dados.usarQRCode !== false,
            qtd: Number(dados.qtd)
        };

        livros[index] = atualizado;
        this._gravar(this.KEYS.livros, livros);
        this.registrarAuditoria('LIVRO_ATUALIZADO', `${atualizado.codigo} — ${atualizado.titulo}`);
        return { ok: true, livro: atualizado };
    }

    ajustarEstoqueLivro(index, delta) {
        const livros = this.getLivros();
        const livro = livros[index];
        if (!livro) return { ok: false, erro: 'Livro não encontrado.' };

        const novaQtd = Number(livro.qtd || 0) + Number(delta);
        if (novaQtd < 0) return { ok: false, erro: 'O estoque não pode ser negativo.' };

        livro.qtd = novaQtd;
        this._gravar(this.KEYS.livros, livros);
        this.registrarAuditoria(
            'ESTOQUE_AJUSTADO',
            `${livro.codigo} (${livro.titulo}): ${delta > 0 ? `+${delta}` : delta} -> ${novaQtd} un.`
        );
        return { ok: true, qtd: novaQtd };
    }

    removerLivro(index) {
        const livros = this.getLivros();
        const livro = livros[index];
        if (!livro) return { ok: false, erro: 'Livro não encontrado.' };

        if (this.getEmprestimos().some((e) => e.codigoLivro === livro.codigo)) {
            return { ok: false, erro: 'Não é possível excluir um livro com empréstimo ativo.' };
        }

        livros.splice(index, 1);
        this._gravar(this.KEYS.livros, livros);
        return { ok: true };
    }

    // ========================================================================
    // USUÁRIOS (CRIAÇÃO EXCLUSIVA PELO ADMIN)
    // ========================================================================

    getUsuarios() {
        return this._ler(this.KEYS.usuarios, []);
    }

    buscarUsuarioPorRA(ra) {
        return this.getUsuarios().find(
            (u) => String(u.ra).toLowerCase() === String(ra || '').toLowerCase()
        ) || null;
    }

    salvarUsuario(dados, editIndex = -1) {
        const usuarios = this.getUsuarios();
        const ra = String(dados.ra || '').trim();

        if (!ra || !String(dados.nome || '').trim()) {
            return { ok: false, erro: 'Preencha o nome completo e o RA/Login.' };
        }

        const duplicado = usuarios.some(
            (u, i) => String(u.ra).toLowerCase() === ra.toLowerCase() && i !== editIndex
        );
        if (duplicado) {
            return { ok: false, erro: 'Já existe uma conta cadastrada com esse RA/Login.' };
        }

        const anterior = editIndex >= 0 ? usuarios[editIndex] : null;
        const repInput = dados.reputacao !== undefined ? Number(dados.reputacao) : Number(dados.pontos);
        const reputacaoValida = Number.isFinite(repInput)
            ? Math.min(100, Math.max(0, repInput))
            : (anterior ? Number(anterior.reputacao ?? 100) : REGRAS_EMPRESTIMO.reputacaoInicial);

        let senhaHash = anterior ? anterior.senhaHash : '';
        let precisaTrocarSenha = anterior ? anterior.precisaTrocarSenha : false;
        let senhaTemporariaGerada = null;

        // Ao criar nova conta (ou se o Admin preencheu nova senha temporária)
        const senhaInformada = String(dados.senhaTemporaria || '').trim();
        if (!anterior) {
            senhaTemporariaGerada = senhaInformada || BibliotecaStore.sugerirSenhaTemporaria(ra);
            senhaHash = BibliotecaStore.gerarHashSenha(ra, senhaTemporariaGerada);
            precisaTrocarSenha = (dados.permissao || 'Aluno') === 'Aluno';
        } else if (senhaInformada) {
            senhaTemporariaGerada = senhaInformada;
            senhaHash = BibliotecaStore.gerarHashSenha(ra, senhaInformada);
            precisaTrocarSenha = (dados.permissao || anterior.permissao) === 'Aluno';
        }

        const registro = {
            nome: String(dados.nome).trim(),
            ra,
            turma: String(dados.turma || '').trim(),
            permissao: dados.permissao || 'Aluno',
            reputacao: reputacaoValida,
            pontos: reputacaoValida,
            xpBonusMissoes: anterior ? Number(anterior.xpBonusMissoes || 0) : 0,
            suspenso: anterior ? anterior.suspenso : false,
            motivoSuspensao: anterior ? anterior.motivoSuspensao : '',
            diasSuspensao: anterior ? anterior.diasSuspensao : 0,
            senhaHash,
            precisaTrocarSenha,
            personalizacao: anterior ? anterior.personalizacao : undefined
        };

        if (editIndex >= 0 && anterior) {
            usuarios[editIndex] = registro;
        } else {
            usuarios.push(registro);
        }

        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria(
            anterior ? 'CONTA_ATUALIZADA' : 'CONTA_CRIADA',
            `${registro.nome} (${registro.ra}) — Perfil: ${registro.permissao}`
        );
        return { ok: true, usuario: registro, senhaTemporaria: senhaTemporariaGerada };
    }

    removerUsuario(index) {
        const usuarios = this.getUsuarios();
        const usuario = usuarios[index];
        if (!usuario) return { ok: false, erro: 'Usuário não encontrado.' };

        if (this.getEmprestimos().some((e) => e.ra === usuario.ra)) {
            return { ok: false, erro: 'Este usuário possui empréstimos ativos e não pode ser excluído.' };
        }

        usuarios.splice(index, 1);
        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria('CONTA_REMOVIDA', `${usuario.nome} (${usuario.ra})`);
        return { ok: true };
    }

    /**
     * Importa uma turma de alunos em lote a partir de CSV (RA;Nome;Turma ou RA,Nome,Turma).
     */
    importarAlunosCSV(textoCSV) {
        const linhas = String(textoCSV || '')
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);

        if (!linhas.length) {
            return { ok: false, erro: 'O arquivo ou texto CSV está vazio.' };
        }

        const usuarios = this.getUsuarios();
        let importados = 0;
        let ignorados = 0;
        const listaSenhas = [];

        linhas.forEach((linha, idx) => {
            const sep = linha.includes(';') ? ';' : ',';
            const partes = linha.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
            if (partes.length < 2) {
                ignorados++;
                return;
            }

            const [raBruto, nomeBruto, turmaBruta = ''] = partes;
            // Ignora linha de cabeçalho se começar com "ra"
            if (idx === 0 && raBruto.toLowerCase() === 'ra') return;

            const ra = raBruto.trim();
            const nome = nomeBruto.trim();
            const turma = turmaBruta.trim() || 'Turma não informada';

            if (!ra || !nome) {
                ignorados++;
                return;
            }

            const jaExiste = usuarios.some((u) => String(u.ra).toLowerCase() === ra.toLowerCase());
            if (jaExiste) {
                ignorados++;
                return;
            }

            const senhaTemp = BibliotecaStore.sugerirSenhaTemporaria(ra);
            usuarios.push({
                nome,
                ra,
                turma,
                permissao: 'Aluno',
                pontos: REGRAS_EMPRESTIMO.pontosIniciais,
                suspenso: false,
                motivoSuspensao: '',
                diasSuspensao: 0,
                senhaHash: BibliotecaStore.gerarHashSenha(ra, senhaTemp),
                precisaTrocarSenha: true
            });
            importados++;
            listaSenhas.push({ ra, nome, turma, senhaTemp });
        });

        this._gravar(this.KEYS.usuarios, usuarios);
        if (importados > 0) {
            this.registrarAuditoria(
                'IMPORTACAO_LOTE_ALUNOS',
                `${importados} aluno(s) importado(s) via CSV (${ignorados} ignorado(s))`
            );
        }

        return { ok: true, importados, ignorados, listaSenhas };
    }

    // ========================================================================
    // EMPRÉSTIMOS E DEVOLUÇÕES
    // ========================================================================

    getEmprestimos() {
        return this._ler(this.KEYS.emprestimos, []);
    }

    getHistorico() {
        return this._ler(this.KEYS.historico, []);
    }

    registrarEmprestimo({ ra, codigoLivro, dataRetirada, dataLimite }) {
        const usuarios = this.getUsuarios();
        const livros = this.getLivros();
        const emprestimos = this.getEmprestimos();

        const usuario = usuarios.find((u) => u.ra === ra);
        const livro = livros.find((l) => l.codigo === codigoLivro);

        if (!usuario || !livro) {
            return { ok: false, erro: 'Selecione um leitor e um livro válidos.' };
        }
        if (!['Aluno', 'Professor'].includes(usuario.permissao)) {
            return { ok: false, erro: 'Somente alunos e professores leitores podem realizar empréstimos.' };
        }
        if (usuario.suspenso) {
            return { ok: false, erro: `Empréstimo bloqueado! ${usuario.nome} está suspenso (${usuario.motivoSuspensao}).` };
        }
        if (usuario.permissao === 'Aluno' && Number(usuario.reputacao ?? 100) < REGRAS_EMPRESTIMO.reputacaoMinimaEmprestimo) {
            return {
                ok: false,
                erro: `Empréstimo bloqueado! Reputação abaixo de ${REGRAS_EMPRESTIMO.reputacaoMinimaEmprestimo}/100. Regularize na Sala de Leitura.`
            };
        }
        if (livro.qtd <= 0) {
            return { ok: false, erro: 'Livro indisponível no momento.' };
        }
        if (!dataRetirada || !dataLimite || dataLimite < dataRetirada) {
            return { ok: false, erro: 'A data limite não pode ser anterior à data de retirada.' };
        }

        livro.qtd -= 1;

        const novoEmprestimo = {
            id: Date.now(),
            ra: usuario.ra,
            nomeAluno: usuario.nome,
            perfilLeitor: usuario.permissao,
            codigoLivro: livro.codigo,
            tituloLivro: livro.titulo,
            dataRetirada,
            dataLimite
        };

        emprestimos.push(novoEmprestimo);
        this._gravar(this.KEYS.livros, livros);
        this._gravar(this.KEYS.emprestimos, emprestimos);
        this.registrarAuditoria(
            'EMPRESTIMO_REGISTRADO',
            `${usuario.nome} (${usuario.ra}) retirou ${livro.codigo} (${livro.titulo})`
        );

        return { ok: true, emprestimo: novoEmprestimo };
    }

    registrarDevolucao(idEmprestimo) {
        const livros = this.getLivros();
        const usuarios = this.getUsuarios();
        const emprestimos = this.getEmprestimos();
        const historico = this.getHistorico();

        const index = emprestimos.findIndex((e) => e.id === Number(idEmprestimo));
        if (index === -1) return { ok: false, erro: 'Empréstimo não encontrado.' };

        const emp = emprestimos[index];
        const hoje = BibliotecaStore.hojeISO();
        const livro = livros.find((l) => l.codigo === emp.codigoLivro);
        const usuario = usuarios.find((u) => u.ra === emp.ra);

        if (livro) livro.qtd += 1;

        const noPrazo = hoje <= emp.dataLimite;
        const paginasLivro = livro ? Number(livro.paginas || 0) : 0;
        const xpGanho = REGRAS_EMPRESTIMO.xpPorLivro
            + Math.floor(paginasLivro / 10) * REGRAS_EMPRESTIMO.xpPor10Paginas
            + (noPrazo ? REGRAS_EMPRESTIMO.xpBonusNoPrazo : 0);

        let obs = noPrazo ? 'Devolvido no prazo' : 'Devolvido com atraso';

        if (usuario && usuario.permissao === 'Aluno') {
            const repAtual = Number(usuario.reputacao ?? 100);
            if (noPrazo) {
                usuario.reputacao = Math.min(100, repAtual + REGRAS_EMPRESTIMO.reputacaoBonusPrazo);
                usuario.pontos = usuario.reputacao;
                obs = `No prazo (+${xpGanho} XP, Reputação ${usuario.reputacao}/100)`;
            } else {
                usuario.reputacao = Math.max(0, repAtual - REGRAS_EMPRESTIMO.reputacaoPenalidadeAtraso);
                usuario.pontos = usuario.reputacao;
                obs = `Com atraso (+${xpGanho} XP leitura, -${REGRAS_EMPRESTIMO.reputacaoPenalidadeAtraso} Reputação)`;
            }
        }

        historico.unshift({
            nomeAluno: emp.nomeAluno,
            ra: emp.ra,
            tituloLivro: emp.tituloLivro,
            codigoLivro: emp.codigoLivro,
            categoria: livro ? livro.categoria : 'Geral',
            paginas: livro ? livro.paginas : 0,
            dataRetirada: emp.dataRetirada,
            dataLimite: emp.dataLimite,
            dataDevolucao: hoje,
            noPrazo,
            obs
        });

        emprestimos.splice(index, 1);
        this._gravar(this.KEYS.livros, livros);
        this._gravar(this.KEYS.usuarios, usuarios);
        this._gravar(this.KEYS.emprestimos, emprestimos);
        this._gravar(this.KEYS.historico, historico);
        this.registrarAuditoria(
            'DEVOLUCAO_REGISTRADA',
            `${emp.nomeAluno} (${emp.ra}) devolveu ${emp.codigoLivro} — ${obs}`
        );

        return { ok: true, noPrazo, obs };
    }

    // ========================================================================
    // SUSPENSÕES E SOLICITAÇÕES
    // ========================================================================

    aplicarSuspensao(ra, motivo, dias) {
        const usuarios = this.getUsuarios();
        const usuario = usuarios.find((u) => u.ra === ra);

        if (!usuario || usuario.permissao !== 'Aluno') {
            return { ok: false, erro: 'Selecione um aluno válido.' };
        }
        if (!String(motivo || '').trim() || Number(dias) <= 0) {
            return { ok: false, erro: 'Informe o motivo e a quantidade de dias.' };
        }

        usuario.suspenso = true;
        usuario.motivoSuspensao = String(motivo).trim();
        usuario.diasSuspensao = Number(dias);

        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria('SUSPENSAO_APLICADA', `${usuario.nome} (${usuario.ra}) — ${dias} dia(s): ${motivo}`);
        return { ok: true };
    }

    encerrarSuspensao(ra) {
        const usuarios = this.getUsuarios();
        const usuario = usuarios.find((u) => u.ra === ra);
        if (!usuario) return { ok: false, erro: 'Usuário não encontrado.' };

        usuario.suspenso = false;
        usuario.motivoSuspensao = '';
        usuario.diasSuspensao = 0;

        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria('SUSPENSAO_ENCERRADA', `${usuario.nome} (${usuario.ra}) liberado`);
        return { ok: true };
    }

    getSolicitacoes() {
        return this._ler(this.KEYS.solicitacoes, []);
    }

    criarSolicitacao({ tipo, ra, nomeUsuario, perfil, codigoLivro = '', tituloLivro = '', detalhes = '' }) {
        const solicitacoes = this.getSolicitacoes();
        const nova = {
            id: Date.now(),
            tipo,
            ra,
            nomeUsuario,
            perfil,
            codigoLivro,
            tituloLivro,
            detalhes: String(detalhes || '').trim(),
            data: BibliotecaStore.hojeISO(),
            status: 'Pendente'
        };
        solicitacoes.unshift(nova);
        this._gravar(this.KEYS.solicitacoes, solicitacoes);
        return { ok: true, solicitacao: nova };
    }

    atualizarStatusSolicitacao(id, novoStatus) {
        const solicitacoes = this.getSolicitacoes();
        const item = solicitacoes.find((s) => s.id === Number(id));
        if (!item) return { ok: false, erro: 'Solicitação não encontrada.' };

        item.status = novoStatus;

        if (novoStatus === 'Aprovada' && item.tipo === 'Renovação') {
            const emprestimos = this.getEmprestimos();
            const emp = emprestimos.find(
                (e) => e.ra === item.ra && e.codigoLivro === item.codigoLivro
            );
            if (emp) {
                const diasExtras = item.perfil === 'Professor'
                    ? REGRAS_EMPRESTIMO.prazoProfessorDias
                    : REGRAS_EMPRESTIMO.prazoAlunoDias;
                emp.dataLimite = BibliotecaStore.adicionarDiasISO(emp.dataLimite, diasExtras);
                this._gravar(this.KEYS.emprestimos, emprestimos);
            }
        }

        this._gravar(this.KEYS.solicitacoes, solicitacoes);
        return { ok: true };
    }

    // ========================================================================
    // MOTOR DE GAMIFICAÇÃO AVANÇADO (12 INSÍGNIAS, MISSÕES, PERSONALIZAÇÃO & VITRINE)
    // ========================================================================

    getPersonalizacaoAluno(ra) {
        const aluno = this.buscarUsuarioPorRA(ra);
        const padrao = {
            apelido: aluno ? aluno.nome.split(' ')[0] : 'Leitor',
            mostrarNaVitrine: false,
            avatar: {
                fundo: 'vinho',
                estilo: 'leitor',
                acessorio: 'nenhum',
                moldura: 'classica'
            },
            temaPassaporte: 'vinho',
            tituloEquipado: 'Leitor da Escola',
            insigniasDestaque: [],
            missoesResgatadas: []
        };

        if (!aluno || !aluno.personalizacao) return padrao;
        return {
            ...padrao,
            ...aluno.personalizacao,
            avatar: { ...padrao.avatar, ...(aluno.personalizacao.avatar || {}) },
            insigniasDestaque: Array.isArray(aluno.personalizacao.insigniasDestaque)
                ? aluno.personalizacao.insigniasDestaque.slice(0, 3)
                : [],
            missoesResgatadas: Array.isArray(aluno.personalizacao.missoesResgatadas)
                ? aluno.personalizacao.missoesResgatadas
                : []
        };
    }

    salvarPersonalizacaoAluno(ra, dados) {
        const usuarios = this.getUsuarios();
        const usuario = usuarios.find((u) => String(u.ra).toLowerCase() === String(ra).toLowerCase());
        if (!usuario) return { ok: false, erro: 'Aluno não encontrado.' };

        const gam = this.calcularGamificacao(usuario.ra);
        const desbloqueadas = new Set(gam.conquistas.filter((c) => c.desbloqueada).map((c) => c.id));
        const atual = this.getPersonalizacaoAluno(usuario.ra);

        // Valida itens desbloqueáveis contra as insígnias conquistadas
        const validarReq = (req) => !req || desbloqueadas.has(req);

        const reqAcessorios = {
            nenhum: null,
            marcador: null,
            oculos: 'entrega-certa',
            'pena-ouro': 'folego-leitor',
            louros: 'colecionador-faixa'
        };
        const reqMolduras = {
            classica: null,
            bronze: 'leitor-constante',
            prata: 'sequencia-fogo',
            ouro: 'intocavel'
        };
        const reqTemas = {
            vinho: null,
            esmeralda: 'explorador-generos',
            noturno: 'mil-paginas',
            pergaminho: 'enciclopedia-viva'
        };
        const reqTitulos = {
            'Leitor da Escola': null,
            'Leitor Iniciante': 'primeiro-capitulo',
            'Guardião Pontual': 'pontualidade',
            Maratonista: 'maratonista',
            'Lenda da Biblioteca': 'colecionador-faixa'
        };

        const reqEstilosNivel = {
            leitor: 1,
            brasao: 1,
            coruja: 2,
            bussola: 4,
            pena: 6,
            estrela: 8
        };
        const reqFundosNivel = {
            vinho: 1,
            grafite: 1,
            esmeralda: 2,
            marinho: 3,
            terracota: 5,
            ameixa: 7
        };

        const novoEstilo = dados.avatar?.estilo ?? atual.avatar.estilo;
        const novoFundo = dados.avatar?.fundo ?? atual.avatar.fundo;
        const novoAcessorio = dados.avatar?.acessorio ?? atual.avatar.acessorio;
        const novaMoldura = dados.avatar?.moldura ?? atual.avatar.moldura;
        const novoTema = dados.temaPassaporte ?? atual.temaPassaporte;
        const novoTitulo = dados.tituloEquipado ?? atual.tituloEquipado;

        if ((reqEstilosNivel[novoEstilo] || 1) > gam.nivelAtual.nivel) {
            return { ok: false, erro: `Este estilo de avatar desbloqueia no Nível ${reqEstilosNivel[novoEstilo]}.` };
        }
        if ((reqFundosNivel[novoFundo] || 1) > gam.nivelAtual.nivel) {
            return { ok: false, erro: `Esta cor de fundo desbloqueia no Nível ${reqFundosNivel[novoFundo]}.` };
        }
        if (!validarReq(reqAcessorios[novoAcessorio])) {
            return { ok: false, erro: 'Este acessório ainda está bloqueado. Conclua a insígnia correspondente.' };
        }
        if (!validarReq(reqMolduras[novaMoldura])) {
            return { ok: false, erro: 'Esta moldura ainda está bloqueada. Conclua a insígnia correspondente.' };
        }
        if (!validarReq(reqTemas[novoTema])) {
            return { ok: false, erro: 'Este tema do Passaporte ainda está bloqueado.' };
        }
        if (!validarReq(reqTitulos[novoTitulo])) {
            return { ok: false, erro: 'Este título ainda está bloqueado.' };
        }

        const apelidoLimpo = String(dados.apelido ?? atual.apelido).trim().slice(0, 24) || usuario.nome.split(' ')[0];
        const destaquesFiltrados = Array.isArray(dados.insigniasDestaque)
            ? dados.insigniasDestaque.filter((id) => desbloqueadas.has(id)).slice(0, 3)
            : atual.insigniasDestaque;

        usuario.personalizacao = {
            ...atual,
            apelido: apelidoLimpo,
            mostrarNaVitrine: typeof dados.mostrarNaVitrine === 'boolean'
                ? dados.mostrarNaVitrine
                : atual.mostrarNaVitrine,
            avatar: {
                fundo: novoFundo,
                estilo: novoEstilo,
                acessorio: novoAcessorio,
                moldura: novaMoldura
            },
            temaPassaporte: novoTema,
            tituloEquipado: novoTitulo,
            insigniasDestaque: destaquesFiltrados,
            missoesResgatadas: atual.missoesResgatadas
        };

        this._gravar(this.KEYS.usuarios, usuarios);
        return { ok: true, personalizacao: usuario.personalizacao };
    }

    calcularGamificacao(ra) {
        const aluno = this.buscarUsuarioPorRA(ra);
        const reputacao = aluno ? Number(aluno.reputacao ?? aluno.pontos ?? 100) : 100;
        const historicoAluno = this.getHistorico().filter((h) => h.ra === ra);
        const livrosCatalogo = this.getLivros();

        const categorias = new Set();
        let devolucoesNoPrazo = 0;
        let maiorLivroPaginas = 0;
        let paginasTotais = 0;
        let xpLeituras = 0;

        historicoAluno.forEach((h) => {
            const livroRef = livrosCatalogo.find((l) => l.codigo === h.codigoLivro);
            const cat = h.categoria || (livroRef ? livroRef.categoria : null);
            const pags = Number(h.paginas || (livroRef ? livroRef.paginas : 0));
            const noPrazo = h.noPrazo === true || String(h.obs || '').toLowerCase().includes('no prazo');

            if (cat) categorias.add(cat);
            if (pags > maiorLivroPaginas) maiorLivroPaginas = pags;
            paginasTotais += pags;
            if (noPrazo) devolucoesNoPrazo++;

            // Fórmula transparente de XP (nunca regride)
            xpLeituras += REGRAS_EMPRESTIMO.xpPorLivro
                + Math.floor(pags / 10) * REGRAS_EMPRESTIMO.xpPor10Paginas
                + (noPrazo ? REGRAS_EMPRESTIMO.xpBonusNoPrazo : 0);
        });

        let streakAtual = 0;
        for (const h of historicoAluno) {
            const ok = h.noPrazo === true || String(h.obs || '').toLowerCase().includes('no prazo');
            if (ok) streakAtual++;
            else break;
        }

        const criarInsignia = (id, trilha, raridade, titulo, descricao, icone, atual, meta, recompensa) => ({
            id,
            trilha,
            raridade,
            titulo,
            descricao,
            icone,
            atual: Math.min(atual, meta),
            meta,
            progressoPct: Math.min(100, Math.round((Math.min(atual, meta) / meta) * 100)),
            desbloqueada: atual >= meta,
            recompensa
        });

        const baseConquistas = [
            criarInsignia('primeiro-capitulo', 'Explorador', 'Comum', 'Primeiro Capítulo', 'Conclua sua primeira leitura', 'book-open', historicoAluno.length, 1, 'Título: Leitor Iniciante (+30 XP)'),
            criarInsignia('leitor-constante', 'Explorador', 'Rara', 'Leitor Constante', 'Conclua 3 livros emprestados', 'book', historicoAluno.length, 3, 'Moldura: Bronze Editorial (+30 XP)'),
            criarInsignia('explorador-generos', 'Explorador', 'Rara', 'Explorador de Gêneros', 'Leia 2 categorias diferentes', 'compass', categorias.size, 2, 'Tema: Esmeralda Botânica (+30 XP)'),
            criarInsignia('enciclopedia-viva', 'Explorador', 'Lendária', 'Enciclopédia Viva', 'Leia 4 categorias diferentes', 'layers', categorias.size, 4, 'Tema: Pergaminho Real (+30 XP)'),

            criarInsignia('entrega-certa', 'Disciplina', 'Comum', 'Entrega Certa', 'Devolva 1 livro dentro do prazo', 'check-circle', devolucoesNoPrazo, 1, 'Acessório: Óculos Literários (+30 XP)'),
            criarInsignia('pontualidade', 'Disciplina', 'Rara', 'Pontualidade Exemplar', 'Devolva 3 livros no prazo', 'clock', devolucoesNoPrazo, 3, 'Título: Guardião Pontual (+30 XP)'),
            criarInsignia('sequencia-fogo', 'Disciplina', 'Épica', 'Sequência de Fogo', 'Mantenha 3 devoluções seguidas no prazo', 'flame', streakAtual, 3, 'Moldura: Prata Botânica (+30 XP)'),
            criarInsignia('intocavel', 'Disciplina', 'Lendária', 'Intocável', 'Alcance 5 devoluções dentro do prazo', 'shield', devolucoesNoPrazo, 5, 'Moldura: Ouro Colecionador (+30 XP)'),

            criarInsignia('folego-leitor', 'Desafio', 'Comum', 'Fôlego de Leitor', 'Acumule 200 páginas lidas', 'feather', paginasTotais, 200, 'Acessório: Pena Dourada (+30 XP)'),
            criarInsignia('maratonista', 'Desafio', 'Rara', 'Maratonista Literário', 'Leia um livro com 250+ páginas', 'trophy', maiorLivroPaginas, 250, 'Título: Maratonista (+30 XP)'),
            criarInsignia('mil-paginas', 'Desafio', 'Épica', 'Mil Páginas', 'Acumule 1000 páginas lidas na escola', 'star', paginasTotais, 1000, 'Tema: Azul Noturno (+30 XP)')
        ];

        const desbloqueadasBase = baseConquistas.filter((c) => c.desbloqueada).length;
        const colecionador = criarInsignia(
            'colecionador-faixa',
            'Desafio',
            'Lendária',
            'Colecionador da Faixa',
            'Desbloqueie 6 insígnias na sua faixa',
            'award',
            desbloqueadasBase,
            6,
            'Coroa de Louros + Título Lenda (+30 XP)'
        );

        const conquistas = [...baseConquistas, colecionador];
        const totalDesbloqueadas = conquistas.filter((c) => c.desbloqueada).length;

        const xpInsignias = totalDesbloqueadas * REGRAS_EMPRESTIMO.xpPorInsignia;
        const xpMissoes = aluno ? Number(aluno.xpBonusMissoes || 0) : 0;
        const xp = xpLeituras + xpInsignias + xpMissoes;

        const idxNivel = NIVEIS_LEITOR.findIndex((n) => xp >= n.min && xp <= n.max);
        const nivelAtual = NIVEIS_LEITOR[idxNivel >= 0 ? idxNivel : 0];
        const proximoNivel = NIVEIS_LEITOR[idxNivel + 1] || null;

        let percentualXP = 100;
        let faltamXP = 0;
        if (proximoNivel) {
            const faixa = proximoNivel.min - nivelAtual.min;
            const progresso = Math.max(0, xp - nivelAtual.min);
            percentualXP = Math.min(100, Math.round((progresso / faixa) * 100));
            faltamXP = Math.max(0, proximoNivel.min - xp);
        }

        return {
            xp,
            xpLeituras,
            xpInsignias,
            xpMissoes,
            reputacao,
            pontos: xp,
            nivelAtual,
            proximoNivel,
            percentualXP,
            faltamXP,
            faltamPontos: faltamXP,
            livrosLidos: historicoAluno.length,
            devolucoesNoPrazo,
            streakAtual,
            paginasTotais,
            categoriasLidas: categorias.size,
            totalDesbloqueadas,
            conquistas
        };
    }

    // ========================================================================
    // TEMPORADAS (RESET DE MISSÕES) & CRIADOR DE MISSÕES PELO ADMIN
    // ========================================================================

    getTemporadaAtual() {
        const padrao = {
            id: 'temp_2026_1',
            nome: '1º Bimestre 2026',
            inicioEm: '2026-01-01'
        };
        const salva = this._ler(this.KEYS.temporada, null);
        return salva && salva.id ? salva : padrao;
    }

    iniciarNovaTemporada(novoNome) {
        const nomeLimpo = String(novoNome || '').trim();
        if (!nomeLimpo) {
            return { ok: false, erro: 'Informe um nome para a nova temporada (Ex: 2º Bimestre 2026).' };
        }
        const nova = {
            id: `temp_${Date.now()}`,
            nome: nomeLimpo,
            inicioEm: BibliotecaStore.hojeISO()
        };
        this._gravar(this.KEYS.temporada, nova);
        this.registrarAuditoria('NOVA_TEMPORADA', `Temporada iniciada: "${nova.nome}" (a partir de ${nova.inicioEm})`);
        return { ok: true, temporada: nova };
    }

    getMissoesCadastradas() {
        const salvas = this._ler(this.KEYS.missoes, null);
        if (Array.isArray(salvas) && salvas.length > 0) return salvas;

        const padrao = [
            {
                id: 'missao-generos',
                titulo: 'Explorar 2 gêneros literários',
                tipo: 'generos',
                categoriaAlvo: '',
                meta: 2,
                xp: 40,
                ativa: true
            },
            {
                id: 'missao-paginas',
                titulo: 'Somar 300 páginas lidas na temporada',
                tipo: 'paginas',
                categoriaAlvo: '',
                meta: 300,
                xp: 60,
                ativa: true
            },
            {
                id: 'missao-prazo',
                titulo: 'Concluir 2 devoluções no prazo',
                tipo: 'prazo',
                categoriaAlvo: '',
                meta: 2,
                xp: 80,
                ativa: true
            }
        ];
        this._gravar(this.KEYS.missoes, padrao);
        return padrao;
    }

    criarMissaoAdmin({ titulo, tipo, categoriaAlvo = '', meta, xp }) {
        const tituloLimpo = String(titulo || '').trim();
        const metaNum = Number(meta);
        const xpNum = Number(xp);
        const tiposValidos = ['livros', 'paginas', 'generos', 'prazo', 'categoria_especifica'];

        if (!tituloLimpo) return { ok: false, erro: 'Informe o título da missão.' };
        if (!tiposValidos.includes(tipo)) return { ok: false, erro: 'Tipo de meta inválido.' };
        if (tipo === 'categoria_especifica' && !String(categoriaAlvo || '').trim()) {
            return { ok: false, erro: 'Informe a categoria desejada (Ex: Literatura, Ciências).' };
        }
        if (!Number.isFinite(metaNum) || metaNum <= 0) return { ok: false, erro: 'Informe uma meta maior que zero.' };
        if (!Number.isFinite(xpNum) || xpNum < 5 || xpNum > 300) {
            return { ok: false, erro: 'O bônus de XP deve ficar entre 5 e 300 XP.' };
        }

        const lista = this.getMissoesCadastradas();
        const nova = {
            id: `m_${Date.now()}`,
            titulo: tituloLimpo,
            tipo,
            categoriaAlvo: String(categoriaAlvo || '').trim(),
            meta: metaNum,
            xp: xpNum,
            ativa: true
        };

        lista.unshift(nova);
        this._gravar(this.KEYS.missoes, lista);
        this.registrarAuditoria('MISSAO_CRIADA', `"${nova.titulo}" (+${nova.xp} XP)`);
        return { ok: true, missao: nova };
    }

    alternarMissaoAtiva(id) {
        const lista = this.getMissoesCadastradas();
        const item = lista.find((m) => m.id === id);
        if (!item) return { ok: false, erro: 'Missão não encontrada.' };
        item.ativa = !item.ativa;
        this._gravar(this.KEYS.missoes, lista);
        this.registrarAuditoria('MISSAO_STATUS', `"${item.titulo}": ${item.ativa ? 'Ativada' : 'Pausada'}`);
        return { ok: true, ativa: item.ativa };
    }

    removerMissaoAdmin(id) {
        const lista = this.getMissoesCadastradas();
        const idx = lista.findIndex((m) => m.id === id);
        if (idx === -1) return { ok: false, erro: 'Missão não encontrada.' };
        const [removida] = lista.splice(idx, 1);
        this._gravar(this.KEYS.missoes, lista);
        this.registrarAuditoria('MISSAO_REMOVIDA', `"${removida.titulo}"`);
        return { ok: true };
    }

    getMissoesTemporada(ra) {
        const temporada = this.getTemporadaAtual();
        const pers = this.getPersonalizacaoAluno(ra);
        const resgatadas = new Set(pers.missoesResgatadas || []);
        const livrosCatalogo = this.getLivros();

        // Filtra apenas devoluções realizadas dentro da temporada atual
        const histTemporada = this.getHistorico().filter(
            (h) => h.ra === ra && (!h.dataDevolucao || h.dataDevolucao >= temporada.inicioEm)
        );

        const categoriasTemp = new Set();
        let paginasTemp = 0;
        let prazoTemp = 0;
        const porCategoria = {};

        histTemporada.forEach((h) => {
            const livroRef = livrosCatalogo.find((l) => l.codigo === h.codigoLivro);
            const cat = h.categoria || (livroRef ? livroRef.categoria : 'Geral');
            const pags = Number(h.paginas || (livroRef ? livroRef.paginas : 0));
            const noPrazo = h.noPrazo === true || String(h.obs || '').toLowerCase().includes('no prazo');

            if (cat) {
                categoriasTemp.add(cat);
                const chaveCat = cat.toLowerCase();
                porCategoria[chaveCat] = (porCategoria[chaveCat] || 0) + 1;
            }
            paginasTemp += pags;
            if (noPrazo) prazoTemp++;
        });

        const ativas = this.getMissoesCadastradas().filter((m) => m.ativa);

        return ativas.map((m) => {
            let valorAtual = 0;
            if (m.tipo === 'livros') valorAtual = histTemporada.length;
            else if (m.tipo === 'paginas') valorAtual = paginasTemp;
            else if (m.tipo === 'generos') valorAtual = categoriasTemp.size;
            else if (m.tipo === 'prazo') valorAtual = prazoTemp;
            else if (m.tipo === 'categoria_especifica') {
                valorAtual = porCategoria[String(m.categoriaAlvo || '').toLowerCase()] || 0;
            }

            const atual = Math.min(valorAtual, m.meta);
            const chaveResgate = `${temporada.id}:${m.id}`;
            const jaResgatou = resgatadas.has(chaveResgate) || (temporada.id === 'temp_2026_1' && resgatadas.has(m.id));

            return {
                ...m,
                temporadaNome: temporada.nome,
                atual,
                concluida: atual >= m.meta,
                resgatada: jaResgatou,
                progressoPct: Math.min(100, Math.round((atual / m.meta) * 100))
            };
        });
    }

    resgatarMissao(ra, missaoId) {
        const usuarios = this.getUsuarios();
        const usuario = usuarios.find((u) => String(u.ra).toLowerCase() === String(ra).toLowerCase());
        if (!usuario) return { ok: false, erro: 'Aluno não encontrado.' };

        const temporada = this.getTemporadaAtual();
        const missoes = this.getMissoesTemporada(usuario.ra);
        const missao = missoes.find((m) => m.id === missaoId);
        if (!missao) return { ok: false, erro: 'Missão não encontrada.' };
        if (!missao.concluida) return { ok: false, erro: 'Conclua a meta antes de resgatar o bônus.' };
        if (missao.resgatada) return { ok: false, erro: 'Bônus desta missão já foi resgatado nesta temporada.' };

        const pers = this.getPersonalizacaoAluno(usuario.ra);
        const chaveResgate = `${temporada.id}:${missao.id}`;
        pers.missoesResgatadas = [...pers.missoesResgatadas, chaveResgate];
        usuario.personalizacao = pers;
        usuario.xpBonusMissoes = Number(usuario.xpBonusMissoes || 0) + missao.xp;

        this._gravar(this.KEYS.usuarios, usuarios);
        this.registrarAuditoria('MISSAO_RESGATADA', `${usuario.nome} resgatou "${missao.titulo}" (+${missao.xp} XP — ${temporada.nome})`);
        const gamAtual = this.calcularGamificacao(usuario.ra);
        return { ok: true, xp: missao.xp, xpTotal: gamAtual.xp, nivel: gamAtual.nivelAtual.nivel };
    }

    /**
     * Vitrine opt-in de leitores da escola (usa apenas Apelido Literário,
     * nunca expondo RA ou dados sensíveis — LGPD escolar).
     */
    getVitrineLeitores() {
        const sessao = this.getSessao();
        const alunos = this.getUsuarios().filter((u) => u.permissao === 'Aluno');
        return alunos
            .map((a) => {
                const pers = this.getPersonalizacaoAluno(a.ra);
                if (!pers.mostrarNaVitrine) return null;
                const gam = this.calcularGamificacao(a.ra);
                return {
                    idVitrine: `v_${BibliotecaStore.gerarHashSenha(a.ra, 'vitrine').slice(3, 11)}`,
                    ehProprio: Boolean(sessao && sessao.ra === a.ra),
                    apelido: pers.apelido,
                    turma: a.turma,
                    titulo: pers.tituloEquipado,
                    avatar: pers.avatar,
                    nivelNum: gam.nivelAtual.nivel,
                    nivel: `Nv. ${gam.nivelAtual.nivel} • ${gam.nivelAtual.nome}`,
                    xp: gam.xp,
                    pontos: gam.xp,
                    insignias: gam.totalDesbloqueadas,
                    totalInsignias: gam.conquistas.length,
                    paginasTotais: gam.paginasTotais,
                    streakAtual: gam.streakAtual,
                    categoriasLidas: gam.categoriasLidas,
                    livrosLidos: gam.livrosLidos,
                    destaques: pers.insigniasDestaque
                        .map((id) => gam.conquistas.find((c) => c.id === id && c.desbloqueada))
                        .filter(Boolean)
                };
            })
            .filter(Boolean)
            .sort((a, b) => b.xp - a.xp || b.insignias - a.insignias);
    }

    /**
     * Mural colaborativo das turmas que mais leem (agregado por turma,
     * preservando a privacidade individual dos alunos — LGPD escolar).
     */
    getRankingTurmas() {
        const alunos = this.getUsuarios().filter((u) => u.permissao === 'Aluno');
        const historico = this.getHistorico();
        const mapa = new Map();

        alunos.forEach((a) => {
            const turma = a.turma || 'Sem Turma';
            if (!mapa.has(turma)) {
                mapa.set(turma, { turma, totalLeituras: 0, somaXP: 0, qtdAlunos: 0 });
            }
            const item = mapa.get(turma);
            const gam = this.calcularGamificacao(a.ra);
            item.somaXP += gam.xp;
            item.qtdAlunos += 1;
        });

        historico.forEach((h) => {
            const aluno = alunos.find((a) => a.ra === h.ra);
            if (!aluno) return;
            const turma = aluno.turma || 'Sem Turma';
            if (mapa.has(turma)) {
                mapa.get(turma).totalLeituras += 1;
            }
        });

        return Array.from(mapa.values())
            .map((t) => ({
                turma: t.turma,
                totalLeituras: t.totalLeituras,
                mediaXP: t.qtdAlunos ? Math.round(t.somaXP / t.qtdAlunos) : 0,
                mediaPontos: t.qtdAlunos ? Math.round(t.somaXP / t.qtdAlunos) : 0,
                qtdAlunos: t.qtdAlunos
            }))
            .sort((a, b) => b.totalLeituras - a.totalLeituras || b.mediaXP - a.mediaXP);
    }

    // ========================================================================
    // RODAPÉ OFICIAL DE AUTORIA
    // ========================================================================

    static renderizarRodapeAutoria(elementoId = 'rodape-autoria') {
        const el = document.getElementById(elementoId);
        if (!el) return;
        const projeto = BibliotecaStore.escaparHTML(CREDITOS_SISTEMA.projeto);
        const autora = BibliotecaStore.escaparHTML(CREDITOS_SISTEMA.autora);
        const turma = BibliotecaStore.escaparHTML(CREDITOS_SISTEMA.turma);
        const ano = BibliotecaStore.escaparHTML(CREDITOS_SISTEMA.ano);

        el.innerHTML = `
            <p class="autoria-texto">
                <strong>${projeto}</strong> &copy; ${ano} &bull; Desenvolvido por <strong>${autora}</strong>
                <span class="autoria-turma">${turma}</span>
            </p>
        `;
    }
}

const store = new BibliotecaStore();
