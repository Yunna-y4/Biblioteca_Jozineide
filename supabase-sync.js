/**
 * ============================================================================
 * BIBLIOTECA JOZINEIDE — CONECTOR REST DE SINCRONIZAÇÃO COM SUPABASE
 * ============================================================================
 * Desenvolvido por: Nathalia Tavares Neri
 * Turma: Desenvolvimento de Sistemas - 3ª Série A (2026)
 *
 * Arquitetura POO zero-dependências (usa fetch nativo sobre HTTPS):
 * - Quando SUPABASE_CONFIG (supabase-config.js) está vazio, o sistema opera
 *   em Modo Local (localStorage) sem qualquer erro.
 * - Quando url e anonKey estão preenchidos, todas as alterações no
 *   BibliotecaStore são persistidas automaticamente no PostgreSQL do Supabase
 *   (tabela public.biblioteca_estado) e sincronizadas entre o PC da Sala de
 *   Leitura e os celulares dos alunos.
 * ============================================================================
 */

class SupabaseSync {
    static ultimoStatus = 'local'; // 'local' | 'sincronizando' | 'nuvem' | 'offline'
    static ultimaSincronizacao = null;
    static ultimoErro = '';

    /**
     * Verifica se as credenciais públicas do Supabase foram configuradas.
     */
    static ativo() {
        return (
            typeof isSupabaseConfigurado === 'function' &&
            isSupabaseConfigurado() &&
            typeof fetch === 'function'
        );
    }

    /**
     * Retorna a URL base da tabela REST de sincronização.
     */
    static _getEndpoint(query = '') {
        const base = String(SUPABASE_CONFIG.url || '').trim().replace(/\/+$/, '');
        return `${base}/rest/v1/biblioteca_estado${query}`;
    }

    /**
     * Cabeçalhos padrão exigidos pela API PostgREST do Supabase.
     * Suporta tanto a nova "Publishable key" (sb_publishable_...) quanto
     * a chave legada "anon public" em formato JWT (eyJ...).
     */
    static _getHeaders(extras = {}) {
        const chave = String(SUPABASE_CONFIG.anonKey || '').trim();
        const headers = {
            apikey: chave,
            'Content-Type': 'application/json',
            ...extras
        };
        // Apenas chaves JWT (eyJ...) devem ir em Authorization: Bearer
        if (chave.startsWith('eyJ')) {
            headers.Authorization = `Bearer ${chave}`;
        }
        return headers;
    }

    /**
     * Notifica as telas (Admin / Aluno / Login) sobre mudanças no estado da nuvem.
     */
    static _atualizarStatus(novoStatus, erro = '') {
        this.ultimoStatus = novoStatus;
        this.ultimoErro = erro;
        if (novoStatus === 'nuvem') {
            this.ultimaSincronizacao = new Date().toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit'
            });
        }
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('jozineide-sync-status', {
                detail: {
                    status: this.ultimoStatus,
                    ultimaSincronizacao: this.ultimaSincronizacao,
                    erro: this.ultimoErro
                }
            }));
        }
    }

    /**
     * Carrega todo o estado sincronizado da tabela public.biblioteca_estado.
     * Retorna { ok: true, mapa: { [chave]: dados } } ou { ok: false, erro }.
     */
    static async carregarTudo() {
        if (!this.ativo()) {
            this._atualizarStatus('local');
            return { ok: false, motivo: 'local', mapa: {} };
        }

        this._atualizarStatus('sincronizando');
        try {
            const resp = await fetch(this._getEndpoint('?select=chave,dados'), {
                method: 'GET',
                headers: this._getHeaders()
            });

            if (!resp.ok) {
                const detalhe = `HTTP ${resp.status}`;
                this._atualizarStatus('offline', detalhe);
                return { ok: false, erro: detalhe, mapa: {} };
            }

            const linhas = await resp.json();
            const mapa = {};
            if (Array.isArray(linhas)) {
                linhas.forEach((linha) => {
                    if (linha && typeof linha.chave === 'string') {
                        mapa[linha.chave] = linha.dados;
                    }
                });
            }

            this._atualizarStatus('nuvem');
            return { ok: true, mapa };
        } catch (erro) {
            const msg = erro && erro.message ? erro.message : 'Falha de rede';
            console.warn('[SupabaseSync] Falha ao carregar dados da nuvem:', msg);
            this._atualizarStatus('offline', msg);
            return { ok: false, erro: msg, mapa: {} };
        }
    }

    /**
     * Salva (upsert) uma única chave no PostgreSQL do Supabase.
     */
    static async salvarChave(chave, dados) {
        if (!this.ativo()) return { ok: false, motivo: 'local' };

        try {
            const payload = {
                chave: String(chave),
                dados,
                atualizado_em: new Date().toISOString()
            };

            const resp = await fetch(this._getEndpoint('?on_conflict=chave'), {
                method: 'POST',
                headers: this._getHeaders({
                    Prefer: 'resolution=merge-duplicates,return=minimal'
                }),
                body: JSON.stringify(payload)
            });

            if (!resp.ok) {
                const detalhe = `HTTP ${resp.status}`;
                this._atualizarStatus('offline', detalhe);
                return { ok: false, erro: detalhe };
            }

            this._atualizarStatus('nuvem');
            return { ok: true };
        } catch (erro) {
            const msg = erro && erro.message ? erro.message : 'Falha de rede';
            console.warn(`[SupabaseSync] Falha ao salvar ${chave} na nuvem:`, msg);
            this._atualizarStatus('offline', msg);
            return { ok: false, erro: msg };
        }
    }

    /**
     * Envia um lote de chaves em uma única requisição HTTP (usado na 1ª carga).
     */
    static async salvarLote(mapaChaves) {
        if (!this.ativo()) return { ok: false, motivo: 'local' };

        const agora = new Date().toISOString();
        const registros = Object.entries(mapaChaves || {}).map(([chave, dados]) => ({
            chave: String(chave),
            dados,
            atualizado_em: agora
        }));

        if (registros.length === 0) return { ok: true };

        try {
            const resp = await fetch(this._getEndpoint('?on_conflict=chave'), {
                method: 'POST',
                headers: this._getHeaders({
                    Prefer: 'resolution=merge-duplicates,return=minimal'
                }),
                body: JSON.stringify(registros)
            });

            if (!resp.ok) {
                const detalhe = `HTTP ${resp.status}`;
                this._atualizarStatus('offline', detalhe);
                return { ok: false, erro: detalhe };
            }

            this._atualizarStatus('nuvem');
            return { ok: true };
        } catch (erro) {
            const msg = erro && erro.message ? erro.message : 'Falha de rede';
            console.warn('[SupabaseSync] Falha ao enviar lote inicial:', msg);
            this._atualizarStatus('offline', msg);
            return { ok: false, erro: msg };
        }
    }
}
