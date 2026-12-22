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

/**
 * SOLO VISUAL — no modifica saldo_pendiente, total_abonado ni ninguna tabla.
 *
 * Decide si una deuda debe MOSTRARSE en las pantallas de consulta (listado
 * de Deudores, Estado de Cuenta, Portal del residente). Una deuda de un mes
 * FUTURO respecto a hoy (típicamente un anticipo, tenga o no abonos) se
 * oculta en esas pantallas hasta el día 1 del mes al que corresponde; a
 * partir de esa fecha se muestra normalmente, con o sin abonos.
 *
 * Las deudas del mes actual o de meses ya vencidos siempre son visibles.
 *
 * Esta función NO se usa en Cuenta de Cobro ni en Ingresos: ahí se sigue
 * viendo y cobrando el anticipo igual que hoy, para poder terminarlo de
 * pagar antes de que llegue su mes.
 */
export function esVisibleEnConsulta(deuda: any): boolean {
  if (!deuda?.fecha_vencimiento) return true;
  const mesDeuda = String(deuda.fecha_vencimiento).substring(0, 7);
  return mesDeuda <= mesColStr();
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
/**
 * Determina la tarifa vigente HOY para una obligacion con tarifa diferenciada
 * (m1 = pronto pago / m2 = tarifa tardia), a partir de un periodo "YYYY-MM".
 */
function tarifaVigentePorPeriodo(m1: number, m2: number, periodo: string, m3 = m2, corte1 = 10, corte2 = 31): number {
  const [yC, mC] = periodo.split("-").map(Number);
  const hoy = hoyCol();
  const dia = hoy.getDate();
  const mesAct = hoy.getMonth() + 1;
  const anioAct = hoy.getFullYear();

  if (anioAct > yC || (anioAct === yC && mesAct > mC)) {
    // Mes ya vencido -> ultimo tramo
    return m3;
  }
  if (anioAct === yC && mesAct === mC) {
    // Mes en curso: dia 1-10 -> m1, dia 11+ -> m2
    return dia <= corte1 ? m1 : dia <= corte2 ? m2 : m3;
  }
  // Mes futuro (anticipo pagado antes de que llegue el mes) -> siempre m1
  return m1;
}

/**
 * IMPORTANTE — HISTORIAL DEL BUG (ago 2026):
 *
 * La version anterior de esta funcion NO guardaba "cuanto se ha abonado" en
 * un campo propio. En vez de eso, lo RECONSTRUIA cada vez comparando
 * precio_m1 contra saldo_pendiente, asumiendo que ambos siempre se movian
 * juntos en cada operacion. Bastaba con que UN solo punto de la app tocara
 * saldo_pendiente sin tocar precio_m1/m2/m3 en la misma proporcion (p. ej.
 * al revertir/eliminar un recibo en HistorialRecibos.tsx) para que la
 * reconstruccion quedara mal para siempre en esa obligacion, e inflara el
 * saldo mostrado exactamente en el valor del recargo (m2 - m1).
 *
 * La correccion es usar `total_abonado`: un campo que SOLO se incrementa al
 * registrar un pago y SOLO se decrementa al revertirlo. Nunca se reconstruye,
 * asi que no puede desincronizarse. El saldo de hoy es simplemente:
 *
 *     saldoHoy = max(tarifaVigenteHoy - total_abonado, 0)
 *
 * Requiere la columna `total_abonado` en `deudas_residentes` (ver migracion
 * `supabase_migracion_total_abonado.sql`). Si la columna aun no existe o no
 * fue seleccionada en el `.select(...)`, `total_abonado` llega undefined y
 * se trata como 0 — por eso es indispensable correr la migracion (que hace
 * backfill desde el historial real de `pagos`) ANTES de desplegar este
 * cambio de codigo.
 */
export function calcularValorDeudaHoy(deuda: any) {
  if (Number(deuda.saldo_pendiente) <= 0) {
    return Number(deuda.saldo_pendiente) || 0;
  }

  const totalAbonado = Number(deuda.total_abonado) || 0;

  // Anticipo o cargo sin causacion global: aplicar logica m1/m2 por fecha si tiene precio_m1/m2
  if (!deuda.causaciones_globales) {
    const m1b = Number(deuda.precio_m1 || 0);
    const m2b = Number(deuda.precio_m2 || 0);
    // Si tiene precios diferenciados (anticipo), aplicar logica por fecha
    if (m1b > 0 && m2b > 0 && m1b !== m2b && deuda.fecha_vencimiento) {
      const tarifa = tarifaVigentePorPeriodo(m1b, m2b, deuda.fecha_vencimiento.substring(0, 7), Number(deuda.precio_m3 ?? m2b), deuda.corte1 ?? 10, deuda.corte2 ?? 31);
      return Math.max(tarifa - totalAbonado, 0);
    }
    // Cargo manual sin precios diferenciados -> no hay recargo que reconstruir,
    // el saldo_pendiente guardado ya es la verdad.
    return Number(deuda.saldo_pendiente) || 0;
  }

  // OJO: se usa "??" y no "||" porque precio_m1/m2/m3 son la tarifa FIJA del
  // periodo (no cambian con los pagos); un valor legitimo de 0 no deberia
  // reemplazarse por monto_original.
  const m1 = Number(deuda.precio_m1 ?? deuda.monto_original ?? 0);
  const m2 = Number(deuda.precio_m2 ?? m1);
  // m3 se mantiene por compatibilidad pero apunta a m2 en la nueva logica
  const m3 = Number(deuda.precio_m3 ?? m2);

  const modo = deuda.causaciones_globales.tipo_cobro || 'NORMAL';

  let precioTarifa = m1;
  if (modo === 'M1') {
    precioTarifa = m1;
  } else if (modo === 'M2') {
    precioTarifa = m2;
  } else if (modo === 'M3') {
    precioTarifa = m3;
  } else {
    precioTarifa = tarifaVigentePorPeriodo(m1, m2, deuda.causaciones_globales.mes_causado, m3, deuda.corte1 ?? 10, deuda.corte2 ?? 31);
  }

  return Math.max(precioTarifa - totalAbonado, 0);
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

/* ── Nombre del conjunto para la marca (login, header, sidebar) ─────────── */

/** Quita el sufijo legal "PH" / "P.H." del nombre: "… Flores PH" -> "… Flores". */
export function nombreVisible(nombre?: string): string {
  return (nombre || "").replace(/\s+P\.?\s?H\.?\s*$/i, "").trim();
}

/** Versión corta para espacios reducidos: quita "Agrupación Residencial",
 *  "Conjunto Residencial", etc. -> "El Parque de las Flores". */
export function nombreCorto(nombre?: string): string {
  const limpio = nombreVisible(nombre);
  const corto = limpio.replace(/^(agrupaci[oó]n|conjunto|edificio|urbanizaci[oó]n|condominio)\s+(residencial\s+)?/i, "").trim();
  return corto || limpio;
}

/** Parte el nombre en dos líneas: ["Agrupación Residencial", "El Parque de las Flores"].
 *  Si no tiene un prefijo reconocible devuelve una sola línea. */
export function partirNombre(nombre?: string): string[] {
  const limpio = nombreVisible(nombre);
  const m = limpio.match(/^((?:agrupaci[oó]n|conjunto|edificio|urbanizaci[oó]n|condominio)\s+residencial|agrupaci[oó]n|conjunto|edificio|urbanizaci[oó]n|condominio)\s+(.+)$/i);
  return m ? [m[1], m[2]] : [limpio];
}