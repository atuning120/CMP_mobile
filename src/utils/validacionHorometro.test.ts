import { leerHorometro, mascaraHorometro, revisarHorometroFinal } from './validacionHorometro';

// Simula teclear carácter por carácter, como llegan los onChangeText del TextInput
const teclear = (teclas: string) => [...teclas].reduce((valor, tecla) => mascaraHorometro(valor + tecla, valor), '');

describe('mascaraHorometro', () => {
  it.each([
    ['1', '1'],
    ['1234', '1.234'],
    ['12345', '12.345'],
    ['12345,', '12.345,'],
    ['12345,7', '12.345,7'],
    ['123456,7', '123.456,7'],
  ])('al teclear %s muestra %s', (teclas, esperado) => {
    expect(teclear(teclas)).toBe(esperado);
  });

  it('toma un punto tecleado al final como coma decimal', () => {
    expect(teclear('12345.7')).toBe('12.345,7');
  });

  it('deja un solo decimal y una sola coma', () => {
    expect(teclear('12,75')).toBe('12,7');
    expect(teclear('12,,7')).toBe('12,7');
    expect(teclear('12,7.')).toBe('12,7');
  });

  it('no deja pasar de 6 dígitos enteros', () => {
    expect(teclear('1234567')).toBe('123.456');
  });

  it('antepone el cero si se empieza por la coma y quita ceros a la izquierda', () => {
    expect(teclear(',5')).toBe('0,5');
    expect(teclear('0012')).toBe('12');
  });

  it('reagrupa los miles al borrar', () => {
    expect(mascaraHorometro('1.23', '1.234')).toBe('123');
    expect(mascaraHorometro('12.345', '12.345,')).toBe('12.345');
    expect(mascaraHorometro('', '1')).toBe('');
  });
});

describe('leerHorometro', () => {
  it('convierte el texto con formato chileno al número que va al Backend', () => {
    expect(leerHorometro('123.456,7')).toBe(123456.7);
    expect(leerHorometro('12.345,')).toBe(12345);
    expect(leerHorometro('0,5')).toBe(0.5);
    expect(leerHorometro('')).toBeNaN();
  });
});

describe('revisarHorometroFinal con texto formateado', () => {
  it('compara con el inicial usando el valor numérico', () => {
    const inicio = '2026-12-09T08:00:00Z';
    const ahora = new Date('2026-12-09T16:00:00Z');
    expect(revisarHorometroFinal('12.000,0', 12345.7, inicio, ahora)).toEqual({ tipo: 'menor', minimo: 12345.7 });
    expect(revisarHorometroFinal('12.353,2', 12345.7, inicio, ahora)).toMatchObject({ tipo: 'ok', excesivo: false });
    expect(revisarHorometroFinal('', 12345.7, inicio, ahora)).toEqual({ tipo: 'vacio' });
  });
});
