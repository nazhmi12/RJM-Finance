import { supabase, isSupabaseConfigured } from './supabase';
import { today } from '../utils/format';

const STORAGE_KEYS = {
  users: 'rjm_users_v1',
  session: 'rjm_session_v1',
  transactions: 'rjm_transactions_v1',
  receivables: 'rjm_receivables_v1',
  payments: 'rjm_payments_v1',
};

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

function daysAhead(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function createId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const seedUsers = [
  {
    user_id: 'u_admin',
    full_name: 'Rizky Pratama',
    email: 'admin@rjm.id',
    password: 'admin123',
    role: 'admin',
    created_at: new Date().toISOString(),
  },
  {
    user_id: 'u_staff',
    full_name: 'Siti Aminah',
    email: 'staff@rjm.id',
    password: 'staff123',
    role: 'staff',
    created_at: new Date().toISOString(),
  },
];

function createSeedTransactions() {
  return [
    {
      id: 'd1',
      type: 'income',
      category: 'Penjualan ayam',
      description: 'Penjualan ayam potong 65 kg',
      amount: 4250000,
      transaction_date: today(),
      payment_method: 'Transfer',
      created_at: new Date().toISOString(),
    },
    {
      id: 'd2',
      type: 'expense',
      category: 'Pakan',
      description: 'Pembelian pakan ternak 5 karung',
      amount: 1250000,
      transaction_date: today(),
      payment_method: 'Tunai',
      created_at: new Date().toISOString(),
    },
    {
      id: 'd3',
      type: 'income',
      category: 'Penjualan ayam',
      description: 'Pesanan pelanggan tetap Pasar Baru',
      amount: 2850000,
      transaction_date: daysAgo(1),
      payment_method: 'Tunai',
      created_at: new Date().toISOString(),
    },
    {
      id: 'd4',
      type: 'expense',
      category: 'Transportasi',
      description: 'BBM dan pengiriman pagi',
      amount: 350000,
      transaction_date: daysAgo(2),
      payment_method: 'Tunai',
      created_at: new Date().toISOString(),
    },
    {
      id: 'd5',
      type: 'income',
      category: 'Pelunasan piutang',
      description: 'Pembayaran Warung Berkah — Pengiriman ayam 25 kg',
      amount: 500000,
      transaction_date: daysAgo(1),
      payment_method: 'Transfer',
      created_at: new Date().toISOString(),
    },
  ];
}

function createSeedReceivables() {
  return [
    {
      id: 'r1',
      customer_name: 'Warung Berkah',
      description: 'Pengiriman ayam 25 kg',
      total_amount: 1850000,
      paid_amount: 500000,
      due_date: daysAhead(3),
      status: 'partial',
      created_at: new Date().toISOString(),
    },
    {
      id: 'r2',
      customer_name: 'Katering Bu Sari',
      description: 'Pesanan ayam mingguan',
      total_amount: 3200000,
      paid_amount: 0,
      due_date: today(),
      status: 'unpaid',
      created_at: new Date().toISOString(),
    },
  ];
}

function createSeedPayments() {
  return [
    {
      id: 'p1',
      receivable_id: 'r1',
      amount: 500000,
      payment_date: daysAgo(1),
      payment_method: 'Transfer',
      transaction_id: 'd5',
      created_at: new Date().toISOString(),
    },
  ];
}

function readStore(key, fallbackFactory) {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw);
  } catch {
    // Ignore corrupt JSON and fall back to seed data.
  }
  const initial = typeof fallbackFactory === 'function' ? fallbackFactory() : fallbackFactory;
  localStorage.setItem(key, JSON.stringify(initial));
  return initial;
}

function writeStore(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password: _password, ...safe } = user;
  return safe;
}

export function getLocalSessionUser() {
  const session = readStore(STORAGE_KEYS.session, null);
  if (!session?.user_id) return null;
  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const found = users.find((u) => u.user_id === session.user_id);
  return sanitizeUser(found);
}

