/**
 * ============================================================================
 * AVATAR-STUDIO.JS — AVATAR VETORIAL, ITENS DESBLOQUEÁVEIS & CARTÃO PNG
 * ============================================================================
 * 100% vetorial SVG e Canvas nativo (offline, zero emojis).
 * Cada moldura, tema, acessório e título pode exigir uma insígnia específica
 * da Faixa Literária para ser equipado pelo aluno.
 * ============================================================================
 */

class AvatarStudio {
    static FUNDOS = [
        { id: 'vinho', nome: 'Vinho Clássico', cor: '#4c1220', detalhe: '#7f2539', nivelReq: 1 },
        { id: 'grafite', nome: 'Grafite Tinta', cor: '#2c2c34', detalhe: '#4a4a58', nivelReq: 1 },
        { id: 'esmeralda', nome: 'Verde Botânico', cor: '#1f543e', detalhe: '#2f7a5b', nivelReq: 2 },
        { id: 'marinho', nome: 'Azul Noturno', cor: '#1f3354', detalhe: '#345382', nivelReq: 3 },
        { id: 'terracota', nome: 'Terracota', cor: '#7d3a24', detalhe: '#a85437', nivelReq: 5 },
        { id: 'ameixa', nome: 'Ameixa Editorial', cor: '#4a244c', detalhe: '#6d3970', nivelReq: 7 }
    ];

    static ESTILOS = [
        { id: 'leitor', nome: 'Retrato Clássico', nivelReq: 1 },
        { id: 'brasao', nome: 'Brasão do Livro', nivelReq: 1 },
        { id: 'coruja', nome: 'Coruja Sábia', nivelReq: 2 },
        { id: 'bussola', nome: 'Rosa dos Ventos', nivelReq: 4 },
        { id: 'pena', nome: 'Pena de Escritor', nivelReq: 6 },
        { id: 'estrela', nome: 'Constelação', nivelReq: 8 }
    ];

    static proximoDesbloqueioPorNivel(nivelAtualNum) {
        const candidatos = [
            ...this.ESTILOS.map((e) => ({ nivel: e.nivelReq, nome: `Avatar ${e.nome}` })),
            ...this.FUNDOS.map((f) => ({ nivel: f.nivelReq, nome: `Cor ${f.nome}` }))
        ]
            .filter((item) => item.nivel > nivelAtualNum)
            .sort((a, b) => a.nivel - b.nivel);

        if (!candidatos.length) return null;
        const proxNivel = candidatos[0].nivel;
        const itensMesmoNivel = candidatos.filter((c) => c.nivel === proxNivel).map((c) => c.nome);
        return { nivel: proxNivel, texto: itensMesmoNivel.join(' + ') };
    }

    static ACESSORIOS = [
        { id: 'nenhum', nome: 'Sem acessório', insigniaReq: null },
        { id: 'marcador', nome: 'Marcador de Página', insigniaReq: null },
        { id: 'oculos', nome: 'Óculos Literários', insigniaReq: 'entrega-certa', dica: 'Conclua "Entrega Certa"' },
        { id: 'pena-ouro', nome: 'Pena Dourada', insigniaReq: 'folego-leitor', dica: 'Conclua "Fôlego de Leitor"' },
        { id: 'louros', nome: 'Coroa de Louros', insigniaReq: 'colecionador-faixa', dica: 'Conclua "Colecionador da Faixa"' }
    ];

    static MOLDURAS = [
        { id: 'classica', nome: 'Clássica', cor: '#cbb8a8', insigniaReq: null },
        { id: 'bronze', nome: 'Bronze Editorial', cor: '#b5743c', insigniaReq: 'leitor-constante', dica: 'Conclua "Leitor Constante"' },
        { id: 'prata', nome: 'Prata Botânica', cor: '#9aa8b8', insigniaReq: 'sequencia-fogo', dica: 'Conclua "Sequência de Fogo"' },
        { id: 'ouro', nome: 'Ouro Colecionador', cor: '#d4a63a', insigniaReq: 'intocavel', dica: 'Conclua "Intocável"' }
    ];

