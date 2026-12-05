import { calcularValorDeudaHoy } from "./utils";

// ─────────────────────────────────────────────────────────────────────────────
// CARTERA POR CONCEPTO / POR TORRE
// Lógica pura (sin React ni Supabase) para poder probarla de forma aislada.
//
// MISMO CRITERIO QUE "ESTADO DE CARTERA": solo se cuentan las obligaciones causadas
// hasta el último día del mes elegido y su saldo sale de `calcularValorDeudaHoy`
// (la fuente de verdad de la sección Deudores). Por eso el total de estos dos
// reportes coincide, peso por peso, con el de Estado de Cartera.
// ─────────────────────────────────────────────────────────────────────────────

/** Torres que se incluyen en los reportes de cartera (igual que Estado de Cartera). */
export const TORRES_CARTERA = ["Torre 5", "Torre 6", "Torre 7", "Torre 8"];

const sinAcentos = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

/**
 * Los nombres de concepto guardados en `deudas_residentes` traen el mes y el año
 * ("ADMINISTRACIÓN (ABRIL 2025)"), prefijos ("ANTICIPO - ", "SALDO ", "RETROACTIVO "),
 * notas ("(DIFERENCIA TARIFA 2026)") y errores de digitación ("BIICLETA"). Para poder
 * sumar se agrupan en categorías por palabras clave (el orden de las reglas importa).
 */
export function categoriaConcepto(nombre: string | null | undefined, esInteres = false): string {
  const t = sinAcentos(String(nombre ?? ""));
  if (esInteres || /INTERES/.test(t)) return "Intereses de mora";
  if (/MULTA|INASISTENCIA|SANCION/.test(t)) return "Multas y sanciones";
  if (/POLIZA/.test(t)) return "Póliza zonas comunes";
  if (/ABOGADO|EXTRAORDINARI|CUOTA EXTRA/.test(t)) return "Cuotas extraordinarias";
  if (/ALQUILER|ALQULER|SALON|BBQ/.test(t)) return "Alquiler de zonas comunes";
  if (/ARRIENDO/.test(t)) return "Arriendo de tienda";
  if (/VISITANTE/.test(t)) return "Parqueadero de visitantes";
  if (/BICI|BIICLETA/.test(t)) return "Parqueadero de bicicletas";
  if (/MOTO/.test(t)) return "Parqueadero de motos";
  if (/CARRO/.test(t)) return "Parqueadero de carros";
  if (/PARQUEADERO|PARQUEDERO|PRQUEADERO|PARUEADERO/.test(t)) return "Otros parqueaderos";
  if (/ADMINISTRACION/.test(t)) return "Administración";
  return "Otros conceptos";
}

export interface FilaConcepto {
  concepto: string;
  obligaciones: number;               // cantidad de obligaciones con saldo
  unidades: number;                   // unidades distintas que lo deben
  saldo: number;
  porTorre: Record<string, number>;   // saldo de este concepto en cada torre
}

export interface FilaTorre {
  torre: string;
  unidadesTotales: number;            // residentes registrados en la torre
  unidadesEnMora: number;
  obligaciones: number;
  saldo: number;
  porConcepto: Record<string, number>;
}

/** Una obligación pendiente de una unidad, tal como se llama en la deuda (incluye el mes). */
export interface LineaDeuda { concepto: string; saldo: number }

export interface UnidadDeuda {
  residenteId: number;
  torre: string;
  apartamento: string;
  nombre: string;
  lineas: LineaDeuda[];               // detalle de lo que debe, del más antiguo al más reciente
  saldo: number;                      // saldo total de la unidad
}

export interface TorreDetalle {
  torre: string;
  unidades: UnidadDeuda[];            // solo las que deben, por número de apartamento
  saldo: number;
}

export interface CarteraAgrupada {
  total: number;
  obligaciones: number;
  unidadesEnMora: number;
  unidadesTotales: number;
  porConcepto: FilaConcepto[];        // de mayor a menor saldo
  porTorre: FilaTorre[];              // en el orden de TORRES_CARTERA (incluye torres sin deuda)
  detalle: TorreDetalle[];            // por torre (5, 6, 7, 8) y por apartamento, con el detalle de cada deuda
}

/**
 * @param deudas  filas de `deudas_residentes` con `causaciones_globales(mes_causado, tipo_cobro, concepto_nombre)`
 * @param residentes  filas de `residentes`
 * @param ultimoDiaCorte  "YYYY-MM-DD": solo cuenta lo causado hasta esa fecha
 */
