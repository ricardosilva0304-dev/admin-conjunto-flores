/** Convierte un color HEX ("#10b981") a "rgba(r,g,b,alpha)". Si el valor no es
 *  un hex válido, retorna un gris neutro para no romper el render. */
export function hexToRgba(hex: string, alpha: number): string {
  const limpio = (hex || "").replace("#", "");
  const valido = /^[0-9A-Fa-f]{6}$/.test(limpio) ? limpio : "10b981";
  const r = parseInt(valido.substring(0, 2), 16);
  const g = parseInt(valido.substring(2, 4), 16);
  const b = parseInt(valido.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Formatea una unidad (torre + apartamento) según el formato elegido en
 * Configuración: "guion" -> "Torre 5 - 101" | "junto" -> "5101".
 * `torre` puede ser el nombre completo ("Torre 5") o ya el identificador corto.
 */
export function formatearUnidad(torre: string, apto: string, formato: string = "guion"): string {
  const t = (torre || "").trim();
  const a = (apto || "").trim();
  if (!t && !a) return "";
  if (formato === "junto") {
    const num = t.replace(/[^0-9A-Za-z]/g, "");
    return `${num}${a}`;
  }
  return a ? `${t} - ${a}` : t;
}

/** Retorna un Date con la hora actual en zona Colombia (UTC-5) */
export function hoyCol(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "America/Bogota" }));
}

