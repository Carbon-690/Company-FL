-- Configure the user-approved custom domain while leaving access activation OFF.
-- Verified Pages deployment: d50809c2-69e8-4ee7-a3ac-395074e34753.
do $host$
declare r foreverlink_private.template_releases%rowtype;
begin
 select * into r from foreverlink_private.template_releases where template_key='hold-me-close' and template_version=2 for update;
 if not found or r.schema_version<>2 or r.adapter_version<>1 or r.enabled then raise exception 'Expected the reviewed, disabled Hold registry entry.'; end if;
 update foreverlink_private.template_releases
 set origin='https://hold-me-close.foreverlink.online',
     base_url='https://hold-me-close.foreverlink.online/v2/',
     release_identity='371114d20a0e2f1c24c711cb6c3b83659d93fcd04a30935fc5a09b75a5804bb2',
     verified_at=clock_timestamp()
 where template_key='hold-me-close' and template_version=2 and not enabled;
end $host$;
