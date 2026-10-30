"use client";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Modal, Btn, inputCls, Chip } from "./ui";
import { Search, Equal } from "lucide-react";

interface Fila { id: number; nombre: string; torre: string; apartamento: string; coeficiente: string }

/** Edita el coeficiente de copropiedad (%) de cada unidad. La suma debe ser 100. */
export default function CoeficientesModal({ acento, onClose, onGuardado }: { acento: string; onClose: () => void; onGuardado: () => void }) {
  const [filas, setFilas] = useState<Fila[]>([]);
  const [q, setQ] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    supabase.from("residentes").select("id,nombre,torre,apartamento,coeficiente").neq("torre", "Torre 1").order("torre").order("apartamento").then(({ data }) => {
      const ord = (data ?? []).sort((a: any, b: any) => a.torre.localeCompare(b.torre) || a.apartamento.localeCompare(b.apartamento, "es", { numeric: true }));
      setFilas(ord.map((r: any) => ({ id: r.id, nombre: r.nombre, torre: r.torre, apartamento: r.apartamento, coeficiente: r.coeficiente == null ? "" : String(Number(r.coeficiente)) })));
      setCargando(false);
    });
  }, []);

  const suma = useMemo(() => filas.reduce((a, f) => a + (parseFloat(f.coeficiente.replace(",", ".")) || 0), 0), [filas]);
  const vacios = filas.filter(f => f.coeficiente.trim() === "").length;
  const ok = Math.abs(suma - 100) < 0.01 && vacios === 0;
  const visibles = filas.filter(f => !q || `${f.torre} ${f.apartamento} ${f.nombre}`.toLowerCase().includes(q.toLowerCase()));

  function iguales() {
    const n = filas.length; if (!n) return;
    const base = Math.floor((100 / n) * 1e6) / 1e6;
    const resto = Math.round((100 - base * n) * 1e6) / 1e6;
    setFilas(filas.map((f, i) => ({ ...f, coeficiente: String(i === 0 ? Math.round((base + resto) * 1e6) / 1e6 : base) })));
  }
  function cambiar(id: number, v: string) { setFilas(p => p.map(f => (f.id === id ? { ...f, coeficiente: v.replace(/[^0-9.,]/g, "") } : f))); }

  async function guardar() {
    if (!ok && !confirm(`La suma es ${suma.toFixed(4)}% (debería ser 100%)${vacios ? ` y hay ${vacios} unidades sin coeficiente` : ""}. ¿Guardar de todas formas?`)) return;
    setGuardando(true);
    const items = filas.map(f => ({ id: f.id, coeficiente: f.coeficiente.trim() === "" ? "" : String(parseFloat(f.coeficiente.replace(",", "."))) }));
    const { error } = await supabase.rpc("admin_set_coeficientes", { p_items: items });
    setGuardando(false);
    if (error) { alert("No se pudo guardar: " + error.message); return; }
    onGuardado(); onClose();
  }

  return (
    <Modal titulo="Coeficientes de copropiedad" onClose={onClose} ancho="max-w-3xl"
      pie={<><Btn onClick={onClose}>Cancelar</Btn><Btn variante="primario" acento={acento} onClick={guardar} cargando={guardando}>Guardar coeficientes</Btn></>}>
      <p className="text-sm text-slate-600 leading-snug mb-4">El coeficiente es el porcentaje de la copropiedad que representa cada unidad (está en la escritura y el reglamento de propiedad horizontal). El voto de cada unidad pesa según este valor. <b>La suma debe dar 100%.</b></p>
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[12rem]"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar torre, apartamento o nombre" className={`${inputCls} pl-9`} /></div>
        <Btn onClick={iguales} chico><Equal size={14} /> Repartir en partes iguales</Btn>
        <Chip color={ok ? "#10b981" : "#f59e0b"}>Suma: {suma.toLocaleString("es-CO", { maximumFractionDigits: 4 })}%</Chip>
        {vacios > 0 && <Chip color="#ef4444">{vacios} sin valor</Chip>}
      </div>
      {cargando ? <p className="text-sm text-slate-500 py-8 text-center">Cargando…</p> : (
        <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-[46vh] overflow-y-auto">
          {visibles.map(f => (
            <div key={f.id} className="flex items-center gap-3 px-3 py-2">
              <span className="w-24 shrink-0 text-sm font-extrabold text-slate-700">T{f.torre.slice(-1)}-{f.apartamento}</span>
              <span className="flex-1 min-w-0 truncate text-sm text-slate-500">{f.nombre}</span>
              <div className="relative w-32 shrink-0"><input inputMode="decimal" value={f.coeficiente} onChange={e => cambiar(f.id, e.target.value)} placeholder="0.000000" className={`${inputCls} h-9 text-right pr-7 tabular-nums`} /><span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">%</span></div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}