export async function loginUser(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password) {
    throw new Error('Email dan password wajib diisi.');
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) throw error;
    return { user: data.user, needsConfirmation: false };
  }

  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const match = users.find(
    (u) => u.email.toLowerCase() === normalizedEmail && u.password === password
  );
  if (!match) {
    throw new Error('Email atau password salah.');
  }
  writeStore(STORAGE_KEYS.session, { user_id: match.user_id });
  return { user: sanitizeUser(match), needsConfirmation: false };
}

export async function registerUser({ fullName, email, password }) {
  const cleanName = String(fullName || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!cleanName) throw new Error('Nama lengkap wajib diisi.');
  if (!normalizedEmail) throw new Error('Email wajib diisi.');
  if (!password || password.length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }

  if (isSupabaseConfigured) {
    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: { data: { full_name: cleanName } },
    });
    if (error) throw error;
    return {
      user: data.session ? data.user : null,
      needsConfirmation: !data.session,
    };
  }

  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('Email sudah terdaftar. Silakan masuk.');
  }

  const newUser = {
    user_id: createId('u'),
    full_name: cleanName,
    email: normalizedEmail,
    password,
    role: 'staff',
    created_at: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.users, [...users, newUser]);
  writeStore(STORAGE_KEYS.session, { user_id: newUser.user_id });
  return { user: sanitizeUser(newUser), needsConfirmation: false };
}

export async function logoutUser() {
  if (isSupabaseConfigured) {
    await supabase.auth.signOut();
    return;
  }
  localStorage.removeItem(STORAGE_KEYS.session);
}

export async function getData() {
  if (!isSupabaseConfigured) {
    const transactions = readStore(STORAGE_KEYS.transactions, createSeedTransactions);
    const receivables = readStore(STORAGE_KEYS.receivables, createSeedReceivables);
    const payments = readStore(STORAGE_KEYS.payments, createSeedPayments);
    return { transactions, receivables, payments, demo: true };
  }

  const [
    { data: transactions, error: te },
    { data: receivables, error: re },
    { data: payments, error: pe },
  ] = await Promise.all([
    supabase.from('transactions').select('*').order('transaction_date', { ascending: false }),
    supabase.from('receivables').select('*').order('created_at', { ascending: false }),
    supabase.from('receivable_payments').select('*').order('payment_date', { ascending: false }),
  ]);

  if (te) throw te;
  if (re) throw re;
  if (pe) throw pe;
  return {
    transactions: transactions || [],
    receivables: receivables || [],
    payments: payments || [],
    demo: false,
  };
}

export async function getMyProfile() {
  if (!isSupabaseConfigured) {
    return getLocalSessionUser();
  }
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, company_id, full_name, role')
    .eq('user_id', user.id)
    .single();
  if (error) throw error;
  return { ...data, email: user.email };
}

export async function getTeam() {
  if (!isSupabaseConfigured) {
    const users = readStore(STORAGE_KEYS.users, () => seedUsers);
    return users.map(sanitizeUser);
  }
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, full_name, role, created_at')
    .order('created_at');
  if (error) throw error;
  return data || [];
}

export async function saveTransaction(payload) {
  const cleanPayload = {
    type: payload.type,
    category: payload.category,
    description: String(payload.description || '').trim(),
    amount: Number(payload.amount),
    transaction_date: payload.transaction_date || today(),
    payment_method: payload.payment_method || 'Tunai',
  };

  if (!isSupabaseConfigured) {
    const transactions = readStore(STORAGE_KEYS.transactions, createSeedTransactions);
    const created = {
      id: createId('tx'),
      ...cleanPayload,
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.transactions, [created, ...transactions]);
    return created;
  }

  const { data: profile, error: pe } = await supabase
    .from('profiles')
    .select('company_id')
    .single();
  if (pe) throw pe;
  if (!profile?.company_id) {
    throw new Error('Akun belum terhubung ke perusahaan.');
  }

  const { error } = await supabase
    .from('transactions')
    .insert({ ...cleanPayload, company_id: profile.company_id });
  if (error) throw error;
}

export async function updateTransaction(id, payload) {
  const cleanPayload = {
    category: payload.category,
    description: String(payload.description || '').trim(),
    amount: Number(payload.amount),
    transaction_date: payload.transaction_date || today(),
    payment_method: payload.payment_method || 'Tunai',
  };

  if (!isSupabaseConfigured) {
    const transactions = readStore(STORAGE_KEYS.transactions, createSeedTransactions);
    const next = transactions.map((t) => (t.id === id ? { ...t, ...cleanPayload } : t));
    writeStore(STORAGE_KEYS.transactions, next);
    return;
  }

  const { error } = await supabase.from('transactions').update(cleanPayload).eq('id', id);
  if (error) throw error;
}

