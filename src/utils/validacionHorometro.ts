// Holgura sobre el tiempo transcurrido del turno: el horómetro redondea y el reloj del teléfono puede
// diferir unos minutos del de la máquina
export const MARGEN_HORAS = 0.5;

export type RevisionHorometro =
  | { tipo: 'vacio' }
  | { tipo: 'menor'; minimo: number }
  // excesivo: marca más horas de uso que las transcurridas desde el inicio del turno, lo que casi
  // siempre es un error de tipeo (p. ej. 12450 en vez de 1245.0) que inflaría las horas a pagar.
  // bajo: marca menos horas de uso que las que la máquina estuvo operando según los estados del turno (el motor
  // tuvo que estar encendido): un error de tipeo o estados que no se actualizaron
  | { tipo: 'ok'; horasUso: number; horasTurno: number; horasEfectivas: number; excesivo: boolean; bajo: boolean };

/**
 * Revisa el horómetro final que escribió el operador contra el inicial, la duración del turno y las horas efectivas
 * (en estados productivos). Que marque menos que la duración no basta para advertir: en demoras y mantenciones el
 * motor puede estar apagado.
 */
export const revisarHorometroFinal = (
  texto: string,
  horometroInicial: number,
  fechaInicio: string,
  ahora: Date,
  horasEfectivas = 0,
): RevisionHorometro => {
  const final = leerHorometro(texto);
  if (isNaN(final)) return { tipo: 'vacio' };
  if (final < horometroInicial) return { tipo: 'menor', minimo: horometroInicial };
  const horasUso = final - horometroInicial;
  const horasTurno = Math.max(0, (ahora.getTime() - new Date(fechaInicio).getTime()) / 3_600_000);
  return {
    tipo: 'ok',
    horasUso,
    horasTurno,
    horasEfectivas,
    excesivo: horasUso > horasTurno + MARGEN_HORAS,
    bajo: horasUso < horasEfectivas - MARGEN_HORAS,
  };
};

// 1234.5 → "1.234,5" (formato chileno, siempre con un decimal como el horómetro)
export const formatearHorometro = (valor: number) =>
  valor.toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// El horómetro de cabina tiene 6 dígitos enteros
const MAX_DIGITOS_ENTEROS = 6;

/**
 * Máscara del campo de horómetro mientras se escribe: punto de miles y coma decimal, un decimal como máximo
 * ("1234567,25" no entra; "123456,75" → "123.456,7"). Recibe también el valor anterior porque el punto es ambiguo:
 * un punto recién tecleado al final se toma como coma decimal (en varios teclados numéricos de Android es la única
 * tecla decimal); cualquier otro punto es separador de miles y se recalcula.
 * Si el texto pasa del máximo de dígitos devuelve el valor anterior, para que la tecla no tenga efecto.
 */
export const mascaraHorometro = (nuevo: string, anterior: string): string => {
  let texto = nuevo;
  if (!texto.includes(',') && texto.endsWith('.') && texto.length > anterior.length) {
    texto = `${texto.slice(0, -1)},`;
  }
  const coma = texto.indexOf(',');
  const conDecimal = coma !== -1;
  const entero = (conDecimal ? texto.slice(0, coma) : texto).replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  const decimal = conDecimal ? texto.slice(coma + 1).replace(/\D/g, '').slice(0, 1) : '';
  if (entero.length > MAX_DIGITOS_ENTEROS) return anterior;
  if (entero === '' && !conDecimal) return '';
  const enteroConMiles = (entero || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return conDecimal ? `${enteroConMiles},${decimal}` : enteroConMiles;
};

// "12.345,7" → 12345.7 (NaN si está vacío). Es el número que va al Backend
export const leerHorometro = (texto: string): number => {
  const normalizado = texto.replace(/\./g, '').replace(',', '.');
  return normalizado === '' ? NaN : parseFloat(normalizado);
};
