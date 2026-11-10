-- User explicitly approved protected Hold Me close access activation in chat.
-- This only enables the already published and verified template entry.
do $activate$
declare r foreverlink_private.template_releases%rowtype;
begin
 select * into r from foreverlink_private.template_releases where template_key='hold-me-close' and template_version=2 for update;
 if not found or r.schema_version<>2 or r.adapter_version<>1
    or r.origin<>'https://hold-me-close.foreverlink.online'
    or r.base_url<>'https://hold-me-close.foreverlink.online/v2/'
    or r.release_identity<>'371114d20a0e2f1c24c711cb6c3b83659d93fcd04a30935fc5a09b75a5804bb2'
    or r.verified_at is null then raise exception 'Expected the exact verified Hold deployment before activation.'; end if;
 update foreverlink_private.template_releases set enabled=true
 where template_key='hold-me-close' and template_version=2 and not enabled;
end $activate$;
