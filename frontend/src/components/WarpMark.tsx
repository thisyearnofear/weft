import atelier from '@/app/confidential/payroll/atelier.module.css';

export function WarpMark() {
  return (
    <svg width="30" height="22" viewBox="0 0 34 26" aria-hidden="true" className={atelier.warpMark}>
      <rect x="0" y="0" width="30" height="3.4" fill="#193ca6" />
      <rect x="0" y="5.6" width="30" height="3.4" fill="#b23818" />
      <rect x="0" y="11.2" width="30" height="3.4" fill="#193ca6" />
      <rect x="0" y="16.8" width="30" height="3.4" fill="#193ca6" />
      <rect x="0" y="22.4" width="30" height="3.4" fill="#b23818" />
      <rect x="3" y="0" width="2.4" height="26" fill="#181c23" opacity=".85" />
      <rect x="15" y="0" width="2.4" height="26" fill="#181c23" opacity=".85" />
      <rect x="27" y="0" width="2.4" height="26" fill="#181c23" opacity=".85" />
    </svg>
  );
}
