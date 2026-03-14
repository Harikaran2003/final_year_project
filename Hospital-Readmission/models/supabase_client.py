from supabase import create_client
from django.conf import settings

supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

# Admin client that bypasses RLS (uses service role key and never stores user session)
supabase_admin = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
