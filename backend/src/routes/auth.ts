import { Router } from 'express';
import { z } from 'zod';
import { supabaseAdmin, supabaseAuth } from '../lib/supabase.js';
import { requireAuth, type AuthedRequest } from '../middleware/auth.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
});

const registerSchema = z.object({
  email: z.email(),
  password: z.string().min(6),
  role: z.enum(['student', 'vendor', 'rider', 'admin']),
  phone: z.string().trim().min(7).max(30).regex(/^\+?[0-9()\-\s]{7,30}$/),
  fullName: z.string().min(2).optional(),
  businessName: z.string().min(2).optional(),
  displayName: z.string().min(2).optional(),
  address: z.string().trim().min(3).max(200).optional(),
  vehicleType: z.string().trim().min(2).max(50).optional(),
});

authRouter.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid register payload', details: parsed.error.flatten() });
  }

  const { email, password, role, phone, fullName, businessName, displayName, address, vehicleType } = parsed.data;

  let resolvedFullName: string | null = null;
  let resolvedBusinessName: string | null = null;
  let resolvedDisplayName: string | null = null;

  if (role === 'vendor') {
    resolvedBusinessName = businessName ?? fullName ?? null;
    if (!resolvedBusinessName) {
      return res.status(400).json({ error: 'businessName is required for vendor registration' });
    }
    resolvedFullName = fullName ?? resolvedBusinessName;
  } else if (role === 'rider') {
    resolvedDisplayName = displayName ?? fullName ?? null;
    if (!resolvedDisplayName) {
      return res.status(400).json({ error: 'displayName is required for rider registration' });
    }
    resolvedFullName = fullName ?? resolvedDisplayName;
  } else {
    resolvedFullName = fullName ?? null;
    if (!resolvedFullName) {
      return res.status(400).json({ error: 'fullName is required for registration' });
    }
  }

  // 1. Create user in auth.users
  const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // auto-confirm for immediate login
  });

  if (authError || !authData.user) {
    return res.status(400).json({ error: authError?.message ?? 'Failed to create user' });
  }

  const userId = authData.user.id;

  // 2. Insert into profiles
  const { error: profileError } = await supabaseAdmin
    .from('profiles')
    .insert({
      id: userId,
      role: role,
      full_name: resolvedFullName,
      phone,
    });

  if (profileError) {
    await supabaseAdmin.auth.admin.deleteUser(userId); // rollback
    return res.status(500).json({ error: 'Failed to create profile' });
  }

  // 3. Insert into specific role profile
  if (role === 'vendor') {
    const { error: vendorError } = await supabaseAdmin
      .from('vendor_profiles')
      .insert({
        id: userId,
        business_name: resolvedBusinessName!,
        email,
        phone,
        address: address ?? null,
      });
    if (vendorError) {
      console.error('Vendor profile creation error:', vendorError);
      // Not rolling back everything, but it might cause issues later if not handled.
    }
  } else if (role === 'rider') {
    const { error: riderError } = await supabaseAdmin
      .from('rider_profiles')
      .insert({
        id: userId,
        display_name: resolvedDisplayName!,
        vehicle_type: vehicleType ?? null,
      });
    if (riderError) {
      console.error('Rider profile creation error:', riderError);
    }
  }

  // 4. Sign in the user immediately
  const { data: loginData, error: loginError } = await supabaseAuth.auth.signInWithPassword({
    email,
    password,
  });

  if (loginError || !loginData.session) {
    return res.status(401).json({ error: 'Registration successful, but failed to log in automatically.' });
  }

  return res.json({
    accessToken: loginData.session.access_token,
    refreshToken: loginData.session.refresh_token,
    expiresAt: loginData.session.expires_at,
    user: {
      id: userId,
      email: email,
      role: role,
    },
  });
});

authRouter.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid login payload', details: parsed.error.flatten() });
  }

  const { data, error } = await supabaseAuth.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.session || !data.user) {
    return res.status(401).json({ error: error?.message ?? 'Invalid email or password' });
  }

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .single();

  if (profileError || !profile) {
    return res.status(403).json({ error: 'Profile role not found for user' });
  }

  return res.json({
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at,
    user: {
      id: data.user.id,
      email: data.user.email ?? parsed.data.email,
      role: profile.role,
    },
  });
});

authRouter.get('/session', requireAuth, async (req: AuthedRequest, res) => {
  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('role,full_name,phone')
    .eq('id', req.userId!)
    .single();

  if (error || !profile) {
    return res.status(403).json({ error: 'Profile role not found for user' });
  }

  const { data: authUser, error: authUserError } = await supabaseAdmin.auth.admin.getUserById(req.userId!);

  if (authUserError) {
    return res.status(500).json({ error: 'Failed to resolve authenticated user email' });
  }

  return res.json({
    user: {
      id: req.userId,
      role: profile.role,
      fullName: profile.full_name,
      email: authUser.user?.email ?? null,
      phone: profile.phone ?? null,
    },
  });
});
