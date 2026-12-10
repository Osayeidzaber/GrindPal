-- The sweep function runs as service_role, which had no table rights on uploads.
grant select, update (storage_path) on public.uploads to service_role;
