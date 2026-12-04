-- ============================================================================
-- BIBLIOTECA JOZINEIDE — SCHEMA POSTGRESQL + ROW-LEVEL SECURITY (SUPABASE)
-- ============================================================================
-- Projeto: Biblioteca Jozineide (Sistema Escolar de Empréstimo de Livros)
-- Autora: Nathalia Tavares Neri — Desenvolvimento de Sistemas - 3ª Série A (2026)
--
-- COMO USAR:
-- 1. Crie um projeto gratuito em https://supabase.com
-- 2. Abra o menu "SQL Editor" -> "New query"
-- 3. Cole todo este arquivo e clique em "Run"
-- ============================================================================

-- Extensão para UUIDs
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. TABELAS PRINCIPAIS (MINIMIZAÇÃO DE DADOS — LGPD ART. 14)
-- ============================================================================

-- Perfis vinculados ao Supabase Auth (auth.users).
-- Guarda apenas o estritamente necessário (RA, nome e turma — sem CPF/endereço).
create table if not exists public.perfis (
    id uuid primary key references auth.users(id) on delete cascade,
    ra text unique not null,
    nome text not null,
    turma text not null default '',
    papel text not null check (papel in ('aluno', 'professor', 'admin')) default 'aluno',
    reputacao integer not null default 100 check (reputacao >= 0 and reputacao <= 100),
    xp_bonus_missoes integer not null default 0 check (xp_bonus_missoes >= 0),
    pontos integer not null default 100 check (pontos >= 0),
    suspenso boolean not null default false,
    motivo_suspensao text not null default '',
    dias_suspensao integer not null default 0 check (dias_suspensao >= 0),
    precisa_trocar_senha boolean not null default true,
    criado_em timestamptz not null default now()
);

-- Acervo de livros (com ISBN e capa real opcional)
create table if not exists public.livros (
    id uuid primary key default gen_random_uuid(),
    codigo text unique not null,
    isbn text default '',
    titulo text not null,
    autor text not null,
    editora text not null default '',
    paginas integer not null check (paginas > 0),
    categoria text not null default 'Literatura',
    capa_url text default '',
    qtd_total integer not null check (qtd_total >= 0) default 1,
    qtd_disponivel integer not null check (qtd_disponivel >= 0) default 1,
    criado_em timestamptz not null default now(),
    constraint chk_estoque_valido check (qtd_disponivel <= qtd_total)
);

-- Empréstimos ativos e histórico
create table if not exists public.emprestimos (
    id uuid primary key default gen_random_uuid(),
    leitor_id uuid not null references public.perfis(id) on delete restrict,
    livro_id uuid not null references public.livros(id) on delete restrict,
    registrado_por uuid references public.perfis(id) on delete set null,
    data_retirada date not null default current_date,
    data_limite date not null,
    data_devolucao date,
    status text not null check (status in ('ativo', 'devolvido')) default 'ativo',
    no_prazo boolean,
    pontos_aplicados integer not null default 0,
    obs text default '',
    criado_em timestamptz not null default now(),
    constraint chk_datas_emprestimo check (data_limite >= data_retirada)
);

-- Solicitações (Reservas e Renovações feitas pelos alunos)
create table if not exists public.solicitacoes (
    id uuid primary key default gen_random_uuid(),
    solicitante_id uuid not null references public.perfis(id) on delete cascade,
    livro_id uuid references public.livros(id) on delete set null,
    tipo text not null check (tipo in ('Reserva', 'Renovação')),
    detalhes text default '',
    status text not null check (status in ('Pendente', 'Aprovada', 'Recusada')) default 'Pendente',
    criado_em timestamptz not null default now()
);

-- Log de Auditoria imutável (rastreabilidade de ações administrativas)
create table if not exists public.auditoria_logs (
    id bigserial primary key,
    ator_id uuid references public.perfis(id) on delete set null,
    acao text not null,
    entidade text not null,
    detalhes jsonb not null default '{}'::jsonb,
    criado_em timestamptz not null default now()
);

-- Índices para consultas rápidas
create index if not exists idx_emprestimos_leitor on public.emprestimos(leitor_id);
create index if not exists idx_emprestimos_status on public.emprestimos(status);
create index if not exists idx_solicitacoes_status on public.solicitacoes(status);
create index if not exists idx_livros_categoria on public.livros(categoria);

-- ============================================================================
-- 2. FUNÇÃO AUXILIAR DE PERMISSÃO (EVITA RECURSÃO EM RLS)
-- ============================================================================

create or replace function public.eh_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
    select exists (
        select 1 from public.perfis
        where id = auth.uid() and papel = 'admin'
    );
$$;

-- ============================================================================
-- 3. ROW-LEVEL SECURITY (RLS) — SEGURANÇA NO NÍVEL DE LINHA
-- ============================================================================