export async function deleteTransaction(id) {
  if (!isSupabaseConfigured) {
    const transactions = readStore(STORAGE_KEYS.transactions, createSeedTransactions);
    writeStore(
      STORAGE_KEYS.transactions,
      transactions.filter((t) => t.id !== id)
    );
    return;
  }

  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) throw error;
}

export async function saveReceivable(payload) {
  const cleanPayload = {
    customer_name: String(payload.customer_name || '').trim(),
    description: String(payload.description || '').trim(),
    total_amount: Number(payload.total_amount),
    paid_amount: 0,
    due_date: payload.due_date || null,
    status: 'unpaid',
  };

  if (!isSupabaseConfigured) {
    const receivables = readStore(STORAGE_KEYS.receivables, createSeedReceivables);
    const created = {
      id: createId('rcv'),
      ...cleanPayload,
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.receivables, [created, ...receivables]);
    return created;
  }

  const { data: profile, error: pe } = await supabase
    .from('profiles')
    .select('company_id')
    .single();
  if (pe) throw pe;
  if (!profile?.company_id) {
    throw new Error('Akun belum terhubung ke perusahaan.');
  }

  const { error } = await supabase
    .from('receivables')
    .insert({ ...cleanPayload, company_id: profile.company_id });
  if (error) throw error;
}

export async function updateReceivable(id, payload) {
  const cleanPayload = {
    customer_name: String(payload.customer_name || '').trim(),
    description: String(payload.description || '').trim(),
    total_amount: Number(payload.total_amount),
    due_date: payload.due_date || null,
  };

  if (!isSupabaseConfigured) {
    const receivables = readStore(STORAGE_KEYS.receivables, createSeedReceivables);
    const target = receivables.find((r) => r.id === id);
    if (!target) throw new Error('Piutang tidak ditemukan.');
    if (cleanPayload.total_amount < Number(target.paid_amount)) {
      throw new Error('Total tagihan tidak boleh lebih kecil dari nominal yang sudah dibayar.');
    }
    const status =
      Number(target.paid_amount) === 0
        ? 'unpaid'
        : Number(target.paid_amount) >= cleanPayload.total_amount
          ? 'paid'
          : 'partial';
    writeStore(
      STORAGE_KEYS.receivables,
      receivables.map((r) => (r.id === id ? { ...r, ...cleanPayload, status } : r))
    );
    return;
  }

  const { data: existing, error: fe } = await supabase
    .from('receivables')
    .select('paid_amount')
    .eq('id', id)
    .single();
  if (fe) throw fe;
  if (cleanPayload.total_amount < Number(existing.paid_amount)) {
    throw new Error('Total tagihan tidak boleh lebih kecil dari nominal yang sudah dibayar.');
  }
  const status =
    Number(existing.paid_amount) === 0
      ? 'unpaid'
      : Number(existing.paid_amount) >= cleanPayload.total_amount
        ? 'paid'
        : 'partial';
  const { error } = await supabase
    .from('receivables')
    .update({ ...cleanPayload, status })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteReceivable(id) {
  if (!isSupabaseConfigured) {
    const receivables = readStore(STORAGE_KEYS.receivables, createSeedReceivables);
    const payments = readStore(STORAGE_KEYS.payments, createSeedPayments);
    writeStore(
      STORAGE_KEYS.receivables,
      receivables.filter((r) => r.id !== id)
    );
    writeStore(
      STORAGE_KEYS.payments,
      payments.filter((p) => p.receivable_id !== id)
    );
    return;
  }

  const { error } = await supabase.from('receivables').delete().eq('id', id);
  if (error) throw error;
}

export async function payReceivable(item, amount, paymentDate, method) {
  const numAmount = Number(amount);
  const payDate = paymentDate || today();
  const payMethod = method || 'Tunai';

  if (numAmount <= 0) {
    throw new Error('Nominal pembayaran harus lebih dari nol.');
  }

  if (!isSupabaseConfigured) {
    const receivables = readStore(STORAGE_KEYS.receivables, createSeedReceivables);
    const target = receivables.find((r) => r.id === item.id);
    if (!target) throw new Error('Piutang tidak ditemukan.');

    const nextPaid = Number(target.paid_amount) + numAmount;
    if (nextPaid > Number(target.total_amount)) {
      throw new Error('Pembayaran melebihi sisa piutang.');
    }
    const nextStatus = nextPaid === Number(target.total_amount) ? 'paid' : 'partial';

    const transactions = readStore(STORAGE_KEYS.transactions, createSeedTransactions);
    const tx = {
      id: createId('tx'),
      type: 'income',
      category: 'Pelunasan piutang',
      description: `Pembayaran ${target.customer_name} — ${target.description}`,
      amount: numAmount,
      transaction_date: payDate,
      payment_method: payMethod,
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.transactions, [tx, ...transactions]);

    const payments = readStore(STORAGE_KEYS.payments, createSeedPayments);
    const payment = {
      id: createId('pay'),
      receivable_id: target.id,
      amount: numAmount,
      payment_date: payDate,
      payment_method: payMethod,
      transaction_id: tx.id,
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.payments, [payment, ...payments]);

    writeStore(
      STORAGE_KEYS.receivables,
      receivables.map((r) =>
        r.id === target.id ? { ...r, paid_amount: nextPaid, status: nextStatus } : r
      )
    );
    return;
  }

  const { error } = await supabase.rpc('record_receivable_payment', {
    p_receivable_id: item.id,
    p_amount: numAmount,
    p_payment_date: payDate,
    p_payment_method: payMethod,
  });
  if (error) throw error;
}

export async function addTeamMember({ full_name, email, password, role }) {
  if (isSupabaseConfigured) {
    throw new Error('Untuk mode Supabase, tambahkan pengguna melalui Supabase Authentication.');
  }
  const cleanName = String(full_name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!cleanName || !normalizedEmail || !password || password.length < 6) {
    throw new Error('Lengkapi nama, email valid, dan password minimal 6 karakter.');
  }
  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error('Email sudah terdaftar pada tim.');
  }
  const created = {
    user_id: createId('u'),
    full_name: cleanName,
    email: normalizedEmail,
    password,
    role: role === 'admin' ? 'admin' : 'staff',
    created_at: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.users, [...users, created]);
  return sanitizeUser(created);
}

