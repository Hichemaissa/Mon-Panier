create or replace function public.pc_suggest() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.pc_parts(unit_id,kind)
 select new.id,k from unnest(array['Batterie','Écran','Clavier']) k;
 return new;
end $$;