alter table public.perfis enable row level security;
alter table public.livros enable row level security;
alter table public.emprestimos enable row level security;
alter table public.solicitacoes enable row level security;
alter table public.auditoria_logs enable row level security;

-- PERFIS: aluno vê apenas o próprio perfil; admin vê e gerencia todos
create policy "perfis_select_proprio_ou_admin" on public.perfis
    for select to authenticated
    using (id = auth.uid() or public.eh_admin());

create policy "perfis_admin_all" on public.perfis
    for all to authenticated
    using (public.eh_admin())
    with check (public.eh_admin());

-- LIVROS: todos autenticados consultam o acervo; somente admin altera
create policy "livros_select_autenticados" on public.livros
    for select to authenticated
    using (true);

create policy "livros_admin_write" on public.livros
    for all to authenticated
    using (public.eh_admin())
    with check (public.eh_admin());

-- EMPRÉSTIMOS: aluno lê apenas os próprios; admin lê e gerencia todos
create policy "emprestimos_select_proprio_ou_admin" on public.emprestimos
    for select to authenticated
    using (leitor_id = auth.uid() or public.eh_admin());

create policy "emprestimos_admin_all" on public.emprestimos
    for all to authenticated
    using (public.eh_admin())
    with check (public.eh_admin());

-- SOLICITAÇÕES: aluno cria e lê apenas as próprias; admin lê e atualiza todas
create policy "solicitacoes_select_propria_ou_admin" on public.solicitacoes
    for select to authenticated
    using (solicitante_id = auth.uid() or public.eh_admin());

create policy "solicitacoes_insert_aluno" on public.solicitacoes
    for insert to authenticated
    with check (solicitante_id = auth.uid());

create policy "solicitacoes_admin_update" on public.solicitacoes
    for update to authenticated
    using (public.eh_admin());

-- AUDITORIA: somente admin lê; escrita ocorre apenas pelas RPCs do servidor
create policy "auditoria_select_admin" on public.auditoria_logs
    for select to authenticated
    using (public.eh_admin());

-- ============================================================================
-- 4. RPCs ATÔMICAS NO SERVIDOR (IMPOSSÍVEL MANIPULAR PONTOS PELO NAVEGADOR)
-- ============================================================================

