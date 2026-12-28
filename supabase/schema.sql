-- Transferencia Clara
-- Esquema para Supabase (Postgres + Storage + RLS).
-- Ejecutalo en el SQL Editor del proyecto, una sola vez, antes de desplegar.

create extension if not exists "pgcrypto";

create table if not exists public.usuarios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  correo text not null unique,
  salt text not null,
  hash text not null,
  rol text not null check (rol in ('vendedor', 'comprador', 'operador')),
  vehiculo text not null check (vehiculo in ('auto', 'moto')),
  ciudad text not null,
  tipo text not null default 'cliente' check (tipo in ('cliente', 'operador')),
  pasos jsonb not null default '[false, false, false, false, false, false]'::jsonb,
  paso_actual integer not null default 0 check (paso_actual between 0 and 5),
  respuestas jsonb not null default '{}'::jsonb,
  creado timestamptz not null default now()
);

create table if not exists public.avance_wizard (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  pasos jsonb not null default '[false, false, false, false, false, false]'::jsonb,
  paso_actual integer not null default 0 check (paso_actual between 0 and 5),
  respuestas jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);

create table if not exists public.conversaciones (
  usuario_id uuid primary key references public.usuarios(id) on delete cascade,
  actualizado timestamptz not null default now()
);

create table if not exists public.mensajes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  autor text not null check (autor in ('cliente', 'operador', 'asistente')),
  texto text not null,
  adjunto text,
  fecha timestamptz not null default now()
);

create table if not exists public.solicitudes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.usuarios(id) on delete set null,
  nombre text not null,
  correo text not null,
  rol text not null,
  vehiculo text not null,
  ciudad text not null,
  estado text not null default 'nueva',
  creado timestamptz not null default now()
);

create index if not exists usuarios_correo_idx on public.usuarios (correo);
create index if not exists usuarios_tipo_idx on public.usuarios (tipo);
create index if not exists mensajes_usuario_fecha_idx on public.mensajes (usuario_id, fecha);
create index if not exists solicitudes_usuario_idx on public.solicitudes (usuario_id);
create index if not exists solicitudes_estado_idx on public.solicitudes (estado);

alter table public.usuarios enable row level security;
alter table public.avance_wizard enable row level security;
alter table public.conversaciones enable row level security;
alter table public.mensajes enable row level security;
alter table public.solicitudes enable row level security;

-- El navegador no habla directo con estas tablas.
-- El servidor usa SUPABASE_SERVICE_ROLE_KEY, que omite RLS.
-- Sin políticas para anon/authenticated, el acceso público queda cerrado.

revoke all on public.usuarios from anon, authenticated;
revoke all on public.avance_wizard from anon, authenticated;
revoke all on public.conversaciones from anon, authenticated;
revoke all on public.mensajes from anon, authenticated;
revoke all on public.solicitudes from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capturas',
  'capturas',
  false,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Las capturas se suben y se leen solo desde el servidor.
-- No se crean políticas públicas de lectura ni de escritura.
