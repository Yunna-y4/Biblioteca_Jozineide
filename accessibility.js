/**
 * ============================================================================
 * ACCESSIBILITY.JS — MÓDULO DE ACESSIBILIDADE INCLUSIVA (WCAG 2.1 AA/AAA)
 * ============================================================================
 * - Skip Link ("Ir para o conteúdo principal")
 * - Painel discreto de Acessibilidade (Fonte A-/A+, Alto Contraste AAA,
 *   Modo Leitura/Dislexia, Reduzir Animações) com persistência
 * - Atalho global ESC para fechar modais e painéis
 * - Leitura em Voz Alta nativa em pt-BR (Web Speech API)
 * - Widget oficial VLibras (Governo Federal) carregado de forma não-intrusiva
 * ============================================================================
 */

class AccessibilityManager {
    static STORAGE_KEY = 'jozineide_a11y';
    static ESCALAS_FONTE = [90, 100, 112, 125, 135];
    static _falando = false;

    constructor() {
        this.prefs = this._carregarPreferencias();
        this._injetarSkipLink();
        this._injetarPainel();
        this._aplicarPreferencias();
        this._configurarTecladoGlobal();
        this._injetarVLibras();
    }

    _carregarPreferencias() {
        const sistemaSemAnimacao = window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const padrao = {
            fonte: 100,
            altoContraste: false,
            dislexia: false,
            semAnimacao: Boolean(sistemaSemAnimacao)
        };

        try {
            const salvo = localStorage.getItem(AccessibilityManager.STORAGE_KEY);
            return salvo ? { ...padrao, ...JSON.parse(salvo) } : padrao;
        } catch {
            return padrao;
        }
    }

    _salvarPreferencias() {
        try {
            localStorage.setItem(AccessibilityManager.STORAGE_KEY, JSON.stringify(this.prefs));
        } catch {
            // Ignora erro de quota
        }
    }

    _aplicarPreferencias() {
        document.documentElement.style.fontSize = `${this.prefs.fonte}%`;
        document.body.classList.toggle('a11y-alto-contraste', Boolean(this.prefs.altoContraste));
        document.body.classList.toggle('a11y-dislexia', Boolean(this.prefs.dislexia));
        document.body.classList.toggle('a11y-sem-animacao', Boolean(this.prefs.semAnimacao));

        const lblFonte = document.getElementById('a11y-fonte-valor');
        if (lblFonte) lblFonte.textContent = `${this.prefs.fonte}%`;

        const chkContraste = document.getElementById('a11y-chk-contraste');
        if (chkContraste) chkContraste.checked = Boolean(this.prefs.altoContraste);

        const chkDislexia = document.getElementById('a11y-chk-dislexia');
        if (chkDislexia) chkDislexia.checked = Boolean(this.prefs.dislexia);

        const chkAnim = document.getElementById('a11y-chk-anim');
        if (chkAnim) chkAnim.checked = Boolean(this.prefs.semAnimacao);
    }

    _injetarSkipLink() {
        if (document.querySelector('.skip-link')) return;
        const skip = document.createElement('a');
        skip.href = '#conteudo-principal';
        skip.className = 'skip-link';
        skip.textContent = 'Ir para o conteúdo principal';
        document.body.insertBefore(skip, document.body.firstChild);
    }

    _injetarPainel() {
        if (document.getElementById('a11y-fab')) return;

        const icoA11y = typeof Icons !== 'undefined' ? Icons.svg('accessibility', 'ico', 20) : 'A';
        const wrapper = document.createElement('div');
        wrapper.className = 'a11y-wrapper';
        wrapper.innerHTML = `
            <button
                type="button"
                id="a11y-fab"
                class="a11y-fab"
                aria-expanded="false"
                aria-controls="a11y-panel"
                aria-label="Abrir opções de acessibilidade"
                title="Acessibilidade"
            >
                ${icoA11y}
                <span class="a11y-fab-texto">Acessibilidade</span>
            </button>

            <aside id="a11y-panel" class="a11y-panel" role="dialog" aria-label="Opções de acessibilidade" hidden>
                <div class="a11y-panel-header">
                    <strong>Acessibilidade</strong>
                    <button type="button" id="a11y-fechar" class="a11y-close-btn" aria-label="Fechar painel de acessibilidade">&times;</button>
                </div>

                <div class="a11y-grupo">
                    <span class="a11y-label">Tamanho do texto</span>
                    <div class="a11y-fonte-ctrl">
                        <button type="button" id="a11y-fonte-menos" class="a11y-btn" aria-label="Diminuir texto">A-</button>
                        <strong id="a11y-fonte-valor">100%</strong>
                        <button type="button" id="a11y-fonte-mais" class="a11y-btn" aria-label="Aumentar texto">A+</button>
                    </div>
                </div>

                <label class="a11y-toggle">
                    <input type="checkbox" id="a11y-chk-contraste">
                    <span>Alto Contraste (WCAG AAA)</span>
                </label>

                <label class="a11y-toggle">
                    <input type="checkbox" id="a11y-chk-dislexia">
                    <span>Modo Leitura / Dislexia</span>
                </label>

                <label class="a11y-toggle">
                    <input type="checkbox" id="a11y-chk-anim">
                    <span>Reduzir Animações</span>
                </label>

                <button type="button" id="a11y-restaurar" class="a11y-restaurar">
                    Restaurar Padrão
                </button>
            </aside>
        `;

        document.body.appendChild(wrapper);

        const fab = document.getElementById('a11y-fab');
        const panel = document.getElementById('a11y-panel');
        const fechar = document.getElementById('a11y-fechar');

        const togglePainel = (abrir) => {
            const deveAbrir = typeof abrir === 'boolean' ? abrir : panel.hidden;
            panel.hidden = !deveAbrir;
            fab.setAttribute('aria-expanded', String(deveAbrir));
            if (deveAbrir) fechar.focus();
        };

        fab.addEventListener('click', () => togglePainel());
        fechar.addEventListener('click', () => {
            togglePainel(false);
            fab.focus();
        });

        document.getElementById('a11y-fonte-menos').addEventListener('click', () => this.alterarFonte(-1));
        document.getElementById('a11y-fonte-mais').addEventListener('click', () => this.alterarFonte(1));

        document.getElementById('a11y-chk-contraste').addEventListener('change', (e) => {
            this.prefs.altoContraste = e.target.checked;
            this._salvarPreferencias();
            this._aplicarPreferencias();
        });

        document.getElementById('a11y-chk-dislexia').addEventListener('change', (e) => {
            this.prefs.dislexia = e.target.checked;
            this._salvarPreferencias();
            this._aplicarPreferencias();
        });

        document.getElementById('a11y-chk-anim').addEventListener('change', (e) => {
            this.prefs.semAnimacao = e.target.checked;
            this._salvarPreferencias();
            this._aplicarPreferencias();
        });

        document.getElementById('a11y-restaurar').addEventListener('click', () => {
            this.prefs = { fonte: 100, altoContraste: false, dislexia: false, semAnimacao: false };
            this._salvarPreferencias();
            this._aplicarPreferencias();
            if (typeof UIEffects !== 'undefined') {
                UIEffects.toast('Preferências de acessibilidade restauradas.', 'info');
            }
        });
    }

