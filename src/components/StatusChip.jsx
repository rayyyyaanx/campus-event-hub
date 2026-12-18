export default function StatusChip({ tone = 'closed', children }) {
  return <span className={`chip chip--${tone}`}>{children}</span>;
}
