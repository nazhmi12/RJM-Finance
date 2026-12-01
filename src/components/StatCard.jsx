export default function StatCard({ title, value, note, icon: Icon, tone, trend }) {
  return <div className="stat-card">
    <div className="stat-top"><span>{title}</span><div className={`stat-icon ${tone}`}><Icon size={19}/></div></div>
    <strong className="stat-value">{value}</strong>
    <div className="stat-note"><span className={trend || ''}>{note}</span></div>
  </div>;
}
