import { supabase, isSupabaseConfigured } from './supabase';
import { today } from '../utils/format';

const STORAGE_KEYS = {
  users: 'rjm_users_v1',
  session: 'rjm_session_v1',
  transactions: 'rjm_transactions_v1',
  receivables: 'rjm_receivables_v1',
  payments: 'rjm_payments_v1',
  invoices: 'rjm_invoices_v1',
  activityLogs: 'rjm_activity_logs_v1',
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

const seedUsers = [];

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

function createSeedInvoices() {
  return [
    {
      id: 'inv1',
      invoice_number: 'INV-202612-001',
      customer_name: 'Warung Berkah',
      customer_phone: '0812-3456-7890',
      customer_address: 'Jl. Pasar Baru No. 14',
      issue_date: daysAgo(2),
      due_date: daysAhead(3),
      items: [
        { description: 'Ayam Potong Karkas 1.2 kg', qty: 25, unit: 'kg', unit_price: 68000, subtotal: 1700000 },
        { description: 'Ongkos Kirim Pagi', qty: 1, unit: 'trip', unit_price: 150000, subtotal: 150000 },
      ],
      discount: 0,
      tax_percent: 0,
      subtotal: 1850000,
      tax_amount: 0,
      total_amount: 1850000,
      status: 'sent',
      notes: 'Transfer ke BCA a.n. CV Rizky Jaya Mandiri.',
      receivable_id: 'r1',
      created_at: new Date().toISOString(),
    },
    {
      id: 'inv2',
      invoice_number: 'INV-202612-002',
      customer_name: 'Katering Bu Sari',
      customer_phone: '0856-9876-5432',
      customer_address: 'Komplek Griya Asri Blok B2',
      issue_date: daysAgo(1),
      due_date: today(),
      items: [
        { description: 'Ayam Fillet Dada', qty: 40, unit: 'kg', unit_price: 80000, subtotal: 3200000 },
      ],
      discount: 0,
      tax_percent: 0,
      subtotal: 3200000,
      tax_amount: 0,
      total_amount: 3200000,
      status: 'draft',
      notes: 'Pembayaran maksimal saat pengiriman.',
      receivable_id: 'r2',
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

function recordLocalActivity(action, entity_type, description) {
  const logs = readStore(STORAGE_KEYS.activityLogs, []);
  const actor = getLocalSessionUser();
  writeStore(
    STORAGE_KEYS.activityLogs,
    [
      {
        id: createId('log'),
        actor_name: actor?.full_name || 'Pengguna',
        action,
        entity_type,
        description,
        created_at: new Date().toISOString(),
      },
      ...logs,
    ].slice(0, 200)
  );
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

async function callApi(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('Layanan akun tidak tersedia. Periksa deployment API.');
  }
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('Respons layanan akun tidak valid.');
  }
  if (!response.ok) throw new Error(result.error || 'Gagal memproses akun.');
  return result;
}

export async function loginUser(identifier, password) {
  const normalizedIdentifier = String(identifier || '').trim().toLowerCase();
  if (!normalizedIdentifier || !password) {
    throw new Error('Username/email dan password wajib diisi.');
  }

  if (isSupabaseConfigured) {
    const email = normalizedIdentifier.includes('@')
      ? normalizedIdentifier
      : `${normalizedIdentifier}@rjm.local`;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return { user: data.user };
  }

  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const match = users.find(
    (user) =>
      (user.email || user.username || '').toLowerCase() === normalizedIdentifier &&
      user.password === password
  );
  if (!match) throw new Error('Username/email atau password salah.');
  writeStore(STORAGE_KEYS.session, { user_id: match.user_id });
  return { user: sanitizeUser(match) };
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
    const invoices = readStore(STORAGE_KEYS.invoices, createSeedInvoices);
    return { transactions, receivables, payments, invoices, demo: true };
  }

  const [
    { data: transactions, error: te },
    { data: receivables, error: re },
    { data: payments, error: pe },
    { data: invoices, error: ie },
  ] = await Promise.all([
    supabase.from('transactions').select('*').order('transaction_date', { ascending: false }),
    supabase.from('receivables').select('*').order('created_at', { ascending: false }),
    supabase.from('receivable_payments').select('*').order('payment_date', { ascending: false }),
    supabase.from('invoices').select('*').order('issue_date', { ascending: false }),
  ]);

  if (te) throw te;
  if (re) throw re;
  if (pe) throw pe;
  const missingInvoicesTable =
    ie && (ie.code === '42P01' || ie.code === 'PGRST205' || /invoices/i.test(ie.message || ''));
  if (ie && !missingInvoicesTable) throw ie;
  return {
    transactions: transactions || [],
    receivables: receivables || [],
    payments: payments || [],
    invoices: missingInvoicesTable ? [] : invoices || [],
    invoicesReady: !missingInvoicesTable,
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
    .select('user_id, company_id, full_name, username, role, is_superadmin')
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
    .select('user_id, full_name, username, email, role, is_superadmin, created_at')
    .order('created_at');
  if (error) throw error;
  return data || [];
}

export async function getActivityLogs() {
  if (!isSupabaseConfigured) {
    return readStore(STORAGE_KEYS.activityLogs, []);
  }
  const { data, error } = await supabase
    .from('activity_logs')
    .select('id, actor_name, action, entity_type, description, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data || [];
}

async function getCurrentCompanyId() {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sesi login tidak valid. Silakan login ulang.');

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('company_id')
    .eq('user_id', user.id)
    .single();
  if (error) throw error;
  if (!profile?.company_id) {
    throw new Error('Profil akun belum tertaut ke data RJM. Pastikan migrasi akun RJM sudah diterapkan.');
  }
  return profile.company_id;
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
    recordLocalActivity('insert', 'transaksi', `Menambahkan transaksi: ${created.description}`);
    return created;
  }

  const { error } = await supabase
    .from('transactions')
    .insert({ ...cleanPayload, company_id: await getCurrentCompanyId() });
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
    const updated = next.find((t) => t.id === id);
    if (updated) recordLocalActivity('update', 'transaksi', `Mengubah transaksi: ${updated.description}`);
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
    const deleted = transactions.find((t) => t.id === id);
    if (deleted) recordLocalActivity('delete', 'transaksi', `Menghapus transaksi: ${deleted.description}`);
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
    recordLocalActivity('insert', 'piutang', `Menambahkan piutang: ${created.customer_name}`);
    return created;
  }

  const { error } = await supabase
    .from('receivables')
    .insert({ ...cleanPayload, company_id: await getCurrentCompanyId() });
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
    recordLocalActivity('update', 'piutang', `Mengubah piutang: ${target.customer_name}`);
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
    const deleted = receivables.find((r) => r.id === id);
    if (deleted) recordLocalActivity('delete', 'piutang', `Menghapus piutang: ${deleted.customer_name}`);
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
    recordLocalActivity('insert', 'pembayaran', `Mencatat pembayaran piutang: ${target.customer_name}`);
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

async function requestTeamMembers(method, payload) {
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) throw new Error('Sesi Admin tidak ditemukan. Silakan login ulang.');
  return callApi('/api/team-members', {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(payload),
  });
}

export async function addTeamMember({ full_name, email, password }) {
  if (isSupabaseConfigured) {
    return requestTeamMembers('POST', { full_name, email, password });
  }
  const cleanName = String(full_name || '').trim();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!cleanName || !normalizedEmail || !password || password.length < 8) {
    throw new Error('Lengkapi nama, email valid, dan password minimal 8 karakter.');
  }
  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    normalizedEmail.endsWith('@rjm.local')
  ) {
    throw new Error('Masukkan email Karyawan yang valid.');
  }
  if (users.some((u) => (u.email || '').toLowerCase() === normalizedEmail)) {
    throw new Error('Email sudah terdaftar pada tim.');
  }
  const currentUser = getLocalSessionUser();
  if (currentUser?.role !== 'admin') {
    throw new Error('Hanya Admin yang dapat membuat akun Karyawan.');
  }
  const created = {
    user_id: createId('u'),
    full_name: cleanName,
    email: normalizedEmail,
    password,
    role: 'staff',
    company_id: currentUser?.company_id || 'rjm-local',
    company_name: 'CV Rizky Jaya Mandiri',
    created_at: new Date().toISOString(),
  };
  writeStore(STORAGE_KEYS.users, [...users, created]);
  recordLocalActivity('insert', 'akses', `Menambahkan akun: ${created.full_name}`);
  return sanitizeUser(created);
}

