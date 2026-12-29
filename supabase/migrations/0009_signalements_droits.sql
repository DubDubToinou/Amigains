-- La fonction serveur `signalement` lit les signalements et leur contenu. Dans ce projet, Supabase ne donne aucun droit d'office à son rôle.
grant select, update (mailed_at) on public.reports to service_role;
grant select on public.posts, public.comments, public.profiles to service_role;
