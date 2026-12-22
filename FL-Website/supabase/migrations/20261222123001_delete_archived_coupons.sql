-- A deleted offer cannot be restored or issued again. Keep the original row for
-- order references, payment reconciliation and the unique code reservation.
alter table foreverlink_private.coupons
  add column deleted_at timestamptz,
  add constraint coupon_deleted_archived check (deleted_at is null or archived);

-- Extend the existing verified admin branch without replacing checkout logic.
do $migration$
declare
  definition text;
  patch record;
begin
  definition:=pg_get_functiondef('public.fl_coupon(text,uuid,jsonb)'::regprocedure);
  for patch in select * from (values
    ($old$'admin.coupons.update','admin.coupons.archive'$old$,
     $new$'admin.coupons.update','admin.coupons.archive','admin.coupons.delete'$new$),
    ($old$group by c.id,p.title$old$,
     $new$where c.deleted_at is null
         group by c.id,p.title$new$),
    ($old$'attention',coalesce(($old$,
     $new$'deleted_usage',(
       select jsonb_build_object('completed',count(*) filter(where a.status='redeemed'),
         'pending',count(*) filter(where a.status='reserved'))
       from foreverlink_private.coupon_attempts a
       join foreverlink_private.coupons c on c.id=a.coupon_id
       where c.deleted_at is not null and a.provider_mode=coalesce(v_mode,'live')
     ),'attention',coalesce(($new$)
  ) as changes(original,replacement) loop
    if length(definition)-length(replace(definition,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected coupon list or admin branch at %',patch.original;
    end if;
    definition:=replace(definition,patch.original,patch.replacement);
  end loop;
  execute definition;

  -- Reuse the row lock, revision increment and audit entry for admin edits.
  definition:=pg_get_functiondef('foreverlink_private.manage_coupon(text,uuid,jsonb)'::regprocedure);
  for patch in select * from (values
    ($old$if not found then raise exception 'Coupon not found.';$old$,
     $new$if not found or c.deleted_at is not null then raise exception 'Coupon not found.';$new$),
    ($old$if action='admin.coupons.set_active' then$old$,
     $new$if action='admin.coupons.delete' then
    if not c.archived or c.revision is distinct from (payload->>'revision')::integer then
      raise exception 'Only an unchanged archived coupon can be deleted. Refresh the list and try again.';
    end if;
    c.deleted_at:=clock_timestamp();
  elsif action='admin.coupons.set_active' then$new$),
    ($old$active=c.active,archived=c.archived,revision=c.revision+1$old$,
     $new$active=c.active,archived=c.archived,deleted_at=c.deleted_at,revision=c.revision+1$new$)
  ) as changes(original,replacement) loop
    if length(definition)-length(replace(definition,patch.original,''))<>length(patch.original) then
      raise exception 'Unexpected coupon management branch at %',patch.original;
    end if;
    definition:=replace(definition,patch.original,patch.replacement);
  end loop;
  execute definition;
end $migration$;