export async function removeTeamMember(userId) {
  if (isSupabaseConfigured) {
    return requestTeamMembers('DELETE', { user_id: userId });
  }
  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const current = getLocalSessionUser();
  if (current?.role !== 'admin') {
    throw new Error('Hanya Admin yang dapat menghapus anggota.');
  }
  if (current?.user_id === userId) {
    throw new Error('Tidak dapat menghapus akun yang sedang login.');
  }
  const deleted = users.find((u) => u.user_id === userId);
  if (!deleted || deleted.is_superadmin) {
    throw new Error('Akun Superadmin tidak dapat dihapus oleh Admin.');
  }
  writeStore(
    STORAGE_KEYS.users,
    users.filter((u) => u.user_id !== userId)
  );
  if (deleted) recordLocalActivity('delete', 'akses', `Menghapus akun: ${deleted.full_name}`);
}

export async function updateTeamMemberPassword(userId, password) {
  if (String(password || '').length < 8) {
    throw new Error('Password baru minimal 8 karakter.');
  }
  if (isSupabaseConfigured) {
    return requestTeamMembers('PATCH', {
      action: 'reset-password',
      user_id: userId,
      password,
    });
  }

  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const current = getLocalSessionUser();
  const target = users.find((user) => user.user_id === userId);
  if (current?.role !== 'admin') throw new Error('Hanya Admin yang dapat mengubah password.');
  if (!target || target.user_id === current.user_id) {
    throw new Error('Password hanya dapat diubah untuk akun pengguna lain.');
  }
  if (target.is_superadmin && !current.is_superadmin) {
    throw new Error('Akun Superadmin dilindungi dan hanya dapat dikelola oleh Superadmin.');
  }
  writeStore(
    STORAGE_KEYS.users,
    users.map((user) => (user.user_id === userId ? { ...user, password } : user))
  );
  recordLocalActivity('update', 'akses', `Password akun ${target.full_name || 'Karyawan'} diperbarui`);
}

