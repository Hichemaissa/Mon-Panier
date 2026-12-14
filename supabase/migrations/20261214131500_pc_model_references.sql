create table if not exists public.pc_model_references (
  brand text not null check (length(brand) between 1 and 50),
  reference text not null check (reference ~ '^[A-Z0-9][A-Z0-9-]{2,64}$'),
  model text not null check (length(model) between 1 and 160),
  reference_kind text not null check (reference_kind in ('series', 'configuration')),
  battery text,
  screen text,
  keyboard text,
  source text not null,
  primary key (reference, brand, model)
);

alter table public.pc_model_references enable row level security;
revoke all on public.pc_model_references from anon, authenticated;
grant select on public.pc_model_references to authenticated;
create policy "shop admins read model references"
  on public.pc_model_references for select to authenticated
  using ((select public.is_shop_admin()));

create or replace function public.search_pc_model_references(term text)
returns setof public.pc_model_references
language sql stable security invoker set search_path = ''
as $$
  with input as (
    select upper(trim(left(coalesce(term, ''), 80))) as q
  )
  select p.*
  from public.pc_model_references p cross join input
  where length(input.q) >= 2
    and (strpos(p.reference, input.q) > 0
      or strpos(upper(p.brand || ' ' || p.model), input.q) > 0)
  order by (p.reference = input.q) desc,
    (left(p.reference, length(input.q)) = input.q) desc,
    p.brand, p.model, p.reference
  limit 25;
$$;

revoke all on function public.search_pc_model_references(text) from public, anon;
grant execute on function public.search_pc_model_references(text) to authenticated;
