const nf = new Intl.NumberFormat('en-IN');
export const inr = (n) => '₹' + nf.format(Math.round(Number(n) || 0));

export const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
    : '—';

export const vehicleMeta = (v) => [v.year, v.fuelType, v.transmission].filter(Boolean).join(' • ');

export const statusLabel = { live: 'Live', sold: 'Sold', unsold: 'Unsold', expired: 'Expired', closed: 'Closed' };
