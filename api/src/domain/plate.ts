/** Placa antiga (ABC1234) e Mercosul (ABC1D23), sem traço e em maiúsculas. Senão, null. */
export function normalizePlate(value: string): string | null {
  const plate = value.toUpperCase().replace(/[^0-9A-Z]/g, '');
  return /^[A-Z]{3}\d[0-9A-Z]\d{2}$/.test(plate) ? plate : null;
}
