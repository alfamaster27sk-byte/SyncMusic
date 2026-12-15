-- ============================================================
-- SyncMusic — Production Supabase Schema (Free Tier $0/mo)
-- Скопируйте весь этот файл и выполните в Supabase -> SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL CHECK (
    char_length(username) >= 3
    AND char_length(username) <= 30
    AND username ~ '^[a-zA-Z0-9_]+$'
  ),
  nickname text NOT NULL CHECK (char_length(nickname) >= 1 AND char_length(nickname) <= 32),
  avatar_url text DEFAULT '',
  bio text DEFAULT '' CHECK (char_length(bio) <= 160),
  hide_from_search boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx
  ON public.profiles (lower(username));

CREATE OR REPLACE FUNCTION public.touch_profile_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_profile_updated ON public.profiles;
CREATE TRIGGER on_profile_updated
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_profile_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  friend_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (user_id <> friend_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS friendships_unique_pair_idx
  ON public.friendships (least(user_id, friend_id), greatest(user_id, friend_id));
CREATE INDEX IF NOT EXISTS friendships_user_id_idx ON public.friendships (user_id);
CREATE INDEX IF NOT EXISTS friendships_friend_id_idx ON public.friendships (friend_id);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can read friends profiles" ON public.profiles;
CREATE POLICY "Users can read friends profiles" ON public.profiles FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.friendships f
    WHERE (f.user_id = auth.uid() AND f.friend_id = profiles.id)
       OR (f.friend_id = auth.uid() AND f.user_id = profiles.id)
  )
);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can view own friendships" ON public.friendships;
CREATE POLICY "Users can view own friendships" ON public.friendships FOR SELECT TO authenticated USING (auth.uid() = user_id OR auth.uid() = friend_id);

DROP POLICY IF EXISTS "Users can send friend request" ON public.friendships;
CREATE POLICY "Users can send friend request" ON public.friendships FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS "Receiver can accept friendship" ON public.friendships;
CREATE POLICY "Receiver can accept friendship" ON public.friendships FOR UPDATE TO authenticated USING (auth.uid() = friend_id) WITH CHECK (auth.uid() = friend_id AND status = 'accepted');

DROP POLICY IF EXISTS "Users can delete friendship" ON public.friendships;
CREATE POLICY "Users can delete friendship" ON public.friendships FOR DELETE TO authenticated USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE OR REPLACE FUNCTION public.find_user_by_exact_username(search_tag text)
RETURNS TABLE (id uuid, username text, nickname text, avatar_url text, bio text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE clean_tag text;
BEGIN
  clean_tag := lower(trim(leading '@' from trim(coalesce(search_tag, ''))));
  IF length(clean_tag) < 3 THEN RETURN; END IF;
  RETURN QUERY
  SELECT p.id, p.username, p.nickname, p.avatar_url, p.bio
  FROM public.profiles p
  WHERE lower(p.username) = clean_tag AND p.hide_from_search = false AND p.id <> auth.uid()
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.find_user_by_exact_username(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.find_user_by_exact_username(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_username_available(candidate text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE clean_tag text;
BEGIN
  clean_tag := lower(trim(leading '@' from trim(coalesce(candidate, ''))));
  IF length(clean_tag) < 3 OR length(clean_tag) > 30 OR clean_tag !~ '^[a-z0-9_]+$' THEN RETURN false; END IF;
  RETURN NOT EXISTS (SELECT 1 FROM public.profiles p WHERE lower(p.username) = clean_tag AND p.id <> auth.uid());
END;
$$;

REVOKE ALL ON FUNCTION public.is_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  base_username text;
  final_username text;
  display_nick text;
  avatar text;
BEGIN
  base_username := lower(regexp_replace(split_part(coalesce(NEW.email, 'user'), '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  IF length(base_username) < 3 THEN base_username := 'user'; END IF;
  base_username := left(base_username, 22);
  final_username := base_username || '_' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  display_nick := left(coalesce(nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''), nullif(trim(NEW.raw_user_meta_data->>'name'), ''), split_part(coalesce(NEW.email, 'User'), '@', 1)), 32);
  avatar := coalesce(nullif(trim(NEW.raw_user_meta_data->>'avatar_url'), ''), nullif(trim(NEW.raw_user_meta_data->>'picture'), ''), '');
  INSERT INTO public.profiles (id, username, nickname, avatar_url) VALUES (NEW.id, final_username, display_nick, avatar) ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', true, 2097152, ARRAY['image/webp', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 2097152, allowed_mime_types = ARRAY['image/webp', 'image/png', 'image/jpeg'];

DROP POLICY IF EXISTS "Public read access for avatars" ON storage.objects;
CREATE POLICY "Public read access for avatars" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Authenticated users upload own avatar" ON storage.objects;
CREATE POLICY "Authenticated users upload own avatar" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Authenticated users update own avatar" ON storage.objects;
CREATE POLICY "Authenticated users update own avatar" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Authenticated users delete own avatar" ON storage.objects;
CREATE POLICY "Authenticated users delete own avatar" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
