import { computed, ref } from 'vue';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { DEMO_PROFILES } from '@/lib/demoData';
import type { UserProfile } from '@/types';

const DEMO_SESSION_KEY = 'hc_copilot_demo_profile';

const profile = ref<UserProfile | null>(null);
const loading = ref(true);
let initialized = false;
let initPromise: Promise<void> | null = null;

function readDemoSession(): UserProfile | null {
  try {
    const raw = sessionStorage.getItem(DEMO_SESSION_KEY);
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function writeDemoSession(next: UserProfile | null): void {
  try {
    if (next) sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

async function loadSupabaseProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, role, created_at')
    .eq('id', userId)
    .single();
  if (error || !data) return null;
  return data as UserProfile;
}

export function useAuth() {
  const isAuthenticated = computed(() => Boolean(profile.value));
  const isHr = computed(() => profile.value?.role === 'hr');
  const isApplicant = computed(() => profile.value?.role === 'applicant');

  async function init(): Promise<void> {
    if (initialized) return;
    if (initPromise) return initPromise;

    initPromise = (async () => {
      loading.value = true;
      try {
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          profile.value = data.session?.user ? await loadSupabaseProfile(data.session.user.id) : null;

          supabase.auth.onAuthStateChange(async (_event, session) => {
            profile.value = session?.user ? await loadSupabaseProfile(session.user.id) : null;
          });
        } else {
          profile.value = readDemoSession();
        }
      } finally {
        loading.value = false;
        initialized = true;
      }
    })();

    return initPromise;
  }

  async function login(email: string, password: string): Promise<UserProfile> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new Error('Mohon lengkapi Email dan Password terlebih dahulu.');
    }

    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Email atau password tidak sesuai.');
      }
      const loaded = await loadSupabaseProfile(data.user.id);
      if (!loaded) {
        throw new Error('Profil akun tidak ditemukan. Pastikan trigger tabel profiles sudah aktif.');
      }
      profile.value = loaded;
      return loaded;
    }

    // Demo mode login: HR email gets HR role, registered/known emails keep their profile, others enter as applicant
    const matched = DEMO_PROFILES[normalizedEmail] ?? {
      id: `demo-app-${normalizedEmail.replace(/[^a-z0-9]/g, '')}`,
      full_name: normalizedEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      email: normalizedEmail,
      role: normalizedEmail.startsWith('hr@') ? 'hr' : 'applicant',
    };
    profile.value = matched;
    writeDemoSession(matched);
    return matched;
  }

  async function register(fullName: string, email: string, password: string): Promise<UserProfile> {
    const cleanName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!cleanName || !normalizedEmail || password.length < 8) {
      throw new Error('Lengkapi nama, email valid, dan password minimal 8 karakter.');
    }

    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: { data: { full_name: cleanName } },
      });
      if (error) throw new Error(error.message);
      if (data.user) {
        const loaded = (await loadSupabaseProfile(data.user.id)) ?? {
          id: data.user.id,
          full_name: cleanName,
          email: normalizedEmail,
          role: 'applicant',
        };
        profile.value = loaded;
        return loaded;
      }
      throw new Error('Pendaftaran berhasil. Silakan cek email untuk verifikasi lalu masuk.');
    }

    const created: UserProfile = {
      id: `demo-app-${Date.now()}`,
      full_name: cleanName,
      email: normalizedEmail,
      role: 'applicant',
    };
    DEMO_PROFILES[normalizedEmail] = created;
    profile.value = created;
    writeDemoSession(created);
    return created;
  }

  async function logout(): Promise<void> {
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      writeDemoSession(null);
    }
    profile.value = null;
  }

  async function getAccessToken(): Promise<string | null> {
    if (!supabase) return 'demo-token';
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  return {
    profile,
    loading,
    isAuthenticated,
    isHr,
    isApplicant,
    isSupabaseConfigured,
    init,
    login,
    register,
    logout,
    getAccessToken,
  };
}