-- Registrar empréstimo validando estoque, suspensão e pontos no servidor
create or replace function public.rpc_registrar_emprestimo(
    p_leitor_id uuid,
    p_livro_id uuid,
    p_data_retirada date,
    p_data_limite date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
    v_leitor public.perfis%rowtype;
    v_livro public.livros%rowtype;
    v_emp_id uuid;
begin
    if not public.eh_admin() then
        raise exception 'Acesso negado: apenas a Sala de Leitura (Admin) pode registrar empréstimos.';
    end if;

    select * into v_leitor from public.perfis where id = p_leitor_id for update;
    if not found then raise exception 'Leitor não encontrado.'; end if;
    if v_leitor.suspenso then raise exception 'Leitor suspenso: %', v_leitor.motivo_suspensao; end if;
    if v_leitor.papel = 'aluno' and v_leitor.pontos <= 0 then
        raise exception 'Empréstimo bloqueado: aluno sem pontos.';
    end if;

    select * into v_livro from public.livros where id = p_livro_id for update;
    if not found then raise exception 'Livro não encontrado.'; end if;
    if v_livro.qtd_disponivel <= 0 then raise exception 'Livro indisponível no estoque.'; end if;

    update public.livros
       set qtd_disponivel = qtd_disponivel - 1
     where id = p_livro_id;

    insert into public.emprestimos (leitor_id, livro_id, registrado_por, data_retirada, data_limite, status)
    values (p_leitor_id, p_livro_id, auth.uid(), p_data_retirada, p_data_limite, 'ativo')
    returning id into v_emp_id;

    insert into public.auditoria_logs (ator_id, acao, entidade, detalhes)
    values (
        auth.uid(),
        'EMPRESTIMO_REGISTRADO',
        'emprestimos',
        jsonb_build_object('emprestimo_id', v_emp_id, 'leitor_ra', v_leitor.ra, 'livro_codigo', v_livro.codigo)
    );

    return v_emp_id;
end;
$$;

-- Registrar devolução devolvendo estoque e aplicando pontuação no servidor
create or replace function public.rpc_registrar_devolucao(p_emprestimo_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_emp public.emprestimos%rowtype;
    v_leitor public.perfis%rowtype;
    v_hoje date := current_date;
    v_no_prazo boolean;
    v_delta int := 0;
    v_obs text;
begin
    if not public.eh_admin() then
        raise exception 'Acesso negado: apenas a Sala de Leitura (Admin) pode registrar devoluções.';
    end if;

    select * into v_emp from public.emprestimos where id = p_emprestimo_id and status = 'ativo' for update;
    if not found then raise exception 'Empréstimo ativo não encontrado.'; end if;

    select * into v_leitor from public.perfis where id = v_emp.leitor_id for update;

    v_no_prazo := (v_hoje <= v_emp.data_limite);

    if v_leitor.papel = 'aluno' then
        if v_no_prazo then
            v_delta := 10;
            v_obs := 'No prazo (+10 pts)';
        else
            v_delta := -20;
            v_obs := 'Com atraso (-20 pts)';
        end if;
        update public.perfis set pontos = greatest(0, pontos + v_delta) where id = v_leitor.id;
    else
        v_obs := case when v_no_prazo then 'Devolvido no prazo' else 'Devolvido com atraso' end;
    end if;

    update public.livros set qtd_disponivel = least(qtd_total, qtd_disponivel + 1) where id = v_emp.livro_id;

    update public.emprestimos
       set status = 'devolvido',
           data_devolucao = v_hoje,
           no_prazo = v_no_prazo,
           pontos_aplicados = v_delta,
           obs = v_obs
     where id = p_emprestimo_id;

    insert into public.auditoria_logs (ator_id, acao, entidade, detalhes)
    values (
        auth.uid(),
        'DEVOLUCAO_REGISTRADA',
        'emprestimos',
        jsonb_build_object('emprestimo_id', p_emprestimo_id, 'leitor_ra', v_leitor.ra, 'obs', v_obs)
    );

    return jsonb_build_object('ok', true, 'no_prazo', v_no_prazo, 'obs', v_obs);
end;
$$;

-- Mural colaborativo por turma (agregado — nunca expõe dados individuais de alunos)
create or replace function public.rpc_mural_turmas()
returns table (
    turma text,
    total_leituras bigint,
    media_pontos integer,
    qtd_alunos bigint
)
language sql
security definer
set search_path = public
stable
as $$
    select
        p.turma,
        count(e.id) filter (where e.status = 'devolvido') as total_leituras,
        coalesce(round(avg(p.pontos))::integer, 0) as media_pontos,
        count(distinct p.id) as qtd_alunos
    from public.perfis p
    left join public.emprestimos e on e.leitor_id = p.id
    where p.papel = 'aluno' and p.turma <> ''
    group by p.turma
    order by total_leituras desc, media_pontos desc;
$$;

-- ============================================================================
-- 5. HARDENING DE PRIVILÉGIOS (IMPEDE EXECUÇÃO ANÔNIMA DE FUNÇÕES RPC)
-- ============================================================================
revoke all on function public.eh_admin() from public;
revoke all on function public.rpc_registrar_emprestimo(uuid, uuid, date, date) from public;
revoke all on function public.rpc_registrar_devolucao(uuid) from public;
revoke all on function public.rpc_mural_turmas() from public;

grant execute on function public.eh_admin() to authenticated;
grant execute on function public.rpc_registrar_emprestimo(uuid, uuid, date, date) to authenticated;
grant execute on function public.rpc_registrar_devolucao(uuid) to authenticated;
grant execute on function public.rpc_mural_turmas() to authenticated;

-- ============================================================================
-- 6. SINCRONIZAÇÃO MULTI-DISPOSITIVO DO APP ESTÁTICO (supabase-sync.js)
-- ============================================================================
-- Armazena o estado sincronizado entre o computador da Sala de Leitura e os
-- celulares dos alunos via PostgREST HTTPS. A restrição CHECK impede criação
-- de chaves arbitrárias fora do catálogo oficial do BibliotecaStore.
create table if not exists public.biblioteca_estado (
    chave text primary key check (
        chave in (
            'jozineide_livros',
            'jozineide_usuarios',
            'jozineide_emprestimos',
            'jozineide_historico',
            'jozineide_solicitacoes',
            'jozineide_auditoria',
            'jozineide_config',
            'jozineide_temporada',
            'jozineide_missoes'
        )
    ),
    dados jsonb not null default '[]'::jsonb,
    atualizado_em timestamptz not null default now()
);

alter table public.biblioteca_estado enable row level security;

drop policy if exists "biblioteca_estado_select" on public.biblioteca_estado;
create policy "biblioteca_estado_select" on public.biblioteca_estado
    for select to anon, authenticated
    using (true);

drop policy if exists "biblioteca_estado_insert" on public.biblioteca_estado;
create policy "biblioteca_estado_insert" on public.biblioteca_estado
    for insert to anon, authenticated
    with check (true);

drop policy if exists "biblioteca_estado_update" on public.biblioteca_estado;
create policy "biblioteca_estado_update" on public.biblioteca_estado
    for update to anon, authenticated
    using (true)
    with check (true);
