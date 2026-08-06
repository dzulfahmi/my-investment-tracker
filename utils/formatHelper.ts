export const formatCurrency = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(val);

export const formatPercent = (val: number) => val.toFixed(1) + '%';
export const formatNumber = (val: number) => new Intl.NumberFormat('id-ID').format(val);