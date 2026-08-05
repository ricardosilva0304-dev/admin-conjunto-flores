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

  // Anticipo o cargo sin causacion global: aplicar logica m1/m2 por fecha si tiene precio_m1/m2
  if (!deuda.causaciones_globales) {
    const m1b = Number(deuda.precio_m1 || 0);
    const m2b = Number(deuda.precio_m2 || 0);
    const saldo = Number(deuda.saldo_pendiente) || 0;
    // Si tiene precios diferenciados (anticipo), aplicar logica por fecha
    if (m1b > 0 && m2b > 0 && m1b !== m2b && deuda.fecha_vencimiento) {
      const [yC, mC] = deuda.fecha_vencimiento.substring(0, 7).split("-").map(Number);
      const hoy = hoyCol();
      const dia = hoy.getDate();
      const mesAct = hoy.getMonth() + 1;
      const anioAct = hoy.getFullYear();
      let tarifa: number;
      if (anioAct > yC || (anioAct === yC && mesAct > mC)) {
        // Mes ya vencido -> tarifa tardia
        tarifa = m2b;
      } else if (anioAct === yC && mesAct === mC) {
        // Mes en curso: dia 1-10 -> m1, dia 11+ -> m2
        tarifa = dia <= 10 ? m1b : m2b;
      } else {
        // Mes futuro (anticipo pagado antes de que llegue el mes) -> siempre m1
        tarifa = m1b;
      }
      // Si hubo un pago parcial (saldo < m1b), calculamos cuanto se ha abonado
      // en total (tomando m1b como base) y lo restamos de la tarifa vigente HOY.
      // Asi, si el abono se hizo dentro del plazo puntual pero ya estamos en
      // fecha de tarifa tardia, el recargo (m2b - m1b) queda reflejado en el
      // saldo, en vez de congelarse en la tarifa puntual.
      if (saldo < m1b) {
        const pagado = m1b - saldo;
        if (tarifa > m1b) {
          return Math.max(tarifa - pagado, 0);
        }
        // Tarifa vigente sigue siendo la puntual: el saldo ya refleja lo que falta.
        return saldo;
      }
      return tarifa;
    }
    // Cargo manual sin precios diferenciados -> devuelve el saldo directo
    return saldo;
  }

  const m1 = Number(deuda.precio_m1 || deuda.monto_original || 0);
  const m2 = Number(deuda.precio_m2 || m1);
  // m3 se mantiene por compatibilidad pero apunta a m2 en la nueva logica
  const m3 = Number(deuda.precio_m3 || m2);

  const saldoPendiente = Number(deuda.saldo_pendiente) || 0;
  const modo = deuda.causaciones_globales.tipo_cobro || 'NORMAL';

  let precioTarifa = m1;

  if (modo === 'M1') {
    precioTarifa = m1;
  } else if (modo === 'M2') {
    precioTarifa = m2;
  } else if (modo === 'M3') {
    precioTarifa = m3;
  } else {
    // AUTOMATICO: dia 1-10 -> m1, dia 11 en adelante -> m2
    const hoy = hoyCol();
    const dia = hoy.getDate();
    const mesAct = hoy.getMonth() + 1;
    const anioAct = hoy.getFullYear();
    const [yC, mC] = deuda.causaciones_globales.mes_causado.split("-").map(Number);

    if (anioAct > yC || (anioAct === yC && mesAct > mC)) {
      // Mes ya vencido -> tarifa tardia
      precioTarifa = m2;
    } else {
      // Mes en curso
      precioTarifa = dia <= 10 ? m1 : m2;
    }
  }

  // Si el residente ya hizo un pago parcial (saldo_pendiente < m1), calculamos
  // cuanto ha abonado en total (tomando m1 como base) y se lo restamos a la
  // tarifa vigente HOY. Asi, si el pago se hizo dentro del plazo puntual pero
  // ya estamos en fecha de tarifa tardia, el recargo (m2 - m1) se refleja en
  // lo que falta por pagar, en vez de quedar "congelado" en la tarifa puntual.
  if (saldoPendiente < m1) {
    const pagado = m1 - saldoPendiente;
    if (precioTarifa > m1) {
      return Math.max(precioTarifa - pagado, 0);
    }
    // Tarifa vigente sigue siendo la puntual: el saldo pendiente ya refleja
    // correctamente lo que falta.
    return saldoPendiente;
  }

  // Sin pago parcial: aplicar la tarifa correspondiente al día de hoy
  return precioTarifa;
}

