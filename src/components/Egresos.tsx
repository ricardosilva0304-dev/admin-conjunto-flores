"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { fechaColStr, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Plus, Search, Trash2, Printer,
  Loader2, X, Receipt,
  Calendar, Trash, ListPlus, Building2,
  ChevronDown, ChevronUp, TrendingDown, Filter, RotateCcw,
  Copy, AlertCircle, Wallet, Landmark
} from "lucide-react";
import ComprobanteEgreso from "./ComprobanteEgreso";

const MESES: Record<string, string> = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre"
};

// Convierte el texto plano "CONCEPTO|$VALOR||CONCEPTO2|$VALOR2" guardado en
// egresos.concepto en una lista de {nombre, valor} para el desglose de la tarjeta.
function parsearConceptosEgreso(texto?: string | null): { nombre: string; valor: number }[] {
  if (!texto) return [];
  return texto.split("||").map(linea => {
    const partes = linea.split("|");
    if (partes.length < 2) return null;
    const nombre = partes[0].trim();
    const valor = parseInt(partes[1].replace(/[^\d]/g, ""), 10);
    return nombre ? { nombre, valor: isNaN(valor) ? 0 : valor } : null;
  }).filter(Boolean) as { nombre: string; valor: number }[];
}

// Formatea dígitos crudos ("2169300") como miles ("2.169.300") para mostrar
// mientras el usuario escribe, sin perder el valor numérico real subyacente.
function formatMiles(valorCrudo: string): string {
  const digitos = (valorCrudo || "").replace(/[^\d]/g, "");
  if (!digitos) return "";
  return Number(digitos).toLocaleString("es-CO");
}