export async function updateMemberRole(userId, role) {
  const nextRole = role === 'admin' ? 'admin' : 'staff';

  if (!isSupabaseConfigured) {
    const users = readStore(STORAGE_KEYS.users, () => seedUsers);
    const adminCount = users.filter((u) => u.role === 'admin').length;
    const target = users.find((u) => u.user_id === userId);
    if (!target) throw new Error('Pengguna tidak ditemukan.');
    if (target.role === 'admin' && nextRole === 'staff' && adminCount <= 1) {
      throw new Error('Minimal harus ada satu akun Admin aktif.');
    }
    writeStore(
      STORAGE_KEYS.users,
      users.map((u) => (u.user_id === userId ? { ...u, role: nextRole } : u))
    );
    return;
  }

  const { error } = await supabase
    .from('profiles')
    .update({ role: nextRole })
    .eq('user_id', userId);
  if (error) throw error;
}

export async function removeTeamMember(userId) {
  if (isSupabaseConfigured) {
    throw new Error('Penghapusan pengguna pada mode Supabase dilakukan dari Supabase Dashboard.');
  }
  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const current = getLocalSessionUser();
  if (current?.user_id === userId) {
    throw new Error('Tidak dapat menghapus akun yang sedang login.');
  }
  writeStore(
    STORAGE_KEYS.users,
    users.filter((u) => u.user_id !== userId)
  );
}

export function resetDemoData() {
  if (isSupabaseConfigured) return;
  writeStore(STORAGE_KEYS.transactions, createSeedTransactions());
  writeStore(STORAGE_KEYS.receivables, createSeedReceivables());
  writeStore(STORAGE_KEYS.payments, createSeedPayments());
}