/** Retorna "YYYY-MM-DD" en hora colombiana */
export function fechaColStr(): string {
  const d = hoyCol();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Retorna "YYYY-MM" en hora colombiana */
export function mesColStr(): string {
  return fechaColStr().slice(0, 7);
}

export function numeroALetras(num: number): string {
  const unidades = (n: number): string =>
    ['CERO', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'][n];

  const decenas = (n: number): string => {
    if (n < 10) return unidades(n);
    if (n === 10) return 'DIEZ';
    if (n <= 20) return ['ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE'][n - 11];
    if (n < 30) return 'VEINTI' + unidades(n % 10);
    const base = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'][Math.floor(n / 10)];
    return base + (n % 10 > 0 ? ' Y ' + unidades(n % 10) : '');
  };

  const centenas = (n: number): string => {
    if (n === 100) return 'CIEN';
    const base = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'][Math.floor(n / 100)];
    return base + (n % 100 > 0 ? ' ' + decenas(n % 100) : '');
  };

  const convertirSeccion = (n: number): string => {
    if (n < 10) return unidades(n);
    if (n < 100) return decenas(n);
    return centenas(n);
  };

  let resultado = '';
  let absoluto = Math.abs(num);

  if (absoluto >= 1000000) {
    const millones = Math.floor(absoluto / 1000000);
    resultado += (millones === 1 ? 'UN MILLON ' : convertirSeccion(millones) + ' MILLONES ');
    absoluto %= 1000000;
  }
  if (absoluto >= 1000) {
    const miles = Math.floor(absoluto / 1000);
    resultado += (miles === 1 ? 'MIL ' : convertirSeccion(miles) + ' MIL ');
    absoluto %= 1000;
  }
  if (absoluto > 0) resultado += convertirSeccion(absoluto);

  return (resultado.trim() || 'CERO') + ' PESOS M/CTE';
}

/**
 * LOGICA DE CALCULO DE PRECIOS
 *
 * Tramos vigentes 2025 en adelante:
 *   Dia  1 - 10  ->  precio_m1  (tarifa puntual)
 *   Dia 11 - 31  ->  precio_m2  (tarifa tardia)
 *   Mes vencido  ->  precio_m2  (siempre tarifa tardia si el mes ya paso)
 *
 * Modos manuales desde Causacion:
 *   M1   -> fuerza tarifa puntual
 *   M2   -> fuerza tarifa tardia
 *   M3   -> reservado / mismo valor que M2 (compatibilidad con datos anteriores)
 *   AUTO -> aplica la logica automatica por fecha
 */
export function calcularValorDeudaHoy(deuda: any) {
  if (Number(deuda.saldo_pendiente) <= 0) {
    return Number(deuda.saldo_pendiente) || 0;
  }

  /*
   * precio_m1, precio_m2 y precio_m3 representan el saldo restante para cada
   * tarifa. Al registrar un abono, Ingresos.tsx descuenta el mismo abono de
   * las tres tarifas. Por eso NO debemos volver a reconstruir "lo pagado"
   * usando m1 - saldo_pendiente: cuando el pago se hace con M2 esa operación
   * puede duplicar la diferencia entre M1 y M2.
   *
   * Ejemplo:
   *   M1 = 146.000, M2 = 156.000
   *   Pago = 146.000 el día 12
   *   -> m1 restante = 0, m2 restante = 10.000
   *   -> el valor a cobrar es 10.000, no 20.000.
   *
   * Con un abono de 80.000 antes del día 11:
   *   -> m1 restante = 66.000, m2 restante = 76.000
   *   -> día 1-10: 66.000
   *   -> día 11+: 76.000
   */

  const saldo = Number(deuda.saldo_pendiente) || 0;

  // Anticipo o cargo sin causación global: las tarifas guardadas también son
  // saldos restantes, así que se aplica la misma lógica de selección.
  if (!deuda.causaciones_globales) {
    const m1 = Number(deuda.precio_m1 ?? saldo ?? 0);
    const m2 = Number(deuda.precio_m2 ?? m1);

    if (!(m1 > 0 || m2 > 0)) return saldo;
    if (m1 === m2 || !deuda.fecha_vencimiento) return m1 > 0 ? m1 : m2;

    const [yC, mC] = deuda.fecha_vencimiento.substring(0, 7).split("-").map(Number);
    const hoy = hoyCol();
    const dia = hoy.getDate();
    const mesAct = hoy.getMonth() + 1;
    const anioAct = hoy.getFullYear();

    if (anioAct > yC || (anioAct === yC && mesAct > mC)) return m2;
    if (anioAct === yC && mesAct === mC) return dia <= 10 ? m1 : m2;
    return m1;
  }

  const m1 = Number(deuda.precio_m1 ?? deuda.monto_original ?? 0);
  const m2 = Number(deuda.precio_m2 ?? m1);
  const m3 = Number(deuda.precio_m3 ?? m2);
  const modo = deuda.causaciones_globales.tipo_cobro || 'NORMAL';

  if (modo === 'M1') return m1;
  if (modo === 'M2') return m2;
  if (modo === 'M3') return m3;

  // AUTOMÁTICO: día 1-10 -> M1; día 11 en adelante -> M2.
  // Si el mes ya venció, se mantiene M2.
  const hoy = hoyCol();
  const dia = hoy.getDate();
  const mesAct = hoy.getMonth() + 1;
  const anioAct = hoy.getFullYear();
  const [yC, mC] = deuda.causaciones_globales.mes_causado.split("-").map(Number);

  if (anioAct > yC || (anioAct === yC && mesAct > mC)) {
    return m2;
  }

  return dia <= 10 ? m1 : m2;
}

/**
 * ── INTERÉS DE MORA (Art. 30, Ley 675 de 2001) ────────────────────────────
 *
 * El interés de mora en propiedad horizontal se liquida por tramos mensuales:
 * cada mes de atraso usa la tasa E.A. vigente ESE mes (certificada por la
 * Superintendencia Financiera o fijada por el conjunto), no la tasa de hoy
 * aplicada a todo el periodo. Es interés SIMPLE (no se capitaliza): siempre
 * se calcula sobre el capital adeudado, nunca sobre interés ya causado.
 *
 * Formula por tramo: capital * (tasaEA / 100 / 365) * dias_del_tramo
 */

export interface TramoInteres {
  mes: string;      // "YYYY-MM"
  dias: number;
  tasaEA: number;
  valor: number;
}

export interface ResultadoInteresMora {
  total: number;              // suma de todos los tramos, redondeado
  tramos: TramoInteres[];     // desglose mes por mes con tasa aplicada
  mesesFaltantes: string[];   // meses en mora para los que NO hay tasa registrada
}

/**
 * Calcula el interés de mora de UNA obligación (deuda) individual, tramo por
 * tramo, entre el día siguiente a su fecha_vencimiento y `hastaFecha` (hoy,
 * por defecto). `tasas` es un mapa "YYYY-MM" -> tasa E.A. (%), construido a
 * partir de la tabla tasas_mora_historico.
 *
 * No recalcula intereses sobre obligaciones que ya SON un cargo de interés
 * (deuda.es_interes === true) — el llamador debe filtrar esas antes de
 * invocar esta función, para no cobrar interés sobre interés.
 */
export function calcularInteresMora(
  deuda: any,
  tasas: Record<string, number>,
  hastaFecha?: Date
): ResultadoInteresMora {
  const vacio: ResultadoInteresMora = { total: 0, tramos: [], mesesFaltantes: [] };

  const capital = calcularValorDeudaHoy(deuda);
  if (!(capital > 0) || !deuda.fecha_vencimiento) return vacio;

  const inicio = new Date(deuda.fecha_vencimiento + "T00:00:00");
  inicio.setDate(inicio.getDate() + 1); // el primer día de mora es el siguiente al vencimiento

  const hoy = hastaFecha || hoyCol();
  hoy.setHours(0, 0, 0, 0);
  if (inicio > hoy) return vacio; // aún no está en mora

  const tramos: TramoInteres[] = [];
  const mesesFaltantes: string[] = [];
  let total = 0;
  let cursor = new Date(inicio);

  while (cursor <= hoy) {
    const anio = cursor.getFullYear();
    const mesIdx = cursor.getMonth();
    const mesKey = `${anio}-${String(mesIdx + 1).padStart(2, "0")}`;
    const finMes = new Date(anio, mesIdx + 1, 0);
    const finTramo = finMes < hoy ? finMes : hoy;
    const dias = Math.floor((finTramo.getTime() - cursor.getTime()) / 86400000) + 1;

    const tasaEA = tasas[mesKey];
    if (tasaEA === undefined) {
      if (!mesesFaltantes.includes(mesKey)) mesesFaltantes.push(mesKey);
    } else {
      const valor = capital * (tasaEA / 100 / 365) * dias;
      total += valor;
      tramos.push({ mes: mesKey, dias, tasaEA, valor: Math.round(valor) });
    }
    cursor = new Date(anio, mesIdx + 1, 1);
  }

  return { total: Math.round(total), tramos, mesesFaltantes };
}

/**
 * Formatea el periodo de la deuda (Ej: FEBRERO 2026)
 */
export function formatPeriodo(deuda: any) {
  // Para intereses de mora, fecha_vencimiento es la fecha en que se generó
  // el cargo (no el mes al que corresponde), así que el periodo real se
  // extrae primero del nombre del concepto, ej: "... (MAYO 2025)".
  const fechaStr = deuda.causaciones_globales?.mes_causado
    || (deuda.es_interes ? periodoDesdeNombreConcepto(deuda.concepto_nombre) : null)
    || deuda.fecha_vencimiento?.substring(0, 7);
  if (!fechaStr) return "CARGO EXTRA";

  const [year, month] = fechaStr.split("-");
  const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
  const mesIndex = parseInt(month) - 1;

  return isNaN(mesIndex) ? "CARGO EXTRA" : `${meses[mesIndex]} ${year}`;
}

const MESES_ORDEN: Record<string, string> = {
  ENERO: "01", FEBRERO: "02", MARZO: "03", ABRIL: "04", MAYO: "05", JUNIO: "06",
  JULIO: "07", AGOSTO: "08", SEPTIEMBRE: "09", OCTUBRE: "10", NOVIEMBRE: "11", DICIEMBRE: "12",
};

/**
 * Extrae el periodo "YYYY-MM" a partir del ÚLTIMO grupo entre paréntesis del
 * nombre del concepto, ej: "INTERÉS DE MORA - ADMINISTRACIÓN (MAYO 2025)"
 * -> "2025-05". Retorna null si el nombre no trae un periodo reconocible.
 */
export function periodoDesdeNombreConcepto(nombre: string): string | null {
  if (!nombre) return null;
  const grupos = [...nombre.matchAll(/\(([^)]+)\)/g)];
  if (!grupos.length) return null;
  const ultimo = grupos[grupos.length - 1][1].trim();
  const m = ultimo.match(/^([A-ZÁÉÍÓÚÑ]+)\s+(\d{4})$/i);
  if (!m) return null;
  const mesNombre = m[1].toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // quita tildes
  const mesNum = MESES_ORDEN[mesNombre];
  return mesNum ? `${m[2]}-${mesNum}` : null;
}

/**
 * Periodo "YYYY-MM" que se usa para ORDENAR una obligación de más reciente a
 * más antigua.
 *
 * Para obligaciones normales, es el mes causado (o el vencimiento). Para
 * intereses de mora, `fecha_vencimiento` NO sirve para esto: siempre guarda
 * la fecha en que se generó el cargo (el día en que se aplicó el interés),
 * no el mes al que corresponde ese interés. Por eso, para intereses, el
 * periodo real se extrae del nombre del concepto, ej:
 * "INTERÉS DE MORA - ADMINISTRACIÓN (MAYO 2025)" -> 2025-05.
 */
export function periodoOrdenDeuda(deuda: any): string {
  if (deuda?.es_interes) {
    const p = periodoDesdeNombreConcepto(deuda.concepto_nombre);
    if (p) return p;
  }
  return deuda?.causaciones_globales?.mes_causado || deuda?.fecha_vencimiento?.substring(0, 7) || "0000-00";
}

/**
 * Corrige un bug histórico al generar intereses de mora, donde el periodo
 * quedaba duplicado al final del nombre porque el concepto original ya lo
 * traía, ej: "ADMINISTRACIÓN (MAYO 2025) (MAYO 2025)". Deja el periodo una
 * sola vez. No afecta nombres que no tengan esa duplicación exacta.
 */
export function limpiarNombreInteresDuplicado(nombre: string): string {
  if (!nombre) return nombre;
  return nombre.replace(/(\([^)]+\))\s*\1$/, "$1");
}