    alterarFonte(direcao) {
        const escalas = AccessibilityManager.ESCALAS_FONTE;
        const idxAtual = escalas.indexOf(this.prefs.fonte);
        const base = idxAtual >= 0 ? idxAtual : 1;
        const novoIdx = Math.max(0, Math.min(escalas.length - 1, base + direcao));
        this.prefs.fonte = escalas[novoIdx];
        this._salvarPreferencias();
        this._aplicarPreferencias();
    }

    _configurarTecladoGlobal() {
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;

            // Fecha painel de acessibilidade
            const panel = document.getElementById('a11y-panel');
            if (panel && !panel.hidden) {
                panel.hidden = true;
                const fab = document.getElementById('a11y-fab');
                if (fab) {
                    fab.setAttribute('aria-expanded', 'false');
                    fab.focus();
                }
                return;
            }

            // Fecha qualquer modal aberto nas telas
            const modais = [
                'modal-primeiro-acesso',
                'modal-etiqueta-qr',
                'modal-scanner-qr',
                'modal-comprovante',
                'modal-personalizar',
                'modal-comparar',
                'modal-senha-admin'
            ];
            modais.forEach((id) => {
                const m = document.getElementById(id);
                if (m && !m.hidden) {
                    if (id === 'modal-scanner-qr' && typeof fecharScannerQR === 'function') {
                        fecharScannerQR();
                    } else {
                        m.hidden = true;
                    }
                }
            });
        });
    }

    /**
     * Leitura em Voz Alta nativa (Web Speech API em pt-BR).
     */
    static falar(texto) {
        if (!('speechSynthesis' in window)) {
            if (typeof UIEffects !== 'undefined') {
                UIEffects.toast('Seu navegador não suporta leitura em voz alta.', 'aviso');
            }
            return;
        }

        if (window.speechSynthesis.speaking) {
            window.speechSynthesis.cancel();
            if (this._ultimoTexto === texto) {
                this._ultimoTexto = '';
                return;
            }
        }

        this._ultimoTexto = texto;
        const fala = new SpeechSynthesisUtterance(String(texto || ''));
        fala.lang = 'pt-BR';
        fala.rate = 0.98;
        fala.onend = () => {
            this._ultimoTexto = '';
        };
        window.speechSynthesis.speak(fala);
    }

    static pararFala() {
        if ('speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }
        this._ultimoTexto = '';
    }

    /**
     * Carrega o widget oficial VLibras (Governo Federal) de forma não-intrusiva.
     */
    _injetarVLibras() {
        if (document.querySelector('[vw]')) return;
        const container = document.createElement('div');
        container.setAttribute('vw', '');
        container.className = 'enabled';
        container.innerHTML = `
            <div vw-access-button class="active"></div>
            <div vw-plugin-wrapper><div class="vw-plugin-top-wrapper"></div></div>
        `;
        document.body.appendChild(container);

        const script = document.createElement('script');
        script.src = 'https://vlibras.gov.br/app/vlibras-plugin.js';
        script.async = true;
        script.onload = () => {
            try {
                if (window.VLibras && window.VLibras.Widget) {
                    new window.VLibras.Widget('https://vlibras.gov.br/app');
                }
            } catch {
                // Ignora se indisponível offline
            }
        };
        script.onerror = () => {
            container.remove();
        };
        document.body.appendChild(script);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.a11yManager = new AccessibilityManager();
});
