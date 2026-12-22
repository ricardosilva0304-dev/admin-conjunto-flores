import { supabase } from "./supabase";

export interface Tarifa {
  id: number; concepto_id: number; desde_mes: string;
  monto1: number; monto2: number; monto3: number; corte1: number; corte2: number;
}

export async function cargarTarifas(): Promise<Tarifa[]> {
  const { data, error } = await supabase.from("tarifas_vigencia").select("*").order("desde_mes", { ascending: false });
  if (error) throw new Error("No se pudieron cargar las tarifas: " + error.message);
  return data || [];
}

/** Concepto con los valores vigentes para el mes "YYYY-MM". Sin tarifa registrada, queda igual. */
export function conceptoDelMes<T extends { id: number }>(concepto: T, mes: string, tarifas: Tarifa[]) {
  const t = tarifas
    .filter(x => x.concepto_id === concepto.id && x.desde_mes <= mes)
    .sort((a, b) => b.desde_mes.localeCompare(a.desde_mes))[0];
  if (!t) return { ...concepto, corte1: null as number | null, corte2: null as number | null };
  return { ...concepto, monto_1_10: Number(t.monto1), monto_11_20: Number(t.monto2), monto_21_adelante: Number(t.monto3), corte1: t.corte1 as number | null, corte2: t.corte2 as number | null };
}