export default function Egresos({ role }: { role?: string }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [egresos, setEgresos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroMes, setFiltroMes] = useState("");
  const [egreSeleccionado, setEgreSeleccionado] = useState<any>(null);
  const [procesando, setProcesando] = useState(false);
  const [mesesAbiertos, setMesesAbiertos] = useState<Record<string, boolean>>({});

  const [items, setItems] = useState([{ concepto: "", valor: "" }]);
  const [form, setForm] = useState<any>({
    recibo_n: "", pagado_a: "",
    fecha: fechaColStr(),
    metodo_pago: "Efectivo",
    referencia: ""
  });

  // Validación en línea del formulario — reemplaza los alert() por señales
  // visuales directamente en los campos incompletos.
  const [erroresForm, setErroresForm] = useState<{ pagado_a?: boolean; items?: boolean[] }>({});

  useEffect(() => {
    cargarEgresos();
    const canal = supabase.channel("egresos-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "egresos" }, cargarEgresos)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, []);

  async function cargarEgresos() {
    setLoading(true);
    const { data } = await supabase.from("egresos").select("*").order('fecha', { ascending: false });
    if (data) data.sort((a: any, b: any) => Number(b.recibo_n || 0) - Number(a.recibo_n || 0));
    if (data) {
      setEgresos(data);
      if (data.length > 0) {
        const primerMes = data[0].fecha?.substring(0, 7);
        if (primerMes) setMesesAbiertos({ [primerMes]: true });
      }
    }
    setLoading(false);
  }

  async function sugerirSiguienteEgreso() {
    const { data, error } = await supabase.rpc("siguiente_numero_egreso");
    const siguiente = (!error && data) ? data as string : "1";
    setForm((f: any) => ({ ...f, recibo_n: siguiente }));
  }

  // ── AUTOCOMPLETAR: proveedores y conceptos usados anteriormente ──────────
  const proveedoresUnicos = useMemo(() => {
    return Array.from(new Set(egresos.map(e => e.pagado_a).filter(Boolean))).sort();
  }, [egresos]);

  const conceptosUnicos = useMemo(() => {
    const set = new Set<string>();
    egresos.forEach(e => parsearConceptosEgreso(e.concepto).forEach(c => set.add(c.nombre)));
    return Array.from(set).sort();
  }, [egresos]);

  const agregarItem = () => setItems([...items, { concepto: "", valor: "" }]);
  const duplicarItem = (index: number) => {
    const copia = { ...items[index] };
    const n = [...items];
    n.splice(index + 1, 0, copia);
    setItems(n);
  };
  const eliminarItem = (index: number) => {
    if (items.length > 1) setItems(items.filter((_, i) => i !== index));
  };
  const actualizarItem = (index: number, campo: string, valor: string) => {
    const n = [...items]; (n[index] as any)[campo] = valor; setItems(n);
    if (erroresForm.items?.[index]) {
      setErroresForm(prev => {
        const nuevos = [...(prev.items || [])];
        nuevos[index] = false;
        return { ...prev, items: nuevos };
      });
    }
  };

  const totalGasto = items.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0);
  const conteoItemsValidos = items.filter(i => i.concepto.trim() && Number(i.valor) > 0).length;

  function resetForm() {
    setItems([{ concepto: "", valor: "" }]);
    setForm({ recibo_n: "", pagado_a: "", fecha: fechaColStr(), metodo_pago: "Efectivo", referencia: "" });
    setErroresForm({});
    setShowForm(false);
  }

  async function guardarEgreso(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert("No tienes permiso para registrar egresos.");

    const proveedorInvalido = !form.pagado_a.trim();
    const itemsInvalidos = items.map(i => !i.concepto.trim() || !(Number(i.valor) > 0));
    if (proveedorInvalido || itemsInvalidos.some(Boolean)) {
      setErroresForm({ pagado_a: proveedorInvalido, items: itemsInvalidos });
      return;
    }
    setErroresForm({});

    setProcesando(true);
    const conceptoFinal = items.map(i => `${i.concepto.toUpperCase()}|$${Number(i.valor).toLocaleString('es-CO')}`).join("||");
    const nuevoEgresoObj = {
      recibo_n: form.recibo_n, concepto: conceptoFinal,
      pagado_a: form.pagado_a.toUpperCase(), monto: totalGasto,
      fecha: form.fecha, metodo_pago: form.metodo_pago,
      referencia: form.referencia || null
    };
    const { data, error } = await supabase.from("egresos").insert([nuevoEgresoObj]).select().single();
    if (!error && data) {
      resetForm();
      await cargarEgresos();
      setEgreSeleccionado(data);
    } else { alert(error?.message || "Error al guardar"); }
    setProcesando(false);
  }

  const egresosFiltrados = egresos.filter(e => {
    const term = busqueda.toLowerCase();
    return (e.concepto.toLowerCase().includes(term) || e.pagado_a.toLowerCase().includes(term))
      && (!filtroMes || e.fecha.startsWith(filtroMes));
  });

  const grupoPorMes = useMemo(() => {
    const grupos: Record<string, { egresos: any[]; total: number }> = {};
    egresosFiltrados.forEach(e => {
      const clave = e.fecha?.substring(0, 7) || "0000-00";
      if (!grupos[clave]) grupos[clave] = { egresos: [], total: 0 };
      grupos[clave].egresos.push(e);
      grupos[clave].total += Number(e.monto);
    });
    return grupos;
  }, [egresosFiltrados]);

  const toggleMes = (clave: string) =>
    setMesesAbiertos(prev => ({ ...prev, [clave]: !prev[clave] }));

  const limpiarFiltros = () => { setBusqueda(""); setFiltroMes(""); };
  const hayFiltros = busqueda !== "" || filtroMes !== "";

  const hayErrores = erroresForm.pagado_a || erroresForm.items?.some(Boolean);

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="animate-spin" size={28} style={{ color: hexToRgba(acento, 0.5) }} />
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-24 px-0 font-sans" style={{ ["--accent" as any]: acento }}>

      <datalist id="lista-proveedores">
        {proveedoresUnicos.map(p => <option key={p} value={p} />)}
      </datalist>
      <datalist id="lista-conceptos">
        {conceptosUnicos.map(c => <option key={c} value={c} />)}
      </datalist>

      {/* ── FORMULARIO INLINE ─────────────────────────────────────────── */}
      {showForm ? (
        <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
          {/* Header formulario */}
          <div className="flex items-center justify-between px-4 xs:px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center flex-shrink-0"
                style={{ backgroundColor: hexToRgba(acento, 0.12), borderColor: hexToRgba(acento, 0.3) }}>
                <Receipt size={17} style={{ color: acento }} />
              </div>
              <div className="min-w-0">
                <h3 className="text-slate-900 font-black text-sm sm:text-base uppercase tracking-tight leading-none truncate">
                  Registrar Nuevo Gasto
                </h3>
                <p className="text-slate-500 text-[10px] sm:text-[11px] font-semibold mt-1.5">Completa los datos del egreso</p>
              </div>
            </div>
            <button onClick={resetForm} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-all flex-shrink-0">
              <X size={18} />
            </button>
          </div>

          <div className="p-4 xs:p-5 sm:p-6 space-y-4">

            {/* Banner de validación */}
            {hayErrores && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600">
                <AlertCircle size={15} className="shrink-0" />
                <p className="text-[11px] font-bold">Completa los campos resaltados en rojo para continuar.</p>
              </div>
            )}

            {/* Fila 1: número + fecha + proveedor */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Egreso No.</label>
                <input
                  className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-lg outline-none font-black text-sm focus:bg-white focus:border-[var(--accent)] transition-all tabular-nums"
                  style={{ color: acento }}
                  value={form.recibo_n}
                  onChange={(e) => setForm({ ...form, recibo_n: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Fecha</label>
                <input
                  type="date"
                  className="w-full bg-slate-50 border border-slate-200 px-3 py-2.5 rounded-lg outline-none font-bold text-slate-700 text-sm focus:bg-white focus:border-[var(--accent)] transition-all"
                  value={form.fecha}
                  onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Proveedor / Beneficiario</label>
                <input
                  list="lista-proveedores"
                  className={`w-full bg-slate-50 border px-3 py-2.5 rounded-lg outline-none font-bold uppercase text-slate-900 text-sm focus:bg-white transition-all placeholder:text-slate-400 placeholder:normal-case ${erroresForm.pagado_a ? "border-rose-400 ring-2 ring-rose-100" : "border-slate-200 focus:border-[var(--accent)]"}`}
                  placeholder="EJ: EMPRESA DE VIGILANCIA"
                  value={form.pagado_a}
                  onChange={(e) => { setForm({ ...form, pagado_a: e.target.value }); if (erroresForm.pagado_a) setErroresForm(prev => ({ ...prev, pagado_a: false })); }}
                />
              </div>
            </div>

            {/* Método de pago */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Método de Pago</label>
              <div className="flex gap-2 flex-wrap">
                {["Transferencia", "Efectivo"].map((metodo) => (
                  <button
                    key={metodo}
                    type="button"
                    onClick={() => setForm({ ...form, metodo_pago: metodo, referencia: "" })}
                    className={`px-4 py-2 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all border flex items-center gap-1.5 ${form.metodo_pago === metodo
                      ? "text-white border-transparent shadow"
                      : "bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300 hover:text-slate-700"
                      }`}
                    style={form.metodo_pago === metodo ? { backgroundColor: acento } : undefined}
                  >
                    {metodo === "Transferencia" ? <Landmark size={12} /> : <Wallet size={12} />}
                    {metodo}
                  </button>
                ))}
                {form.metodo_pago === "Transferencia" && (
                  <input
                    className="flex-1 min-w-[160px] bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg outline-none font-bold text-slate-700 text-sm focus:bg-white focus:border-[var(--accent)] transition-all"
                    placeholder="Nº Referencia / Soporte"
                    value={form.referencia}
                    onChange={(e) => setForm({ ...form, referencia: e.target.value })}
                  />
                )}
              </div>
            </div>

            {/* Desglose */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Receipt size={10} /> Desglose de Gastos
                </label>
                {conteoItemsValidos > 0 && (
                  <span className="text-[9.5px] font-black uppercase tracking-widest text-slate-300">
                    {conteoItemsValidos} concepto{conteoItemsValidos !== 1 ? "s" : ""}
                  </span>
                )}
              </div>
              {items.map((item, index) => {
                const errorItem = erroresForm.items?.[index];
                return (
                  <div key={index} className="flex gap-2">
                    <input
                      list="lista-conceptos"
                      className={`flex-1 min-w-0 bg-slate-50 border px-3 py-2.5 rounded-lg outline-none font-bold text-sm uppercase text-slate-900 focus:bg-white transition-all placeholder:text-slate-400 placeholder:normal-case ${errorItem ? "border-rose-400 ring-2 ring-rose-100" : "border-slate-200 focus:border-[var(--accent)]"}`}
                      placeholder="Descripción del concepto"
                      value={item.concepto}
                      onChange={(e) => actualizarItem(index, 'concepto', e.target.value)}
                    />
                    <div className="relative w-32 flex-shrink-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-sm" style={{ color: acento }}>$</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        className={`w-full bg-slate-50 border py-2.5 pl-7 pr-3 rounded-lg outline-none font-black text-slate-900 focus:bg-white transition-all text-sm tabular-nums ${errorItem ? "border-rose-400 ring-2 ring-rose-100" : "border-slate-200 focus:border-[var(--accent)]"}`}
                        placeholder="0"
                        value={formatMiles(item.valor)}
                        onChange={(e) => actualizarItem(index, 'valor', e.target.value.replace(/[^\d]/g, ""))}
                      />
                    </div>
                    <button
                      onClick={() => duplicarItem(index)}
                      type="button"
                      title="Duplicar línea"
                      className="p-2.5 text-slate-300 hover:bg-[var(--accent)]/10 rounded-lg transition-all border border-transparent hover:border-[var(--accent)]/30 flex-shrink-0"
                      onMouseEnter={ev => (ev.currentTarget.style.color = acento)}
                      onMouseLeave={ev => (ev.currentTarget.style.color = "")}
                    >
                      <Copy size={14} />
                    </button>
                    {items.length > 1 && (
                      <button
                        onClick={() => eliminarItem(index)}
                        type="button"
                        title="Eliminar línea"
                        className="p-2.5 text-rose-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all border border-transparent hover:border-rose-100 flex-shrink-0"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={agregarItem}
                className="w-full py-2.5 border-2 border-dashed border-slate-200 rounded-lg text-[10px] font-black text-slate-400 uppercase tracking-widest hover:border-slate-300 hover:text-slate-600 transition-all flex items-center justify-center gap-2"
              >
                <ListPlus size={13} /> Añadir línea
              </button>
            </div>
          </div>

          {/* Footer con total y acciones */}
          <div className="px-4 xs:px-5 sm:px-6 py-4 sm:py-5 bg-slate-50 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Total Egreso</p>
              <p className="text-2xl font-black tabular-nums" style={{ color: acento }}>
                ${totalGasto.toLocaleString('es-CO')}
              </p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <button
                onClick={guardarEgreso}
                disabled={procesando || totalGasto === 0}
                className="flex-1 sm:flex-none text-slate-900 px-6 py-3 rounded-lg font-black text-[11px] uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-30 flex items-center justify-center gap-2 hover:opacity-90"
                style={{ backgroundColor: acento }}
              >
                {procesando ? <Loader2 className="animate-spin" size={15} /> : "Procesar"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-3 bg-white border border-slate-200 text-slate-500 font-bold rounded-lg text-[11px] uppercase tracking-widest hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* ── BARRA DE CONTROLES (cuando formulario está oculto) ── */
        <section className="bg-[#111114] rounded-lg border border-slate-800 shadow-sm">
          <div className="p-4 xs:p-5 sm:p-6">
            {/* Encabezado */}
            <div className="flex items-center justify-between gap-3 mb-5 sm:mb-6">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: hexToRgba(acento, 0.15), borderColor: hexToRgba(acento, 0.3) }}>
                  <TrendingDown size={17} style={{ color: acento }} />
                </div>
                <div className="min-w-0">
                  <h2 className="text-white font-black text-base sm:text-lg tracking-tight uppercase leading-none truncate">Centro de Egresos</h2>
                  <p className="text-slate-400 text-[10px] sm:text-[11px] font-semibold mt-1.5">Gastos y proveedores de la propiedad horizontal</p>
                </div>
              </div>
              {hayFiltros && (
                <button
                  onClick={limpiarFiltros}
                  className="hidden sm:flex items-center gap-1.5 border px-3 py-1.5 rounded-lg flex-shrink-0 text-[10px] font-black text-slate-300 hover:text-rose-400 uppercase tracking-widest transition-all"
                  style={{ backgroundColor: "rgba(255,255,255,0.05)", borderColor: "rgba(255,255,255,0.1)" }}
                >
                  <RotateCcw size={11} /> Limpiar
                </button>
              )}
            </div>

            {/* Fila superior: búsqueda + botón */}
            <div className="flex gap-2 items-center">
              <div className="relative flex-1 group">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-[var(--accent)] transition-colors" size={15} />
                <input
                  placeholder="Buscar beneficiario o concepto..."
                  value={busqueda}
                  className="w-full bg-white/5 border border-white/10 pl-10 pr-4 py-2.5 sm:py-3 rounded-lg outline-none font-semibold text-white text-sm placeholder:text-slate-500 placeholder:font-normal focus:bg-white/10 focus:border-[var(--accent)] focus:ring-2 transition-all"
                  style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </div>
              <button
                onClick={() => { setShowForm(true); sugerirSiguienteEgreso(); }}
                className="flex-shrink-0 text-slate-900 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg font-black text-[10px] uppercase tracking-wider transition-all shadow-md active:scale-95 flex items-center gap-1.5 hover:opacity-90"
                style={{ backgroundColor: acento }}
              >
                <Plus size={14} />
                <span className="hidden sm:inline">Registrar Gasto</span>
              </button>
            </div>

            {/* Fila inferior: filtro mes + limpiar (móvil) */}
            <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center mt-2.5 sm:mt-3">
              <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
                <Filter size={12} className="text-slate-500 flex-shrink-0" />
                <input
                  type="month"
                  value={filtroMes}
                  className="flex-1 sm:w-44 bg-white/5 border border-white/10 px-3 py-2 rounded-lg font-semibold text-white text-sm outline-none focus:bg-white/10 focus:border-[var(--accent)] transition-all [color-scheme:dark]"
                  onChange={(e) => setFiltroMes(e.target.value)}
                />
                {hayFiltros && (
                  <button
                    onClick={limpiarFiltros}
                    className="sm:hidden flex items-center gap-1 px-3 py-2 text-[10px] font-black text-slate-300 hover:text-rose-400 bg-white/5 hover:bg-rose-500/10 rounded-lg transition-all uppercase tracking-wider border border-white/10"
                  >
                    <RotateCcw size={11} /> Limpiar
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── LISTADO AGRUPADO POR MES ──────────────────────────────────── */}
      {Object.keys(grupoPorMes).length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
          <Receipt className="mx-auto text-slate-300 mb-3" size={36} />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
            No hay gastos registrados
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grupoPorMes).map(([clave, grupo]) => {
            const [anio, mesNum] = clave.split("-");
            const mesLabel = `${MESES[mesNum] || mesNum} ${anio}`;
            const abierto = mesesAbiertos[clave] ?? false;
            const esImpar = grupo.egresos.length % 2 === 1;

            return (
              <div key={clave} className="bg-[#111114] border border-slate-800 rounded-lg overflow-hidden shadow-sm">

                {/* Cabecera del mes */}
                <button
                  onClick={() => toggleMes(clave)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.04] transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: acento }} />
                    <div className="text-left">
                      <p className="font-black text-white text-sm sm:text-base uppercase tracking-tight">
                        {mesLabel}
                      </p>
                      <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                        {grupo.egresos.length} {grupo.egresos.length === 1 ? 'egreso' : 'egresos'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-black tabular-nums text-sm sm:text-base" style={{ color: acento }}>
                      -${grupo.total.toLocaleString('es-CO')}
                    </span>
                    {abierto
                      ? <ChevronUp size={15} className="text-slate-400 group-hover:text-slate-200 transition-colors flex-shrink-0" />
                      : <ChevronDown size={15} className="text-slate-400 group-hover:text-slate-200 transition-colors flex-shrink-0" />
                    }
                  </div>
                </button>

                {/* Grid de egresos — tarjetas grandes con desglose completo */}
                {abierto && (
                  <div className="border-t border-slate-800 bg-slate-50 p-3 sm:p-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {grupo.egresos.map((e, idx) => {
                        const items2 = parsearConceptosEgreso(e.concepto);
                        const esTransferencia = e.metodo_pago === "Transferencia";
                        // El último egreso del mes (el más antiguo, primero en registrarse)
                        // ocupa el ancho completo cuando el total del mes es impar, para no
                        // dejar un hueco vacío en la última fila de la grilla de 2 columnas.
                        const esUltimoImpar = esImpar && idx === grupo.egresos.length - 1;

                        return (
                          <div
                            key={e.id}
                            className={`bg-white rounded-lg border border-slate-200 overflow-hidden transition-colors ${esUltimoImpar ? "sm:col-span-2" : ""}`}
                            onMouseEnter={ev => (ev.currentTarget.style.backgroundColor = hexToRgba(acento, 0.035))}
                            onMouseLeave={ev => (ev.currentTarget.style.backgroundColor = "")}
                          >
                            {/* Header de la tarjeta */}
                            <div className="p-3.5 sm:p-4">
                              <div className="flex items-center gap-3">
                                <div
                                  className="w-11 h-11 rounded-lg flex flex-col items-center justify-center flex-shrink-0"
                                  style={{ backgroundColor: hexToRgba(acento, 0.1) }}
                                >
                                  <span className="text-[8px] font-black uppercase tracking-widest leading-none" style={{ color: acento }}>CE</span>
                                  <span className="text-[13px] font-black tabular-nums leading-tight" style={{ color: acento }}>#{e.recibo_n}</span>
                                </div>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1 mb-0.5">
                                    <Building2 size={10} className="text-slate-400 flex-shrink-0" />
                                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider truncate">
                                      {e.pagado_a}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <Calendar size={9} className="text-slate-400 flex-shrink-0" />
                                    <span className="text-[10px] font-semibold text-slate-500">{e.fecha}</span>
                                    <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded-lg uppercase tracking-wide flex items-center gap-1 ${esTransferencia ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-600'}`}>
                                      {esTransferencia ? <Landmark size={9} /> : <Wallet size={9} />} {e.metodo_pago}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                                  <p className="font-black tabular-nums text-base sm:text-lg" style={{ color: acento }}>
                                    -${Number(e.monto).toLocaleString('es-CO')}
                                  </p>
                                  <div className="flex gap-1">
                                    <button
                                      onClick={() => setEgreSeleccionado(e)}
                                      className="p-1.5 text-slate-400 rounded-lg transition-all hover:text-white"
                                      onMouseEnter={ev => (ev.currentTarget.style.backgroundColor = acento)}
                                      onMouseLeave={ev => (ev.currentTarget.style.backgroundColor = "transparent")}
                                      title="Imprimir"
                                    >
                                      <Printer size={13} />
                                    </button>
                                    <button
                                      onClick={async () => {
                                        if (role === 'contador') return alert("No tienes permiso para eliminar egresos.");
                                        if (confirm("¿Eliminar este egreso?")) {
                                          await supabase.from("egresos").delete().eq("id", e.id);
                                          cargarEgresos();
                                        }
                                      }}
                                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                                      title="Eliminar"
                                    >
                                      <Trash size={13} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Desglose de conceptos — una sola columna, minimalista */}
                            <div className="bg-slate-50/60 border-t border-slate-100">
                              <div className="flex items-center justify-between px-3.5 sm:px-4 pt-2.5 pb-1.5">
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Conceptos</p>
                                {items2.length > 0 && (
                                  <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{items2.length} ítem{items2.length !== 1 ? "s" : ""}</p>
                                )}
                              </div>
                              <div className="divide-y divide-slate-100">
                                {items2.length > 0 ? items2.map((c, i) => (
                                  <div key={i} className="flex items-center justify-between gap-3 px-3.5 sm:px-4 py-2.5">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                                      <span className="text-[11.5px] sm:text-[12px] font-black text-slate-900 uppercase truncate">{c.nombre}</span>
                                    </div>
                                    <span className="text-[12px] sm:text-[12.5px] font-black tabular-nums shrink-0 whitespace-nowrap" style={{ color: acento }}>${c.valor.toLocaleString("es-CO")}</span>
                                  </div>
                                )) : (
                                  <div className="px-3.5 sm:px-4 py-3 text-[11px] font-semibold text-slate-400 italic">Sin desglose disponible</div>
                                )}
                              </div>
                              {items2.length > 1 && (
                                <div
                                  className="flex items-center justify-between px-3.5 sm:px-4 py-2.5 border-t"
                                  style={{ borderColor: hexToRgba(acento, 0.15), backgroundColor: hexToRgba(acento, 0.06) }}
                                >
                                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Total egreso</span>
                                  <span className="text-[13px] font-black tabular-nums" style={{ color: acento }}>-${Number(e.monto).toLocaleString('es-CO')}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {abierto && (
                  <div className="flex justify-between items-center px-5 py-3 bg-[#111114] border-t border-slate-800">
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: hexToRgba(acento, 0.8) }}>
                      Total {mesLabel}
                    </span>
                    <span className="font-black tabular-nums text-sm" style={{ color: acento }}>
                      -${grupo.total.toLocaleString('es-CO')}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {egreSeleccionado && (
        <ComprobanteEgreso
          datos={{
            numero: egreSeleccionado.recibo_n,
            fecha: egreSeleccionado.fecha,
            concepto: egreSeleccionado.concepto,
            pagado_a: egreSeleccionado.pagado_a,
            valor: egreSeleccionado.monto,
            metodo: egreSeleccionado.metodo_pago,
            referencia: egreSeleccionado.referencia
          }}
          onClose={() => setEgreSeleccionado(null)}
        />
      )}
    </div>
  );
}