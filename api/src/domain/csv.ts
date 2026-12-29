export type CsvCell = string | number | boolean | null | undefined;

/**
 * CSV que o Excel em português abre com dois cliques: BOM, ponto e vírgula, CRLF. Texto que começa como fórmula ganha um
 * apóstrofo na frente, para o cadastro de alguém não executar nada na máquina de quem abre a planilha.
 */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  const line = (cells: CsvCell[]) => cells.map(cell).join(';');
  return `\uFEFF${[header, ...rows].map(line).join('\r\n')}\r\n`;
}

function cell(value: CsvCell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'number') return String(value).replace('.', ',');
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
