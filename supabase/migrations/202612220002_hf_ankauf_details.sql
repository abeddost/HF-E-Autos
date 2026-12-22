begin;

-- Keep pre-questionnaire leads readable. The INSERT policy requires details for new leads.
alter table public.hf_ankauf_leads
  alter column ownership drop not null,
  add column details jsonb,
  add column photos jsonb not null default '[]'::jsonb,
  drop constraint hf_ankauf_leads_name_check,
  add constraint hf_ankauf_name_length check (length(btrim(name)) between 1 and 161),
  drop constraint hf_ankauf_leads_capacity_check,
  add constraint hf_ankauf_capacity check (capacity between 0.1 and 500),
  add constraint hf_ankauf_photos check (
    jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 16 and octet_length(photos::text) < 4096
  ),
  add constraint hf_ankauf_details check (
    details is null or (
      jsonb_typeof(details) = 'object' and octet_length(details::text) < 24000
      and details ?& array['firstName','lastName','month','fuel','gearbox','power','unit','body',
        'roadworthy','accidentFree','engineDamage','gearboxDamage','hu','previousOwners',
        'timing','financing','authority','marketing']
      and length(trim(details->>'firstName')) between 1 and 80
      and length(trim(details->>'lastName')) between 1 and 80
      and name = (details->>'firstName') || ' ' || (details->>'lastName')
      and (details->>'month') ~ '^(0[1-9]|1[0-2])$'
      and (details->>'fuel') in ('Elektro','Plug-in-Hybrid (Benzin)','Plug-in-Hybrid (Diesel)','Hybrid (Benzin)','Hybrid (Diesel)')
      and (details->>'gearbox') in ('Automatik','Schaltgetriebe','Halbautomatik','Direktantrieb')
      and (details->>'power') ~ '^[0-9]{1,7}([.,][0-9]{1,2})?$'
      and replace(details->>'power',',','.')::numeric between 1 and 5000
      and (details->>'unit') in ('PS','kW')
      and length(trim(details->>'body')) > 0
      and (details->>'roadworthy') in ('Ja','Nein')
      and (details->>'accidentFree') in ('Ja','Nein','Unbekannt')
      and (details->>'engineDamage') in ('Ja','Nein')
      and (details->>'gearboxDamage') in ('Ja','Nein')
      and (details->>'hu') ~ '^([0-9]{4}-(0[1-9]|1[0-2])|Abgelaufen|Keine HU)$'
      and (details->>'previousOwners') ~ '^[0-9]{1,2}$'
      and length(trim(details->>'timing')) > 0
      and length(trim(details->>'financing')) > 0
      and length(trim(details->>'authority')) > 0
      and jsonb_typeof(details->'marketing') = 'boolean'
      and length(regexp_replace(phone, '[^0-9]', '', 'g')) >= 6
    ) is true
  );

comment on column public.hf_ankauf_leads.mileage is
  'With details, lower edge of a 10000 km range (500000 means 500000+). Legacy leads store exact km.';
revoke insert (ownership) on public.hf_ankauf_leads from anon;
grant insert (details, photos) on public.hf_ankauf_leads to anon;
alter policy "Submit vehicle" on public.hf_ankauf_leads
  with check (privacy and status = 'Neu' and notes = '' and revision = 1 and details is not null
    and mileage between 0 and 500000 and mileage % 10000 = 0
    and make_date(year, (details->>'month')::integer, 1) <= current_date);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hf-ankauf-fotos','hf-ankauf-fotos',false,2000000,array['image/jpeg']);

-- Clients cannot list leads. Check the exact UUID pair privately before accepting an object.
create schema if not exists hf_ankauf_private;
revoke all on schema hf_ankauf_private from public;
grant usage on schema hf_ankauf_private to anon;
create function hf_ankauf_private.expected_photo(object_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select case when object_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.jpg$'
  then exists (
    select 1 from public.hf_ankauf_leads l
    where l.id = split_part(object_name, '/', 1)::uuid
      and l.created_at > now() - interval '24 hours'
      and l.photos @> jsonb_build_array(jsonb_build_object('id', split_part(split_part(object_name, '/', 2), '.', 1)))
  ) else false end;
$$;
revoke all on function hf_ankauf_private.expected_photo(text) from public;
grant execute on function hf_ankauf_private.expected_photo(text) to anon;

create policy "HF upload requested photo" on storage.objects for insert to anon
  with check (bucket_id = 'hf-ankauf-fotos' and hf_ankauf_private.expected_photo(name));
create policy "HF admins read photos" on storage.objects for select to authenticated
  using (bucket_id = 'hf-ankauf-fotos' and exists (select 1 from public.hf_ankauf_admins));

commit;