export async function updateTeamMemberRole(userId, role) {
  if (!['admin', 'staff'].includes(role)) {
    throw new Error('Role yang diminta tidak valid.');
  }
  if (isSupabaseConfigured) {
    return requestTeamMembers('PATCH', {
      action: 'set-role',
      user_id: userId,
      role,
    });
  }

  const users = readStore(STORAGE_KEYS.users, () => seedUsers);
  const current = getLocalSessionUser();
  const target = users.find((user) => user.user_id === userId);
  if (current?.role !== 'admin') throw new Error('Hanya Admin yang dapat mengubah role.');
  if (!target || target.user_id === current.user_id) {
    throw new Error('Role hanya dapat diubah untuk akun pengguna lain.');
  }
  if (target.is_superadmin && !current.is_superadmin) {
    throw new Error('Akun Superadmin dilindungi dan hanya dapat dikelola oleh Superadmin.');
  }
  writeStore(
    STORAGE_KEYS.users,
    users.map((user) => user.user_id === userId ? { ...user, role } : user)
  );
  recordLocalActivity(
    'update',
    'akses',
    `Role akun ${target.full_name || 'Pengguna'} diubah menjadi ${role === 'admin' ? 'Admin' : 'Karyawan'}`
  );
}

export function computeInvoiceTotals(items = [], discount = 0, taxPercent = 0) {
  const cleanItems = (items || []).map((item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const unit_price = Math.max(0, Number(item.unit_price) || 0);
    return {
      description: String(item.description || '').trim(),
      qty,
      unit: String(item.unit || 'pcs').trim() || 'pcs',
      unit_price,
      subtotal: qty * unit_price,
    };
  });
  const subtotal = cleanItems.reduce((sum, it) => sum + it.subtotal, 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const taxable = Math.max(0, subtotal - safeDiscount);
  const safeTaxPercent = Math.min(100, Math.max(0, Number(taxPercent) || 0));
  const tax_amount = Math.round((taxable * safeTaxPercent) / 100);
  const total_amount = Math.max(0, taxable + tax_amount);
  return {
    items: cleanItems,
    subtotal,
    discount: safeDiscount,
    tax_percent: safeTaxPercent,
    tax_amount,
    total_amount,
  };
}

export function generateNextInvoiceNumber(existingInvoices = []) {
  const ym = today().slice(0, 7).replace('-', '');
  const prefix = `INV-${ym}-`;
  const maxSeq = existingInvoices.reduce((max, inv) => {
    const num = String(inv.invoice_number || '');
    if (!num.startsWith(prefix)) return max;
    const seq = parseInt(num.slice(prefix.length), 10);
    return Number.isFinite(seq) && seq > max ? seq : max;
  }, 0);
  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export async function saveInvoice(payload) {
  const totals = computeInvoiceTotals(payload.items, payload.discount, payload.tax_percent);
  if (!totals.items.length || totals.items.some((i) => !i.description)) {
    throw new Error('Minimal harus ada 1 item dengan deskripsi.');
  }
  const cleanPayload = {
    invoice_number: String(payload.invoice_number || '').trim(),
    customer_name: String(payload.customer_name || '').trim(),
    customer_phone: String(payload.customer_phone || '').trim(),
    customer_address: String(payload.customer_address || '').trim(),
    issue_date: payload.issue_date || today(),
    due_date: payload.due_date || null,
    ...totals,
    status: payload.status || 'draft',
    notes: String(payload.notes || '').trim(),
    receivable_id: payload.receivable_id || null,
  };
  if (!cleanPayload.invoice_number || !cleanPayload.customer_name) {
    throw new Error('Nomor invoice dan nama pelanggan wajib diisi.');
  }

  if (!isSupabaseConfigured) {
    const invoices = readStore(STORAGE_KEYS.invoices, createSeedInvoices);
    if (invoices.some((inv) => inv.invoice_number === cleanPayload.invoice_number)) {
      throw new Error('Nomor invoice sudah digunakan.');
    }
    const created = {
      id: createId('inv'),
      ...cleanPayload,
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.invoices, [created, ...invoices]);
    recordLocalActivity('insert', 'invoice', `Membuat invoice ${created.invoice_number} untuk ${created.customer_name}`);
    return created;
  }

  const { error } = await supabase
    .from('invoices')
    .insert({ ...cleanPayload, company_id: await getCurrentCompanyId() });
  if (error) throw error;
}

export async function updateInvoice(id, payload) {
  const totals = computeInvoiceTotals(payload.items, payload.discount, payload.tax_percent);
  if (!totals.items.length || totals.items.some((i) => !i.description)) {
    throw new Error('Minimal harus ada 1 item dengan deskripsi.');
  }
  const cleanPayload = {
    invoice_number: String(payload.invoice_number || '').trim(),
    customer_name: String(payload.customer_name || '').trim(),
    customer_phone: String(payload.customer_phone || '').trim(),
    customer_address: String(payload.customer_address || '').trim(),
    issue_date: payload.issue_date || today(),
    due_date: payload.due_date || null,
    ...totals,
    status: payload.status || 'draft',
    notes: String(payload.notes || '').trim(),
  };

  if (!isSupabaseConfigured) {
    const invoices = readStore(STORAGE_KEYS.invoices, createSeedInvoices);
    if (invoices.some((inv) => inv.id !== id && inv.invoice_number === cleanPayload.invoice_number)) {
      throw new Error('Nomor invoice sudah digunakan.');
    }
    const updatedInvoices = invoices.map((inv) => (inv.id === id ? { ...inv, ...cleanPayload } : inv));
    writeStore(
      STORAGE_KEYS.invoices,
      updatedInvoices
    );
    const updated = updatedInvoices.find((inv) => inv.id === id);
    if (updated) recordLocalActivity('update', 'invoice', `Mengubah invoice ${updated.invoice_number}`);
    return;
  }

  const { error } = await supabase.from('invoices').update(cleanPayload).eq('id', id);
  if (error) throw error;
}

export async function updateInvoiceStatus(id, status) {
  if (!['draft', 'sent', 'paid', 'cancelled'].includes(status)) {
    throw new Error('Status invoice tidak valid.');
  }
  if (!isSupabaseConfigured) {
    const invoices = readStore(STORAGE_KEYS.invoices, createSeedInvoices);
    const updatedInvoices = invoices.map((inv) => (inv.id === id ? { ...inv, status } : inv));
    writeStore(
      STORAGE_KEYS.invoices,
      updatedInvoices
    );
    const updated = updatedInvoices.find((inv) => inv.id === id);
    if (updated) recordLocalActivity('update', 'invoice', `Mengubah status invoice ${updated.invoice_number}`);
    return;
  }
  const { error } = await supabase.from('invoices').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function deleteInvoice(id) {
  if (!isSupabaseConfigured) {
    const invoices = readStore(STORAGE_KEYS.invoices, createSeedInvoices);
    writeStore(
      STORAGE_KEYS.invoices,
      invoices.filter((inv) => inv.id !== id)
    );
    const deleted = invoices.find((inv) => inv.id === id);
    if (deleted) recordLocalActivity('delete', 'invoice', `Menghapus invoice ${deleted.invoice_number}`);
    return;
  }
  const { error } = await supabase.from('invoices').delete().eq('id', id);
  if (error) throw error;
}

export async function convertInvoiceToReceivable(invoice) {
  if (!invoice || Number(invoice.total_amount) <= 0) {
    throw new Error('Total invoice harus lebih dari nol untuk dijadikan piutang.');
  }
  if (invoice.receivable_id) {
    throw new Error('Invoice ini sudah terhubung ke data piutang.');
  }

  const description = `Invoice ${invoice.invoice_number} (${invoice.items?.length || 0} item)`;

  if (!isSupabaseConfigured) {
    const receivables = readStore(STORAGE_KEYS.receivables, createSeedReceivables);
    const createdReceivable = {
      id: createId('rcv'),
      customer_name: invoice.customer_name,
      description,
      total_amount: Number(invoice.total_amount),
      paid_amount: 0,
      due_date: invoice.due_date || null,
      status: 'unpaid',
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.receivables, [createdReceivable, ...receivables]);

    const invoices = readStore(STORAGE_KEYS.invoices, createSeedInvoices);
    writeStore(
      STORAGE_KEYS.invoices,
      invoices.map((inv) =>
        inv.id === invoice.id
          ? {
              ...inv,
              receivable_id: createdReceivable.id,
              status: inv.status === 'draft' ? 'sent' : inv.status,
            }
          : inv
      )
    );
    recordLocalActivity('insert', 'piutang', `Membuat piutang dari invoice ${invoice.invoice_number}`);
    return createdReceivable;
  }

  const { data: createdRcv, error: re } = await supabase
    .from('receivables')
    .insert({
      company_id: await getCurrentCompanyId(),
      customer_name: invoice.customer_name,
      description,
      total_amount: Number(invoice.total_amount),
      paid_amount: 0,
      due_date: invoice.due_date || null,
      status: 'unpaid',
    })
    .select()
    .single();
  if (re) throw re;

  const { error: ie } = await supabase
    .from('invoices')
    .update({
      receivable_id: createdRcv.id,
      status: invoice.status === 'draft' ? 'sent' : invoice.status,
    })
    .eq('id', invoice.id);
  if (ie) throw ie;
  return createdRcv;
}

export function resetDemoData() {
  if (isSupabaseConfigured) return;
  writeStore(STORAGE_KEYS.transactions, createSeedTransactions());
  writeStore(STORAGE_KEYS.receivables, createSeedReceivables());
  writeStore(STORAGE_KEYS.payments, createSeedPayments());
  writeStore(STORAGE_KEYS.invoices, createSeedInvoices());
}