    static TEMAS = [
        { id: 'vinho', nome: 'Vinho Clássico', acento: '#4c1220', fundo: '#ffffff', insigniaReq: null },
        { id: 'esmeralda', nome: 'Esmeralda Botânica', acento: '#1f543e', fundo: '#f7fbf9', insigniaReq: 'explorador-generos', dica: 'Conclua "Explorador de Gêneros"' },
        { id: 'noturno', nome: 'Azul Noturno', acento: '#1e2f4d', fundo: '#f5f8fc', insigniaReq: 'mil-paginas', dica: 'Conclua "Mil Páginas"' },
        { id: 'pergaminho', nome: 'Pergaminho Real', acento: '#7a5120', fundo: '#fdf8ee', insigniaReq: 'enciclopedia-viva', dica: 'Conclua "Enciclopédia Viva"' }
    ];

    static TITULOS = [
        { id: 'Leitor da Escola', insigniaReq: null },
        { id: 'Leitor Iniciante', insigniaReq: 'primeiro-capitulo', dica: 'Conclua "Primeiro Capítulo"' },
        { id: 'Guardião Pontual', insigniaReq: 'pontualidade', dica: 'Conclua "Pontualidade Exemplar"' },
        { id: 'Maratonista', insigniaReq: 'maratonista', dica: 'Conclua "Maratonista Literário"' },
        { id: 'Lenda da Biblioteca', insigniaReq: 'colecionador-faixa', dica: 'Conclua "Colecionador da Faixa"' }
    ];

    static renderAvatarSVG(cfg = {}, tamanho = 72) {
        const fundoObj = this.FUNDOS.find((f) => f.id === cfg.fundo) || this.FUNDOS[0];
        const molduraObj = this.MOLDURAS.find((m) => m.id === cfg.moldura) || this.MOLDURAS[0];
        const estilo = cfg.estilo || 'leitor';
        const acessorio = cfg.acessorio || 'nenhum';

        const desenhosEstilo = {
            leitor: `
                <circle cx="50" cy="39" r="14" fill="#f7f3ee"/>
                <path d="M27 78c3-14 12-21 23-21s20 7 23 21" fill="#f7f3ee"/>
                <path d="M35 76h30v6H35z" fill="${fundoObj.detalhe}" opacity="0.6"/>
            `,
            coruja: `
                <ellipse cx="50" cy="54" rx="20" ry="22" fill="#f7f3ee"/>
                <polygon points="34,37 39,26 45,35" fill="#f7f3ee"/>
                <polygon points="66,37 61,26 55,35" fill="#f7f3ee"/>
                <circle cx="43" cy="49" r="5" fill="${fundoObj.cor}"/>
                <circle cx="57" cy="49" r="5" fill="${fundoObj.cor}"/>
                <circle cx="43" cy="49" r="2" fill="#ffffff"/>
                <circle cx="57" cy="49" r="2" fill="#ffffff"/>
                <polygon points="50,53 46,59 54,59" fill="#d4a63a"/>
            `,
            brasao: `
                <path d="M50 24 72 33v18c0 14-9.5 23-22 27-12.5-4-22-13-22-27V33z" fill="none" stroke="#f7f3ee" stroke-width="3"/>
                <path d="M36 42h12a3 3 0 0 1 2 2.8V62a2 2 0 0 0-2-2H36z" fill="#f7f3ee"/>
                <path d="M64 42H52a3 3 0 0 0-2 2.8V62a2 2 0 0 1 2-2h12z" fill="#f7f3ee"/>
            `,
            bussola: `
                <circle cx="50" cy="50" r="22" fill="none" stroke="#f7f3ee" stroke-width="2.6"/>
                <polygon points="50,24 56,50 50,44 44,50" fill="#d4a63a"/>
                <polygon points="50,76 56,50 50,56 44,50" fill="#f7f3ee"/>
                <circle cx="50" cy="50" r="3" fill="${fundoObj.cor}"/>
            `,
            pena: `
                <path d="M68 26c-14 2-28 14-34 32l-4 14 14-4c18-6 30-20 32-34z" fill="#f7f3ee"/>
                <line x1="30" y1="72" x2="66" y2="30" stroke="${fundoObj.cor}" stroke-width="2.5"/>
            `,
            estrela: `
                <polygon points="50,23 57,41 76,42 61,54 66,73 50,62 34,73 39,54 24,42 43,41" fill="#f7f3ee"/>
                <circle cx="50" cy="50" r="5" fill="${fundoObj.cor}"/>
            `
        };

        const desenhosAcessorio = {
            nenhum: '',
            marcador: `<path d="M72 14h10v22l-5-4-5 4z" fill="#d4a63a" stroke="#ffffff" stroke-width="1.2"/>`,
            oculos: `
                <circle cx="43" cy="39" r="5.5" fill="none" stroke="#d4a63a" stroke-width="2"/>
                <circle cx="57" cy="39" r="5.5" fill="none" stroke="#d4a63a" stroke-width="2"/>
                <line x1="48.5" y1="39" x2="51.5" y2="39" stroke="#d4a63a" stroke-width="2"/>
            `,
            'pena-ouro': `<path d="M74 62c-7 2-13 8-16 15l12-3c5-3 8-8 9-14z" fill="#f0c85a" stroke="${fundoObj.cor}" stroke-width="1.2"/>`,
            louros: `
                <path d="M22 66c-4-12-2-26 6-36" fill="none" stroke="#f0c85a" stroke-width="3" stroke-linecap="round"/>
                <path d="M78 66c4-12 2-26-6-36" fill="none" stroke="#f0c85a" stroke-width="3" stroke-linecap="round"/>
                <circle cx="50" cy="17" r="3.5" fill="#f0c85a"/>
            `
        };

        const anelExtra = ['prata', 'ouro'].includes(molduraObj.id)
            ? `<circle cx="50" cy="50" r="46.5" fill="none" stroke="${molduraObj.cor}" stroke-width="1.6" stroke-dasharray="4 3"/>`
            : '';

        return `
            <svg class="avatar-svg" width="${tamanho}" height="${tamanho}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <circle cx="50" cy="50" r="43" fill="${fundoObj.cor}"/>
                <circle cx="50" cy="50" r="43" fill="none" stroke="${molduraObj.cor}" stroke-width="4.5"/>
                ${anelExtra}
                ${desenhosEstilo[estilo] || desenhosEstilo.leitor}
                ${desenhosAcessorio[acessorio] || ''}
            </svg>
        `;
    }

