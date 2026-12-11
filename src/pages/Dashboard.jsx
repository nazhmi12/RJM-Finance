import { ArrowDownLeft, ArrowUpRight, Wallet, TrendingUp, Plus, ArrowRight, Drumstick } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import StatCard from '../components/StatCard';
import { rupiah, dateLabel } from '../utils/format';

export default function Dashboard({ transactions, receivables, onAddIncome, onAddExpense, onAddReceivable, setPage }) {
  const income = transactions.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0);
  const expense = transactions.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0);
  const debt = receivables.reduce((s,r)=>s+Number(r.total_amount)-Number(r.paid_amount),0);
  const chart = Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-(6-i));const key=d.toISOString().slice(0,10);return {day:new Intl.DateTimeFormat('id-ID',{weekday:'short'}).format(d),masuk:transactions.filter(t=>t.type==='income'&&t.transaction_date===key).reduce((s,t)=>s+Number(t.amount),0),keluar:transactions.filter(t=>t.type==='expense'&&t.transaction_date===key).reduce((s,t)=>s+Number(t.amount),0)}});
  const recent=[...transactions].sort((a,b)=>b.transaction_date.localeCompare(a.transaction_date)).slice(0,5);
  return <div className="page-content">
    <section className="welcome-banner"><div><span className="eyebrow">RINGKASAN KEUANGAN</span><h2>Keuangan bisnis, lebih <em>terkendali.</em></h2><p>Pantau arus kas dan piutang CV Rizky Jaya Mandiri dalam satu tempat.</p><div className="welcome-actions"><button className="btn btn-white" onClick={onAddIncome}><Plus size={16}/> Catat pemasukan</button><button className="btn btn-outline-white" onClick={()=>setPage('reports')}>Lihat laporan <ArrowRight size={16}/></button></div></div><div className="banner-art"><div className="sun-disc"/><div className="big-chicken">🐓</div><div className="banner-sticker">RJM<br/><b>FINANCE</b></div></div></section>
    <div className="section-heading"><div><h3>Ringkasan keuangan</h3><p>Akumulasi dari seluruh transaksi yang tercatat</p></div><span className="live-pill"><i/> Data terkini</span></div>
    <div className="stats-grid">
      <StatCard title="Total uang masuk" value={rupiah(income)} note="Uang yang sudah diterima" icon={ArrowDownLeft} tone="green"/>
      <StatCard title="Total uang keluar" value={rupiah(expense)} note="Pengeluaran tercatat" icon={ArrowUpRight} tone="red"/>
      <StatCard title="Saldo bersih" value={rupiah(income-expense)} note="Masuk dikurangi keluar" icon={Wallet} tone="orange"/>
      <StatCard title="Sisa piutang" value={rupiah(debt)} note={`${receivables.filter(r=>r.status!=='paid').length} tagihan belum lunas`} icon={TrendingUp} tone="purple"/>
    </div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><div className="panel-heading"><div><h3>Arus kas</h3><p>Aktivitas keuangan 7 hari terakhir</p></div><span className="chart-legend"><span className="legend-emoji" aria-hidden="true">🐓</span> Masuk <span className="legend-emoji" aria-hidden="true">🍗</span> Keluar</span></div>
        <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{top:18,right:14,left:-18,bottom:4}}><defs><linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3a9b70" stopOpacity={.2}/><stop offset="95%" stopColor="#3a9b70" stopOpacity={0}/></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false}/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fontSize:11}}/><YAxis axisLine={false} tickLine={false} tick={{fontSize:10}} tickFormatter={v=>v>=1000000?`${(v/1000000).toFixed(1)}jt`:v>=1000?`${v/1000}k`:v}/><Tooltip formatter={v=>rupiah(v)} contentStyle={TOOLTIP_STYLE} labelStyle={{color:'var(--chart-tooltip-text)'}} cursor={{stroke:'var(--chart-grid)'}}/><Area type="monotone" dataKey="masuk" name="Masuk" stroke="#3a9b70" strokeWidth={2.5} fill="url(#incomeFill)" dot={<ChickenDot emoji="🐓"/>} activeDot={<ChickenDot emoji="🐓" active/>}/><Area type="monotone" dataKey="keluar" name="Keluar" stroke="#e58a54" strokeWidth={2.5} fill="none" dot={<ChickenDot emoji="🍗"/>} activeDot={<ChickenDot emoji="🍗" active/>}/></AreaChart></ResponsiveContainer></div>
      </section>
      <section className="panel quick-panel"><div className="panel-heading"><div><h3>Akses cepat</h3><p>Catat aktivitas keuangan</p></div><div className="quick-icon"><Drumstick size={18}/></div></div>
        <button className="quick-action" onClick={onAddIncome}><span className="quick-symbol green-bg"><ArrowDownLeft/></span><span><b>Uang masuk</b><small>Catat pemasukan baru</small></span><ArrowRight className="quick-arrow"/></button>
        <button className="quick-action" onClick={onAddExpense}><span className="quick-symbol red-bg"><ArrowUpRight/></span><span><b>Uang keluar</b><small>Catat biaya operasional</small></span><ArrowRight className="quick-arrow"/></button>
        <button className="quick-action" onClick={onAddReceivable}><span className="quick-symbol orange-bg"><Wallet/></span><span><b>Tambah piutang</b><small>Catat tagihan pelanggan</small></span><ArrowRight className="quick-arrow"/></button>
      </section>
    </div>
    <section className="panel recent-panel"><div className="panel-heading"><div><h3>Transaksi terbaru</h3><p>Aktivitas keuangan yang baru dicatat</p></div><button className="text-button" onClick={()=>setPage('income')}>Lihat semua <ArrowRight size={15}/></button></div>
      <TransactionRows rows={recent}/>
    </section>
  </div>;
}

const TOOLTIP_STYLE = {
  background: 'var(--chart-tooltip-bg)',
  border: '1px solid var(--chart-tooltip-border)',
  color: 'var(--chart-tooltip-text)',
  borderRadius: 12,
  fontSize: 12,
};

// Chart point drawn as an emoji instead of a plain circle.
function ChickenDot({ cx, cy, emoji, active = false }) {
  if (cx == null || cy == null || Number.isNaN(cx) || Number.isNaN(cy)) return null;
  const size = active ? 24 : 17;
  return (
    <g className="chicken-dot">
      {active && <circle cx={cx} cy={cy} r={15} fill="var(--chart-dot-ring)" opacity={0.9} />}
      <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={size}>
        {emoji}
      </text>
    </g>
  );
}

export function TransactionRows({rows}) {
  if(!rows.length) return <div className="empty-state">Belum ada transaksi yang dicatat.</div>;
  return <div className="transaction-list">{rows.map(t=><div className="transaction-row" key={t.id}><div className={`tx-icon ${t.type}`} >{t.type==='income'?<ArrowDownLeft size={18}/>:<ArrowUpRight size={18}/>}</div><div className="tx-main"><b>{t.description}</b><small>{t.category} · {dateLabel(t.transaction_date)}</small></div><strong className={t.type==='income'?'amount-in':'amount-out'}>{t.type==='income'?'+':'−'}{rupiah(t.amount)}</strong></div>)}</div>;
}