/**
 * Version "a fecha" (histórica) de la lógica m1/m2 de calcularValorDeudaHoy.
 *
 * calcularValorDeudaHoy siempre evalúa la tarifa vigente contra la fecha de HOY,
 * y además parte del saldo_pendiente actual en la base de datos — un valor que
 * se sigue mutando con cada pago futuro. Por eso no sirve para reportes de un
 * mes cerrado: si la deuda se pagó después, saldo_pendiente ya quedó en 0 y
 * "hoy" ya no es el mes del reporte.
 *
 * Esta función, en cambio, calcula la tarifa PLENA (m1 o m2 según corresponda)
 * que estaría vigente en una fecha de corte específica, asumiendo que nada se
 * ha abonado todavía. No toca saldo_pendiente: el llamador debe restarle aparte
 * los pagos reales aplicados a esa deuda con fecha <= fechaCorte (ver Reportes.tsx,
 * reporte "Estado Cartera").
 *
 * @param fechaCorte "YYYY-MM-DD"
 */
export function calcularTarifaAFecha(deuda: any, fechaCorte: string): number {
  const [yC, mC, dC] = fechaCorte.split("-").map(Number);

  // Anticipo o cargo sin causación global
  if (!deuda.causaciones_globales) {
    const m1b = Number(deuda.precio_m1 || 0);
    const m2b = Number(deuda.precio_m2 || 0);
    if (m1b > 0 && m2b > 0 && m1b !== m2b && deuda.fecha_vencimiento) {
      const [yV, mV] = deuda.fecha_vencimiento.substring(0, 7).split("-").map(Number);
      if (yC > yV || (yC === yV && mC > mV)) return m2b; // ya vencido a la fecha de corte
      if (yC === yV && mC === mV) return dC <= 10 ? m1b : m2b; // mismo mes del vencimiento
      return m1b; // fecha de corte es anterior al mes de vencimiento (anticipo)
    }
    // Cargo manual sin precios diferenciados -> valor fijo, no depende de la fecha
    return Number(deuda.monto_original) || m1b || 0;
  }

  const m1 = Number(deuda.precio_m1 || deuda.monto_original || 0);
  const m2 = Number(deuda.precio_m2 || m1);
  const m3 = Number(deuda.precio_m3 || m2);
  const modo = deuda.causaciones_globales.tipo_cobro || 'NORMAL';

  if (modo === 'M1') return m1;
  if (modo === 'M2') return m2;
  if (modo === 'M3') return m3;

  // AUTOMATICO: dia 1-10 -> m1, dia 11 en adelante -> m2, evaluado en fechaCorte
  const [yMc, mMc] = deuda.causaciones_globales.mes_causado.split("-").map(Number);
  if (yC > yMc || (yC === yMc && mC > mMc)) return m2; // mes ya vencido a la fecha de corte
  if (yC === yMc && mC === mMc) return dC <= 10 ? m1 : m2; // mismo mes causado
  return m1; // fecha de corte antes del mes causado (no debería incluirse en el reporte)
}

/**
 * Formatea el periodo de la deuda (Ej: FEBRERO 2026)
 */
export function formatPeriodo(deuda: any) {
  const fechaStr = deuda.causaciones_globales?.mes_causado || deuda.fecha_vencimiento?.substring(0, 7);
  if (!fechaStr) return "CARGO EXTRA";

  const [year, month] = fechaStr.split("-");
  const meses = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
  const mesIndex = parseInt(month) - 1;

  return isNaN(mesIndex) ? "CARGO EXTRA" : `${meses[mesIndex]} ${year}`;
}