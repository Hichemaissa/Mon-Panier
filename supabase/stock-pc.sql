create table public.pc_units (
 id uuid primary key default gen_random_uuid(),
 model text not null check(length(trim(model)) between 2 and 120),
 serial text check(length(trim(serial)) between 1 and 100),
 created_at timestamptz default now()
);
create unique index pc_serial_unique on public.pc_units(lower(trim(serial)));
create table public.pc_parts (
 id uuid primary key default gen_random_uuid(),
 unit_id uuid not null references public.pc_units,
 kind text not null check(length(trim(kind)) between 1 and 80),
 reference text not null default '',
 state text not null default 'À vérifier' check(state in ('À vérifier','Disponible','Réservée','Vendue','Défectueuse','Manquante')),
 price integer check(price>0),
 sold_at timestamptz,
 label_path text,
 source_note text not null default '',
 expected_ref text not null default '',
 review text not null default 'À vérifier' check(review in ('À vérifier','Vérifiée','Incompatible')),
 checked_at timestamptz,
 checked_by uuid,
 check(state not in ('Disponible','Réservée','Vendue') or review='Vérifiée'),
 check(review<>'Vérifiée' or (checked_at is not null and checked_by is not null and label_path is not null
   and length(trim(source_note))>=5 and length(trim(reference))>0
   and upper(trim(expected_ref))=upper(trim(reference)))),
 check(state not in ('Disponible','Réservée','Vendue') or (price is not null and length(trim(reference))>0)),
 check((state='Vendue')=(sold_at is not null))
);
create index pc_parts_unit on public.pc_parts(unit_id);
alter table public.pc_units enable row level security;
alter table public.pc_parts enable row level security;
revoke all on public.pc_units,public.pc_parts from public,anon,authenticated;
grant select,insert(model,serial) on public.pc_units to authenticated;
grant select,insert(unit_id,kind),update(reference,state,price,review,source_note,expected_ref,label_path) on public.pc_parts to authenticated;
create policy unit_staff on public.pc_units to authenticated using(public.is_shop_admin()) with check(public.is_shop_admin());
create policy part_staff on public.pc_parts to authenticated using(public.is_shop_admin()) with check(public.is_shop_admin());
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('pc-labels','pc-labels',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy pc_labels_read on storage.objects for select to authenticated
 using(bucket_id='pc-labels' and public.is_shop_admin());
create policy pc_labels_write on storage.objects for insert to authenticated
 with check(bucket_id='pc-labels' and public.is_shop_admin());

create function public.pc_sale_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if old.state='Vendue' then raise exception 'Pièce déjà vendue'; end if;
 if new.review='Vérifiée' then
  if new.label_path is null or split_part(new.label_path,'/',1)<>new.id::text or not exists
    (select 1 from storage.objects where bucket_id='pc-labels' and name=new.label_path)
    then raise exception 'Photo requise'; end if;
  if old.review <> new.review or (old.reference,old.expected_ref,old.source_note,old.label_path)
     is distinct from (new.reference,new.expected_ref,new.source_note,new.label_path) then
    new.checked_at=now(); new.checked_by=auth.uid();
  end if;
 else
  new.checked_at=null; new.checked_by=null;
 end if;
 if new.state='Vendue' then
  if old.state not in ('Disponible','Réservée') then raise exception 'Vente impossible'; end if;
  new.sold_at=now();
 end if;
 return new;
end $$;
create trigger pc_sale before update on public.pc_parts for each row execute function public.pc_sale_guard();
create function public.pc_suggest() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.pc_parts(unit_id,kind)
 select new.id,k from unnest(array['Écran','RAM','Clavier','Batterie','SSD / HDD','Carte mère','Ventilateur']) k;
 return new;
end $$;
create trigger pc_seed after insert on public.pc_units for each row execute function public.pc_suggest();
-- Public projection only. Never expose serial numbers or internal stock history.
create view public.pc_offers with (security_barrier=true) as
 select p.id,u.model,p.kind,p.reference,p.price from public.pc_parts p join public.pc_units u on u.id=p.unit_id where p.state='Disponible' and p.review='Vérifiée';
revoke all on public.pc_offers from public,anon,authenticated;
grant select on public.pc_offers to anon,authenticated;
