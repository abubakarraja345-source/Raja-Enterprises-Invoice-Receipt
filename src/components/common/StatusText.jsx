export default function StatusText({ status, className = '' }) {
  const colorClass =
    status === 'Paid'
      ? 'text-[#183C30] font-semibold'
      : status === 'Partially Paid'
      ? 'text-[#9A5B13] font-semibold'
      : 'text-[#A12A22] font-semibold';

  return <span className={`${colorClass} ${className}`}>{status || 'Unpaid'}</span>;
}
