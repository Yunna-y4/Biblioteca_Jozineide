/**
 * ============================================================================
 * TELA DE ACESSO — BIBLIOTECA JOZINEIDE (EDITORIAL, ZERO EMOJIS)
 * ============================================================================
 */

const btnAluno = document.getElementById('btn-aluno');
const btnAdmin = document.getElementById('btn-admin');
const tituloLogin = document.getElementById('titulo-login');
const labelUsuario = document.getElementById('label-usuario');
const inputUsuario = document.getElementById('usuario');
const inputSenha = document.getElementById('senha');
const btnToggleSenha = document.getElementById('btn-toggle-senha');
const formLogin = document.getElementById('form-login');
const feedback = document.getElementById('mensagem-feedback');

// Modal de 1º acesso
const modalTroca = document.getElementById('modal-primeiro-acesso');
const modalBoasVindas = document.getElementById('modal-boas-vindas');
const formNovaSenha = document.getElementById('form-nova-senha');
const inputNovaSenha = document.getElementById('nova-senha');
const inputConfirmarSenha = document.getElementById('confirmar-senha');
const barraForcaFill = document.getElementById('barra-forca-fill');
const textoForca = document.getElementById('texto-forca-senha');
const btnCancelarTroca = document.getElementById('btn-cancelar-troca');

let perfilAtual = 'aluno';
let usuarioPendenteTroca = null;

// Injeta ícones SVG minimalistas
document.getElementById('login-logo-ico').innerHTML = Icons.svg('book-open', 'ico', 30);
document.getElementById('ico-tab-aluno').innerHTML = Icons.svg('graduation-cap', 'ico', 17);
document.getElementById('ico-tab-admin').innerHTML = Icons.svg('building', 'ico', 17);
document.getElementById('ico-modal-lock').innerHTML = Icons.svg('lock', 'ico', 20);
btnToggleSenha.innerHTML = Icons.svg('eye', 'ico', 18);

const CONFIG_PERFIL = {
    aluno: {
        titulo: 'Acesso do Aluno',
        label: 'RA do Aluno',
        placeholder: 'Digite seu RA',
        destino: 'alunos.html',
        botao: btnAluno
    },
    admin: {
        titulo: 'Sala de Leitura (Administração)',
        label: 'Login Administrativo',
        placeholder: 'Digite seu login administrativo',
        destino: 'administracao.html',
        botao: btnAdmin
    }
};

function selecionarPerfil(novoPerfil) {
    perfilAtual = novoPerfil;
    const cfg = CONFIG_PERFIL[novoPerfil];

    [btnAluno, btnAdmin].forEach((b) => {
        b.classList.remove('ativo');
        b.setAttribute('aria-selected', 'false');
    });
    cfg.botao.classList.add('ativo');
    cfg.botao.setAttribute('aria-selected', 'true');

    tituloLogin.textContent = cfg.titulo;
    labelUsuario.textContent = cfg.label;
    inputUsuario.placeholder = cfg.placeholder;
    feedback.textContent = '';
    feedback.className = 'feedback';
}

btnAluno.addEventListener('click', () => selecionarPerfil('aluno'));
btnAdmin.addEventListener('click', () => selecionarPerfil('admin'));

btnToggleSenha.addEventListener('click', () => {
    const mostrando = inputSenha.type === 'text';
    inputSenha.type = mostrando ? 'password' : 'text';
    btnToggleSenha.innerHTML = Icons.svg(mostrando ? 'eye' : 'eye-off', 'ico', 18);
});

// Sincronização automática da base de contas na abertura do login (quando Supabase ativo)
const promessaSyncInicial = (typeof store !== 'undefined' && typeof store.sincronizarDaNuvem === 'function')
    ? store.sincronizarDaNuvem().catch(() => ({ ok: false }))
    : Promise.resolve({ ok: false });

formLogin.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Garante que contas criadas recentemente em outro dispositivo já estejam sincronizadas
    if (typeof SupabaseSync !== 'undefined' && SupabaseSync.ativo()) {
        feedback.className = 'feedback';
        feedback.textContent = 'Sincronizando com a nuvem...';
        await promessaSyncInicial;
        await store.sincronizarDaNuvem();
    }

    const identificador = inputUsuario.value.trim();
    const senha = inputSenha.value.trim();
    const resultado = store.autenticar(perfilAtual, identificador, senha);

    if (!resultado.ok) {
        feedback.className = 'feedback feedback-erro';
        feedback.textContent = resultado.erro;
        UIEffects.toast(resultado.erro, 'erro');
        return;
    }

    if (resultado.precisaTrocarSenha) {
        usuarioPendenteTroca = resultado.usuario;
        modalBoasVindas.textContent = `Olá, ${usuarioPendenteTroca.nome}. Como este é seu primeiro acesso (ou sua senha foi redefinida), crie uma senha pessoal segura.`;
        modalTroca.hidden = false;
        inputNovaSenha.focus();
        return;
    }

    feedback.className = 'feedback feedback-sucesso';
    feedback.textContent = `Bem-vindo(a), ${resultado.usuario.nome}. Entrando...`;
    UIEffects.toast(`Bem-vindo(a), ${resultado.usuario.nome}`, 'sucesso');

    setTimeout(() => {
        window.location.href = CONFIG_PERFIL[perfilAtual].destino;
    }, 320);
});

inputNovaSenha.addEventListener('input', () => {
    const aval = UIEffects.avaliarForcaSenha(inputNovaSenha.value);
    barraForcaFill.style.width = `${aval.percentual}%`;
    barraForcaFill.style.backgroundColor = aval.cor;
    textoForca.textContent = aval.nivel;
    textoForca.style.color = aval.cor;
});

btnCancelarTroca.addEventListener('click', () => {
    modalTroca.hidden = true;
    formNovaSenha.reset();
    usuarioPendenteTroca = null;
});

formNovaSenha.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!usuarioPendenteTroca) return;

    const nova = inputNovaSenha.value.trim();
    const confirmacao = inputConfirmarSenha.value.trim();

    const pol = BibliotecaStore.validarPoliticaSenha(nova);
    if (!pol.ok) {
        UIEffects.toast(pol.erro, 'erro');
        return;
    }
    if (nova !== confirmacao) {
        UIEffects.toast('As senhas digitadas não coincidem.', 'erro');
        return;
    }

    const res = store.alterarPropriaSenha(usuarioPendenteTroca.ra, nova);
    if (!res.ok) {
        UIEffects.toast(res.erro, 'erro');
        return;
    }

    modalTroca.hidden = true;
    UIEffects.celebrar();
    UIEffects.toast('Senha pessoal criada com sucesso.', 'sucesso');

    setTimeout(() => {
        window.location.href = 'alunos.html';
    }, 600);
});

selecionarPerfil('aluno');
BibliotecaStore.renderizarRodapeAutoria('rodape-autoria');

if (new URLSearchParams(window.location.search).get('motivo') === 'sessao') {
    feedback.className = 'feedback feedback-erro';
    feedback.textContent = 'Faça login para acessar o sistema (ou sua sessão expirou por inatividade).';
}
