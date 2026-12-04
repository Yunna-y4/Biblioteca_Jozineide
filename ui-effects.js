/**
 * ============================================================================
 * UI EFFECTS — FEEDBACK VISUAL EDITORIAL E MICRO-INTERAÇÕES
 * Toasts com ícones SVG minimalistas, partículas sutis e medidor de senha.
 * ============================================================================
 */

class UIEffects {
    static _garantirContainerToast() {
        let container = document.getElementById('toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'toast-container';
            container.className = 'toast-container';
            container.setAttribute('aria-live', 'polite');
            document.body.appendChild(container);
        }
        return container;
    }

    static toast(mensagem, tipo = 'info', duracaoMs = 3800) {
        const container = this._garantirContainerToast();
        const mapaIcones = {
            sucesso: 'check-circle',
            erro: 'alert',
            info: 'book-open',
            aviso: 'clock'
        };

        const iconeHTML = typeof Icons !== 'undefined'
            ? Icons.svg(mapaIcones[tipo] || 'book-open', 'ico', 18)
            : '';

        const el = document.createElement('div');
        el.className = `toast toast-${tipo}`;
        el.innerHTML = `
            ${iconeHTML}
            <span>${BibliotecaStore.escaparHTML(mensagem)}</span>
        `;

        container.appendChild(el);

        setTimeout(() => {
            el.classList.add('saindo');
            setTimeout(() => el.remove(), 240);
        }, duracaoMs);
    }

    /**
     * Partículas editoriais sutis (dourado e vinho) em Canvas ao devolver no prazo.
     */
    static celebrar() {
        const semAnimacao = document.body.classList.contains('a11y-sem-animacao') ||
            (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        if (semAnimacao) return;

        let canvas = document.getElementById('canvas-celebracao');
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.id = 'canvas-celebracao';
            document.body.appendChild(canvas);
        }

        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const cores = ['#b68a2c', '#7f2539', '#e8d7b0', '#1f613d'];
        const particulas = Array.from({ length: 38 }, () => ({
            x: canvas.width * (0.3 + Math.random() * 0.4),
            y: canvas.height * 0.32,
            vx: (Math.random() - 0.5) * 7.5,
            vy: -Math.random() * 7 - 2.5,
            tamanho: 4 + Math.random() * 4,
            cor: cores[Math.floor(Math.random() * cores.length)],
            vida: 1,
            rotacao: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.2
        }));

        function animar() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            let vivas = 0;

            particulas.forEach((p) => {
                if (p.vida <= 0) return;
                vivas++;
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.24;
                p.rotacao += p.vRot;
                p.vida -= 0.02;

                ctx.save();
                ctx.globalAlpha = Math.max(0, p.vida);
                ctx.translate(p.x, p.y);
                ctx.rotate(p.rotacao);
                ctx.fillStyle = p.cor;
                ctx.fillRect(-p.tamanho / 2, -p.tamanho / 2, p.tamanho, p.tamanho * 0.6);
                ctx.restore();
            });

            if (vivas > 0) {
                requestAnimationFrame(animar);
            } else {
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
        }

        requestAnimationFrame(animar);
    }

    static avaliarForcaSenha(senha) {
        const s = String(senha || '');
        let score = 0;
        if (s.length >= 6) score++;
        if (s.length >= 8) score++;
        if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score++;
        if (/\d/.test(s)) score++;
        if (/[^A-Za-z0-9]/.test(s)) score++;

        if (s.length < 6) {
            return { nivel: 'Muito curta (mínimo 6 caracteres)', cor: '#9e1f2d', percentual: 20, valida: false };
        }
        if (score <= 2) {
            return { nivel: 'Fraca — adicione números ou letras maiúsculas', cor: '#9a5d10', percentual: 45, valida: true };
        }
        if (score <= 3) {
            return { nivel: 'Média — boa proteção', cor: '#b68a2c', percentual: 72, valida: true };
        }
        return { nivel: 'Forte — excelente proteção', cor: '#1f613d', percentual: 100, valida: true };
    }
}