    /**
     * Desenha texto no canvas ajustando a fonte e aplicando reticências se necessário
     * para garantir ZERO sobreposição com outros elementos.
     */
    static _desenharTextoAjustado(ctx, texto, x, y, maxWidth, peso, tamanhoInicial, tamanhoMin, familia) {
        let tamanho = tamanhoInicial;
        let valor = String(texto || '');
        ctx.font = `${peso} ${tamanho}px ${familia}`;

        while (ctx.measureText(valor).width > maxWidth && tamanho > tamanhoMin) {
            tamanho -= 1;
            ctx.font = `${peso} ${tamanho}px ${familia}`;
        }

        if (ctx.measureText(valor).width > maxWidth) {
            while (valor.length > 3 && ctx.measureText(`${valor}…`).width > maxWidth) {
                valor = valor.slice(0, -1);
            }
            valor = `${valor.trimEnd()}…`;
        }

        ctx.fillText(valor, x, y);
    }

    /**
     * Gera e baixa um Cartão Colecionável PNG (820x480px) blindado contra quebra de texto.
     */
    static baixarCartaoPNG({ aluno, gam, personalizacao }) {
        const canvas = document.createElement('canvas');
        canvas.width = 820;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');

        const tema = this.TEMAS.find((t) => t.id === personalizacao.temaPassaporte) || this.TEMAS[0];
        const moldura = this.MOLDURAS.find((m) => m.id === personalizacao.avatar?.moldura) || this.MOLDURAS[0];

        // Fundo editorial
        ctx.fillStyle = tema.fundo;
        ctx.fillRect(0, 0, 820, 480);

        // Faixa superior
        ctx.fillStyle = tema.acento;
        ctx.fillRect(0, 0, 820, 128);

        // Linha dourada editorial
        ctx.fillStyle = '#c49a3c';
        ctx.fillRect(0, 128, 820, 5);

        // Borda externa
        ctx.strokeStyle = moldura.cor;
        ctx.lineWidth = 6;
        ctx.strokeRect(12, 12, 796, 456);

        // Cabeçalho do Cartão
        ctx.fillStyle = '#f3dc9b';
        ctx.font = 'bold 13px "Segoe UI", sans-serif';
        ctx.fillText('BIBLIOTECA JOZINEIDE  •  CARTÃO DA FAIXA LITERÁRIA', 36, 42);

        const nomeExibido = personalizacao.apelido || aluno.nome;
        ctx.fillStyle = '#ffffff';
        this._desenharTextoAjustado(ctx, nomeExibido, 36, 84, 740, 'bold', 34, 22, 'Georgia, serif');

        ctx.fillStyle = '#e6d5c7';
        this._desenharTextoAjustado(
            ctx,
            `${personalizacao.tituloEquipado || 'Leitor da Escola'}  •  ${aluno.turma}`,
            36, 112, 740, '600', 15, 12, '"Segoe UI", sans-serif'
        );

        // Linha 1 (largura inteira esquerda): NÍVEL & PATENTE — nunca colide!
        ctx.fillStyle = '#644a3d';
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.fillText('NÍVEL & PATENTE', 36, 172);

        ctx.fillStyle = tema.acento;
        this._desenharTextoAjustado(
            ctx,
            `Nv. ${gam.nivelAtual.nivel} • ${gam.nivelAtual.nome}`,
            36, 200, 530, 'bold', 24, 16, 'Georgia, serif'
        );

        // Grade 2x2 limpa abaixo para métricas curtas
        const grade = [
            { label: 'EXPERIÊNCIA', valor: `${gam.xp} XP`, col: 0, row: 0 },
            { label: 'INSÍGNIAS', valor: `${gam.totalDesbloqueadas} / ${gam.conquistas.length}`, col: 1, row: 0 },
            { label: 'SEQUÊNCIA', valor: `${gam.streakAtual} no prazo`, col: 0, row: 1 },
            { label: 'PÁGINAS LIDAS', valor: `${gam.paginasTotais} p.`, col: 1, row: 1 }
        ];

        grade.forEach((st) => {
            const x = 36 + st.col * 265;
            const y = 250 + st.row * 68;

            ctx.fillStyle = '#644a3d';
            ctx.font = 'bold 12px "Segoe UI", sans-serif';
            ctx.fillText(st.label, x, y);

            ctx.fillStyle = tema.acento;
            this._desenharTextoAjustado(ctx, st.valor, x, y + 26, 240, 'bold', 22, 16, 'Georgia, serif');
        });

        // Insígnias em destaque na base (3 caixas com texto ajustado)
        const destaques = (personalizacao.insigniasDestaque || [])
            .map((id) => gam.conquistas.find((c) => c.id === id && c.desbloqueada))
            .filter(Boolean);

        const listaExibir = destaques.length
            ? destaques.slice(0, 3)
            : gam.conquistas.filter((c) => c.desbloqueada).slice(0, 3);

        ctx.fillStyle = '#644a3d';
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.fillText('INSÍGNIAS EM DESTAQUE NA FAIXA', 36, 392);

        if (listaExibir.length) {
            listaExibir.forEach((c, i) => {
                const bx = 36 + i * 252;
                const bw = 240;
                ctx.fillStyle = '#f7f3ee';
                ctx.fillRect(bx, 404, bw, 38);
                ctx.strokeStyle = '#c49a3c';
                ctx.lineWidth = 1.5;
                ctx.strokeRect(bx, 404, bw, 38);

                ctx.fillStyle = tema.acento;
                this._desenharTextoAjustado(
                    ctx,
                    `${c.titulo} (${c.raridade})`,
                    bx + 10, 427, bw - 20, 'bold', 12.5, 10, '"Segoe UI", sans-serif'
                );
            });
        } else {
            ctx.fillStyle = '#644a3d';
            ctx.font = '14px "Segoe UI", sans-serif';
            ctx.fillText('Conclua empréstimos para carimbar suas primeiras insígnias.', 36, 424);
        }

        // Rasteriza o Avatar SVG no canto direito sem sobrepor textos
        const svgStr = this.renderAvatarSVG(personalizacao.avatar, 176);
        const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const urlSvg = URL.createObjectURL(svgBlob);
        const img = new Image();

        img.onload = () => {
            ctx.drawImage(img, 604, 168, 176, 176);
            URL.revokeObjectURL(urlSvg);

            const link = document.createElement('a');
            link.download = `faixa-literaria-${String(aluno.ra).toLowerCase()}.png`;
            link.href = canvas.toDataURL('image/png');
            document.body.appendChild(link);
            link.click();
            link.remove();
        };
        img.onerror = () => {
            URL.revokeObjectURL(urlSvg);
        };
        img.src = urlSvg;
    }
}
