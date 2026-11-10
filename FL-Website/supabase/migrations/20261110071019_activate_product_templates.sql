-- User explicitly approved publication and activation of the four checked
-- production bundles. All 118 public manifest paths matched their source hashes.
do $activate$
declare item record; r foreverlink_private.template_releases%rowtype;
begin
 for item in select * from (values
 ('promises-i-made','026c143c06e4483a2de21fc8f394cfc8ef4a32aaa1019114b2fc256beffc8003','07e5aba6-abe5-4a9f-b7cf-0ef167999c19'),
 ('warm-of-kiss','ee0a47d59188e2dfd4b7c980e47a141d8c53102170ab11c98bed78cba6a77a7d','e0532ae5-65ce-477f-8480-4f205afa4ded'),
 ('melody-secret','18adcc1ecd5afadd6d4bd442491293d2778058ef8d84839bcc6deb4e3eabcf8f','35727f09-0714-4822-bf6e-129f5dc0ee0c'),
 ('valentine-edition','7e71fe6f41420b830737135a7bef8f6aad08a05186de495f46b4c9f317f12a19','1cacbf73-d64a-497e-aee8-9e4c96415e85')
 ) as releases(template_key,identity,deployment_id) loop
  select * into r from foreverlink_private.template_releases where template_key=item.template_key and template_version=2 for update;
  if not found or r.enabled or r.schema_version<>2 or r.adapter_version<>1 or r.origin<>'https://'||item.template_key||'.foreverlink.online' or r.base_url<>r.origin||'/v2/' or r.release_identity<>'pending-publication' then raise exception 'Expected reviewed disabled product registry entry: %',item.template_key; end if;
  update foreverlink_private.template_releases set release_identity=item.identity,verified_at=clock_timestamp(),enabled=true where template_key=item.template_key and template_version=2;
 end loop;
end $activate$;
