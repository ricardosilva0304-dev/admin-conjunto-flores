"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { cargarTarifas, type Tarifa } from "@/lib/tarifas";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const pesos = (n: number) => "$" + Number(n).toLocaleString("es-CO");
const mesTexto = (m: string) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
const campo = "w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-800";
const boton = "h-10 rounded-xl px-4 text-sm font-bold disabled:opacity-40";
interface Fila { unidad: string; concepto: string; pagado: number | null; diferencia: number | null; nota: string | null }

function resumen(t: Tarifa) {
  if (t.corte1 >= 31) return `${pesos(t.monto1)} todo el mes`;
  if (t.corte2 >= 31) return `Días 1 a ${t.corte1}: ${pesos(t.monto1)}. Después: ${pesos(t.monto2)}`;
  return `Días 1 a ${t.corte1}: ${pesos(t.monto1)}. Días ${t.corte1 + 1} a ${t.corte2}: ${pesos(t.monto2)}. Después: ${pesos(t.monto3)}`;
}

export default function TarifasAnuales({ soloLectura }: { soloLectura: boolean }) {
  const [conceptos, setConceptos] = useState<{ id: number; nombre: string }[]>([]);
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  const [concepto, setConcepto] = useState("");
  const [desde, setDesde] = useState(`${new Date().getFullYear() + 1}-01`);
  const [cantidad, setCantidad] = useState(2);
  const [montos, setMontos] = useState(["", "", ""]);
  const [cortes, setCortes] = useState(["10", "20"]);
  const [ocupado, setOcupado] = useState(false);
  const [vista, setVista] = useState<{ tarifa: Tarifa; filas: Fila[] } | null>(null);
  const [limite, setLimite] = useState("");

  const cargar = async () => {
    try {
      const { data, error } = await supabase.from("conceptos_pago").select("id, nombre").order("nombre");
      if (error) throw error;
      setConceptos(data || []);
      setTarifas(await cargarTarifas());
    } catch (e) { alert((e as Error).message); }
  };
  useEffect(() => { cargar(); }, []);

  async function guardar() {
    const v = montos.slice(0, cantidad).map(Number);
    const c1 = cantidad === 1 ? 31 : Number(cortes[0]);
    const c2 = cantidad === 3 ? Number(cortes[1]) : 31;
    if (!concepto || !/^\d{4}-\d{2}$/.test(desde)) return alert("Elige el concepto y el mes desde el que rige.");
    if (v.some(x => !Number.isFinite(x) || x <= 0)) return alert("Escribe todos los valores, mayores que cero.");
    if (cantidad > 1 && !(Number.isInteger(c1) && c1 >= 1 && c1 <= 30)) return alert("El primer día de corte debe estar entre 1 y 30.");
    if (cantidad === 3 && !(Number.isInteger(c2) && c2 > c1 && c2 <= 30)) return alert("El segundo corte debe ser mayor que el primero y máximo 30.");
    const fila = { concepto_id: Number(concepto), desde_mes: desde, monto1: v[0], monto2: v[1] ?? v[0], monto3: v[2] ?? v[1] ?? v[0], corte1: c1, corte2: c2 };
    const existe = tarifas.some(t => t.concepto_id === fila.concepto_id && t.desde_mes === desde);
    if (!confirm(`${existe ? "Ya hay una tarifa desde ese mes y se reemplazará.\n" : ""}¿Guardar la tarifa desde ${mesTexto(desde)}?`)) return;
    setOcupado(true);
    const { error } = await supabase.from("tarifas_vigencia").upsert(fila, { onConflict: "concepto_id,desde_mes" });
    setOcupado(false);
    if (error) return alert("No se guardó: " + error.message);
    setMontos(["", "", ""]); setVista(null);
    await cargar();
  }

  async function ajustar(tarifa: Tarifa, aplicar: boolean) {
    if (aplicar && !limite) return alert("Elige la fecha límite para pagar la diferencia.");
    if (aplicar && !confirm("Se crearán los cobros por diferencia que ves en la lista. ¿Continuar?")) return;
    setOcupado(true);
    const { data, error } = await supabase.rpc("ajustar_tarifa", { p_tarifa: tarifa.id, p_fecha_limite: limite || null, p_aplicar: aplicar });
    setOcupado(false);
    if (error) return alert(error.message);
    if (aplicar) { setVista(null); return alert("Cobros de diferencia creados."); }
    setVista({ tarifa, filas: (data as Fila[]) || [] });
  }

  const nombre = (id: number) => conceptos.find(c => c.id === id)?.nombre ?? "";
  const porCobrar = vista?.filas.filter(f => Number(f.diferencia) > 0) ?? [];

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 text-slate-800">
      <h3 className="text-base font-black">Tarifas por año</h3>
      <p className="mt-1 max-w-2xl text-sm text-slate-500">
        Registra aquí lo aprobado en la asamblea. La causación y los anticipos usan la tarifa del mes que se cobra. El valor escrito en el concepto queda reemplazado por esta tarifa.
      </p>
      {!soloLectura && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-bold">Concepto
            <select className={campo} value={concepto} onChange={e => setConcepto(e.target.value)}>
              <option value="">Elegir</option>
              {conceptos.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="text-xs font-bold">Rige desde
            <input type="month" className={campo} value={desde} onChange={e => setDesde(e.target.value)} />
          </label>
          <label className="text-xs font-bold">Valores en el mes
            <select className={campo} value={cantidad} onChange={e => setCantidad(Number(e.target.value))}>
              <option value={1}>Un solo valor</option><option value={2}>Dos, según el día</option><option value={3}>Tres, según el día</option>
            </select>
          </label>
          {Array.from({ length: cantidad }, (_, i) => (
            <div key={i} className="flex gap-2">
              <label className="flex-1 text-xs font-bold">Valor {cantidad > 1 ? i + 1 : ""}
                <input type="number" min="0" className={campo} value={montos[i]} onChange={e => setMontos(montos.map((m, j) => j === i ? e.target.value : m))} />
              </label>
              {i < cantidad - 1 && (
                <label className="w-24 text-xs font-bold">Hasta el día
                  <input type="number" min="1" max="30" className={campo} value={cortes[i]} onChange={e => setCortes(cortes.map((m, j) => j === i ? e.target.value : m))} />
                </label>
              )}
            </div>
          ))}
          <button onClick={guardar} disabled={ocupado} className={`${boton} bg-slate-900 text-white sm:col-span-3`}>Guardar tarifa</button>
        </div>
      )}
      <ul className="mt-4 divide-y divide-slate-100">
        {tarifas.map(t => (
          <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <span className="font-black">{nombre(t.concepto_id)}</span>
            <span className="text-slate-500">desde {mesTexto(t.desde_mes)}</span>
            <span className="flex-1">{resumen(t)}</span>
            {!soloLectura && tarifas.some(x => x.concepto_id === t.concepto_id && x.desde_mes < t.desde_mes) && (
              <button onClick={() => ajustar(t, false)} disabled={ocupado} className={`${boton} border border-slate-300`}>Ver diferencias</button>
            )}
          </li>
        ))}
      </ul>
      {vista && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <p className="text-sm font-black">{nombre(vista.tarifa.concepto_id)}: {porCobrar.length} cobros por generar, {pesos(porCobrar.reduce((a, f) => a + Number(f.diferencia), 0))}</p>
          {vista.filas.length === 0 ? <p className="mt-1 text-sm text-slate-500">No hay diferencias en los meses ya causados.</p> : (
            <div className="mt-2 max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead><tr><th>Unidad</th><th>Cargo</th><th>Pagado</th><th>Diferencia</th><th>Nota</th></tr></thead>
                <tbody>{vista.filas.map((f, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="py-1 font-bold">{f.unidad}</td><td>{f.concepto}</td>
                    <td>{f.pagado == null ? "" : pesos(f.pagado)}</td><td>{f.diferencia == null ? "" : pesos(f.diferencia)}</td><td>{f.nota}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {porCobrar.length > 0 && (
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="text-xs font-bold">Fecha límite de la diferencia
                <input type="date" className={campo} value={limite} onChange={e => setLimite(e.target.value)} />
              </label>
              <button onClick={() => ajustar(vista.tarifa, true)} disabled={ocupado} className={`${boton} bg-slate-900 text-white`}>Crear cobros de diferencia</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