export function construirCartera(deudas: any[], residentes: any[], ultimoDiaCorte: string): CarteraAgrupada {
  const resPorId = new Map<number, any>();
  residentes.forEach((r) => { if (TORRES_CARTERA.includes(r.torre)) resPorId.set(r.id, r); });

  const conceptos = new Map<string, { obligaciones: number; unidades: Set<number>; saldo: number; porTorre: Record<string, number> }>();
  const torres = new Map<string, { unidades: Set<number>; obligaciones: number; saldo: number; porConcepto: Record<string, number> }>();
  TORRES_CARTERA.forEach((t) => torres.set(t, { unidades: new Set(), obligaciones: 0, saldo: 0, porConcepto: {} }));
  const unidadesEnMora = new Set<number>();
  // Detalle por unidad: residente → (nombre de la obligación → { orden, saldo })
  const detallePorUnidad = new Map<number, Map<string, { orden: string; saldo: number }>>();
  let total = 0;
  let obligaciones = 0;

  deudas.forEach((d) => {
    const res = resPorId.get(d.residente_id);
    if (!res) return;

    // Aún no causada a la fecha de corte (mismo criterio que Estado de Cartera)
    const mesCausado = d.causaciones_globales?.mes_causado;
    const fechaPertenece = mesCausado ? `${mesCausado}-01` : d.fecha_vencimiento;
    if (fechaPertenece && fechaPertenece > ultimoDiaCorte) return;

    const saldo = calcularValorDeudaHoy(d);
    if (!(saldo > 0)) return;

    const concepto = categoriaConcepto(d.concepto_nombre || d.causaciones_globales?.concepto_nombre, !!d.es_interes);

    const c = conceptos.get(concepto) ?? { obligaciones: 0, unidades: new Set<number>(), saldo: 0, porTorre: {} };
    c.obligaciones += 1; c.saldo += saldo; c.unidades.add(res.id);
    c.porTorre[res.torre] = (c.porTorre[res.torre] || 0) + saldo;
    conceptos.set(concepto, c);

    const t = torres.get(res.torre)!;
    t.obligaciones += 1; t.saldo += saldo; t.unidades.add(res.id);
    t.porConcepto[concepto] = (t.porConcepto[concepto] || 0) + saldo;

    const nombreDeuda = String(d.concepto_nombre || d.causaciones_globales?.concepto_nombre || "Sin concepto").trim();
    const lineasUnidad = detallePorUnidad.get(res.id) ?? new Map<string, { orden: string; saldo: number }>();
    const previa = lineasUnidad.get(nombreDeuda);
    lineasUnidad.set(nombreDeuda, { orden: previa?.orden ?? String(fechaPertenece || ""), saldo: (previa?.saldo || 0) + saldo });
    detallePorUnidad.set(res.id, lineasUnidad);

    unidadesEnMora.add(res.id);
    total += saldo;
    obligaciones += 1;
  });

  const unidadesPorTorre: Record<string, number> = {};
  resPorId.forEach((r) => { unidadesPorTorre[r.torre] = (unidadesPorTorre[r.torre] || 0) + 1; });

  const porNumero = (a: string, b: string) => String(a).localeCompare(String(b), "es", { numeric: true });
  const detalle: TorreDetalle[] = TORRES_CARTERA.map((torre) => {
    const unidades: UnidadDeuda[] = [];
    detallePorUnidad.forEach((lineasMap, residenteId) => {
      const res = resPorId.get(residenteId);
      if (!res || res.torre !== torre) return;
      const lineas = [...lineasMap.entries()]
        .sort((a, b) => a[1].orden.localeCompare(b[1].orden) || porNumero(a[0], b[0]))
        .map(([concepto, v]) => ({ concepto, saldo: v.saldo }));
      unidades.push({
        residenteId, torre, apartamento: String(res.apartamento ?? ""), nombre: String(res.nombre ?? "").trim(),
        lineas, saldo: lineas.reduce((acc, l) => acc + l.saldo, 0),
      });
    });
    unidades.sort((a, b) => porNumero(a.apartamento, b.apartamento));
    return { torre, unidades, saldo: unidades.reduce((acc, u) => acc + u.saldo, 0) };
  });

  return {
    total,
    obligaciones,
    unidadesEnMora: unidadesEnMora.size,
    unidadesTotales: resPorId.size,
    detalle,
    porConcepto: [...conceptos.entries()]
      .map(([concepto, c]) => ({ concepto, obligaciones: c.obligaciones, unidades: c.unidades.size, saldo: c.saldo, porTorre: c.porTorre }))
      .sort((a, b) => b.saldo - a.saldo),
    porTorre: TORRES_CARTERA.map((torre) => {
      const t = torres.get(torre)!;
      return {
        torre, unidadesTotales: unidadesPorTorre[torre] || 0, unidadesEnMora: t.unidades.size,
        obligaciones: t.obligaciones, saldo: t.saldo, porConcepto: t.porConcepto,
      };
    }),
  };
}