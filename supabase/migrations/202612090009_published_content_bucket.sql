-- Public delivery only. Uploads are performed by the content publisher.
insert into storage.buckets (id, name, public)
values ('published-content', 'published-content', true)
on conflict (id) do nothing;
