"use client";
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { fechaColStr, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Plus, Search, Trash2, Printer,
  Loader2, X, Receipt,
  Trash, ListPlus,
  ChevronDown, ChevronUp, TrendingDown, Filter, RotateCcw,
  Copy, AlertCircle, Wallet, Landmark,
  Pencil, Tag, ArrowUpDown, DollarSign, SlidersHorizontal, StickyNote
} from "lucide-react";
import ComprobanteEgreso from "./ComprobanteEgreso";

const MESES: Record<string, string> = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre"
};

const CATEGORIAS_GASTO = [
  "Administración y nómina",
  "Servicios públicos",
  "Mantenimiento y reparaciones",
  "Aseo y jardinería",
  "Vigilancia y seguridad",
  "Seguros",
  "Insumos y suministros",
  "Honorarios profesionales",
  "Impuestos y tasas",
  "Otros",
];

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
  const [filtroMetodo, setFiltroMetodo] = useState<"TODOS" | "Efectivo" | "Transferencia">("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState("TODAS");
  const [montoMin, setMontoMin] = useState("");
  const [montoMax, setMontoMax] = useState("");
  const [ordenarPor, setOrdenarPor] = useState<"fecha_desc" | "fecha_asc" | "monto_desc" | "monto_asc">("fecha_desc");
  const [egreSeleccionado, setEgreSeleccionado] = useState<any>(null);
  const [procesando, setProcesando] = useState(false);
  const [mesesAbiertos, setMesesAbiertos] = useState<Record<string, boolean>>({});
  const [editandoId, setEditandoId] = useState<number | null>(null);

  const [items, setItems] = useState([{ concepto: "", valor: "" }]);
  const [form, setForm] = useState<any>({
    recibo_n: "", pagado_a: "",
    fecha: fechaColStr(),
    metodo_pago: "Efectivo",
    referencia: "",
    categoria: "",
    notas: "",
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

  // Categorías realmente usadas en los egresos ya guardados (solo aplica si la
  // tabla ya tiene la columna 'categoria'; si no, esta lista queda vacía y el
  // filtro de categoría simplemente no se muestra).
  const categoriasDisponibles = useMemo(() => {
    return Array.from(new Set(egresos.map(e => e.categoria).filter(Boolean))).sort();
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
    setForm({ recibo_n: "", pagado_a: "", fecha: fechaColStr(), metodo_pago: "Efectivo", referencia: "", categoria: "", notas: "" });
    setErroresForm({});
    setEditandoId(null);
    setShowForm(false);
  }

  // Precarga el formulario con los datos de un egreso existente para editarlo.
  function iniciarEdicion(e: any) {
    if (role === 'contador') return alert("No tienes permiso para editar egresos.");
    const parsed = parsearConceptosEgreso(e.concepto);
    setItems(parsed.length > 0 ? parsed.map(p => ({ concepto: p.nombre, valor: String(p.valor) })) : [{ concepto: "", valor: "" }]);
    setForm({
      recibo_n: e.recibo_n || "",
      pagado_a: e.pagado_a || "",
      fecha: e.fecha || fechaColStr(),
      metodo_pago: e.metodo_pago || "Efectivo",
      referencia: e.referencia || "",
      categoria: e.categoria || "",
      notas: e.notas || "",
    });
    setErroresForm({});
    setEditandoId(e.id);
    setShowForm(true);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Guarda (crea o actualiza) un egreso. Si la tabla todavía no tiene las
  // columnas opcionales 'categoria' / 'notas', reintenta sin ese campo en vez
  // de romper el guardado — así el formulario funciona ya mismo, y si más
  // adelante agregan esas columnas en Supabase, empiezan a guardarse solas.
  async function guardarEnBD(payload: Record<string, any>, idAEditar: number | null) {
    let payloadActual = { ...payload };
    const ejecutar = (p: Record<string, any>) =>
      idAEditar
        ? supabase.from("egresos").update(p).eq("id", idAEditar).select().single()
        : supabase.from("egresos").insert([p]).select().single();

    let resultado = await ejecutar(payloadActual);
    while (resultado.error && /column .*does not exist/i.test(resultado.error.message || "")) {
      const match = resultado.error.message.match(/column\s+"?([a-zA-Z_][a-zA-Z0-9_]*)"?/i);
      const columnaFaltante = match?.[1];
      if (!columnaFaltante || !(columnaFaltante in payloadActual)) break;
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { [columnaFaltante]: _omitida, ...resto } = payloadActual;
      payloadActual = resto;
      resultado = await ejecutar(payloadActual);
    }
    return resultado;
  }

  async function guardarEgreso(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert(`No tienes permiso para ${editandoId ? "editar" : "registrar"} egresos.`);

    const proveedorInvalido = !form.pagado_a.trim();
    const itemsInvalidos = items.map(i => !i.concepto.trim() || !(Number(i.valor) > 0));
    if (proveedorInvalido || itemsInvalidos.some(Boolean)) {
      setErroresForm({ pagado_a: proveedorInvalido, items: itemsInvalidos });
      return;
    }
    setErroresForm({});

    setProcesando(true);
    const conceptoFinal = items.map(i => `${i.concepto.toUpperCase()}|$${Number(i.valor).toLocaleString('es-CO')}`).join("||");
    const nuevoEgresoObj: Record<string, any> = {
      recibo_n: form.recibo_n, concepto: conceptoFinal,
      pagado_a: form.pagado_a.toUpperCase(), monto: totalGasto,
      fecha: form.fecha, metodo_pago: form.metodo_pago,
      referencia: form.referencia || null,
    };
    if (form.categoria) nuevoEgresoObj.categoria = form.categoria;
    if (form.notas && form.notas.trim()) nuevoEgresoObj.notas = form.notas.trim();

    const { data, error } = await guardarEnBD(nuevoEgresoObj, editandoId);
    if (!error && data) {
      resetForm();
      await cargarEgresos();
      setEgreSeleccionado(data); // abre el comprobante ya actualizado con los datos editados
    } else { alert(error?.message || "Error al guardar"); }
    setProcesando(false);
  }

  const egresosFiltrados = egresos.filter(e => {
    const term = busqueda.toLowerCase();
    const coincideTexto = e.concepto.toLowerCase().includes(term) || e.pagado_a.toLowerCase().includes(term);
    const coincideMes = !filtroMes || e.fecha.startsWith(filtroMes);
    const coincideMetodo = filtroMetodo === "TODOS" || e.metodo_pago === filtroMetodo;
    const coincideCategoria = filtroCategoria === "TODAS" || e.categoria === filtroCategoria;
    const coincideMin = !montoMin || Number(e.monto) >= Number(montoMin);
    const coincideMax = !montoMax || Number(e.monto) <= Number(montoMax);
    return coincideTexto && coincideMes && coincideMetodo && coincideCategoria && coincideMin && coincideMax;
  });

  const egresosOrdenados = useMemo(() => {
    const arr = [...egresosFiltrados];
    arr.sort((a, b) => {
      if (ordenarPor === "monto_desc") return Number(b.monto) - Number(a.monto);
      if (ordenarPor === "monto_asc") return Number(a.monto) - Number(b.monto);
      if (ordenarPor === "fecha_asc") return String(a.fecha).localeCompare(String(b.fecha)) || Number(a.recibo_n || 0) - Number(b.recibo_n || 0);
      return String(b.fecha).localeCompare(String(a.fecha)) || Number(b.recibo_n || 0) - Number(a.recibo_n || 0);
    });
    return arr;
  }, [egresosFiltrados, ordenarPor]);

  const grupoPorMes = useMemo(() => {
    const grupos: Record<string, { egresos: any[]; total: number }> = {};
    egresosOrdenados.forEach(e => {
      const clave = e.fecha?.substring(0, 7) || "0000-00";
      if (!grupos[clave]) grupos[clave] = { egresos: [], total: 0 };
      grupos[clave].egresos.push(e);
      grupos[clave].total += Number(e.monto);
    });
    return grupos;
  }, [egresosOrdenados]);

  // Los meses siempre se muestran en orden cronológico descendente,
  // independiente del criterio de orden elegido para los egresos dentro de cada mes.
  const gruposOrdenados = useMemo(
    () => Object.entries(grupoPorMes).sort((a, b) => b[0].localeCompare(a[0])),
    [grupoPorMes]
  );

  const toggleMes = (clave: string) =>
    setMesesAbiertos(prev => ({ ...prev, [clave]: !prev[clave] }));

  const limpiarFiltros = () => {
    setBusqueda(""); setFiltroMes(""); setFiltroMetodo("TODOS");
    setFiltroCategoria("TODAS"); setMontoMin(""); setMontoMax(""); setOrdenarPor("fecha_desc");
  };
  const hayFiltros = busqueda !== "" || filtroMes !== "" || filtroMetodo !== "TODOS" ||
    filtroCategoria !== "TODAS" || montoMin !== "" || montoMax !== "" || ordenarPor !== "fecha_desc";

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
                {editandoId ? <Pencil size={16} style={{ color: acento }} /> : <Receipt size={17} style={{ color: acento }} />}
              </div>
              <div className="min-w-0">
                <h3 className="text-slate-900 font-black text-sm sm:text-base uppercase tracking-tight leading-none truncate">
                  {editandoId ? `Editar Egreso Nº ${form.recibo_n}` : "Registrar Nuevo Gasto"}
                </h3>
                <p className="text-slate-500 text-[10px] sm:text-[11px] font-semibold mt-1.5">
                  {editandoId ? "Los cambios se reflejarán en el comprobante" : "Completa los datos del egreso"}
                </p>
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

            {/* Información adicional — categoría y notas (uso interno / contable) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 sm:p-4 bg-slate-50/70 border border-dashed border-slate-200 rounded-lg">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <Tag size={11} /> Categoría del Gasto <span className="font-semibold normal-case text-slate-400">(opcional)</span>
                </label>
                <div className="relative">
                  <select
                    value={form.categoria}
                    onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                    className="w-full appearance-none bg-white border border-slate-200 pl-3 pr-8 py-2.5 rounded-lg outline-none font-bold text-slate-700 text-sm focus:border-[var(--accent)] transition-all cursor-pointer"
                  >
                    <option value="">Sin categorizar</option>
                    {CATEGORIAS_GASTO.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                  <StickyNote size={11} /> Notas / Observaciones <span className="font-semibold normal-case text-slate-400">(opcional)</span>
                </label>
                <input
                  className="w-full bg-white border border-slate-200 px-3 py-2.5 rounded-lg outline-none font-semibold text-slate-700 text-sm focus:border-[var(--accent)] transition-all placeholder:text-slate-400 placeholder:font-normal"
                  placeholder="Ej: corresponde a la cuota 2 de 3..."
                  value={form.notas}
                  onChange={(e) => setForm({ ...form, notas: e.target.value })}
                />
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
                {procesando ? <Loader2 className="animate-spin" size={15} /> : (editandoId ? "Guardar Cambios" : "Procesar")}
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
        <section className="bg-[#111114] rounded-lg border border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 xs:p-5 sm:p-6">
            {/* Encabezado */}
            <div className="flex items-center justify-between gap-3 mb-5">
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
            </div>

            {/* Búsqueda + botón registrar */}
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
          </div>

          {/* ── FILTROS — tema claro, color de acento ─────────────────── */}
          <div className="bg-white p-4 xs:p-5 sm:p-6 border-t border-slate-800 space-y-4">

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                <SlidersHorizontal size={12} style={{ color: acento }} /> Filtros
              </span>
              {hayFiltros && (
                <button
                  onClick={limpiarFiltros}
                  className="flex items-center gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wide px-2.5 py-1 rounded-lg border transition-all active:scale-95 hover:opacity-80"
                  style={{ color: acento, borderColor: hexToRgba(acento, 0.35), backgroundColor: hexToRgba(acento, 0.08) }}
                >
                  <RotateCcw size={11} /> Limpiar
                </button>
              )}
            </div>

            {/* Método de pago — chips */}
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-0.5">Método de pago</p>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-1 bg-slate-50 rounded-lg p-1.5 sm:p-1 border border-slate-200">
                {([
                  { key: "TODOS", label: "Todos" },
                  { key: "Efectivo", label: "Efectivo" },
                  { key: "Transferencia", label: "Transferencia" },
                ] as const).map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setFiltroMetodo(key)}
                    className="py-2.5 sm:py-2 rounded-lg text-[11px] sm:text-[10px] font-black tracking-wide transition-all leading-tight"
                    style={filtroMetodo === key ? { backgroundColor: acento, color: '#fff' } : { color: '#64748b' }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Más filtros — mes, categoría, orden, rango de valor */}
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 px-0.5">Más filtros</p>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">

                {/* Mes */}
                <div className="relative">
                  <Filter className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                  <input
                    type="month"
                    value={filtroMes}
                    className="w-full bg-slate-50 border border-slate-200 pl-8 pr-3 py-2.5 rounded-lg font-bold text-slate-700 text-[11px] sm:text-xs outline-none focus:bg-white focus:border-[var(--accent)] transition-all"
                    onChange={(e) => setFiltroMes(e.target.value)}
                  />
                </div>

                {/* Categoría — solo aparece si ya hay egresos categorizados */}
                {categoriasDisponibles.length > 0 && (
                  <div className="relative">
                    <select
                      value={filtroCategoria}
                      onChange={(e) => setFiltroCategoria(e.target.value)}
                      className="w-full appearance-none bg-slate-50 border border-slate-200 pl-8 pr-7 py-2.5 rounded-lg text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition-all cursor-pointer truncate"
                    >
                      <option value="TODAS">Todas las categorías</option>
                      {categoriasDisponibles.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <Tag className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                    <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                  </div>
                )}

                {/* Ordenar por */}
                <div className="relative">
                  <select
                    value={ordenarPor}
                    onChange={(e) => setOrdenarPor(e.target.value as any)}
                    className="w-full appearance-none bg-slate-50 border border-slate-200 pl-8 pr-7 py-2.5 rounded-lg text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition-all cursor-pointer truncate"
                  >
                    <option value="fecha_desc">Más reciente</option>
                    <option value="fecha_asc">Más antiguo</option>
                    <option value="monto_desc">Mayor valor</option>
                    <option value="monto_asc">Menor valor</option>
                  </select>
                  <ArrowUpDown className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                </div>

                {/* Rango de valor */}
                <div className="grid grid-cols-2 gap-2 col-span-2 lg:col-span-1">
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                    <input
                      type="number" inputMode="numeric" placeholder="Mínimo"
                      value={montoMin}
                      onChange={(e) => setMontoMin(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-7 pr-2 py-2.5 text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition-all placeholder:text-slate-400 placeholder:font-normal"
                    />
                  </div>
                  <div className="relative">
                    <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={12} />
                    <input
                      type="number" inputMode="numeric" placeholder="Máximo"
                      value={montoMax}
                      onChange={(e) => setMontoMax(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-7 pr-2 py-2.5 text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:border-[var(--accent)] focus:bg-white transition-all placeholder:text-slate-400 placeholder:font-normal"
                    />
                  </div>
                </div>
              </div>
            </div>

            {hayFiltros && (
              <p className="text-[11px] text-slate-500 font-semibold px-0.5 pt-1 border-t border-slate-100">
                {egresosFiltrados.length} resultado{egresosFiltrados.length !== 1 ? "s" : ""}
              </p>
            )}
          </div>
        </section>
      )}

      {/* ── LISTADO AGRUPADO POR MES ──────────────────────────────────── */}
      {gruposOrdenados.length === 0 ? (
        <div className="py-20 text-center border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
          <Receipt className="mx-auto text-slate-300 mb-3" size={36} />
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
            No hay gastos registrados
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {gruposOrdenados.map(([clave, grupo]) => {
            const [anio, mesNum] = clave.split("-");
            const mesLabel = `${MESES[mesNum] || mesNum} ${anio}`;
            const abierto = mesesAbiertos[clave] ?? false;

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

                {/* Lista de egresos — una sola fila por egreso, minimalista, en una sola columna */}
                {abierto && (
                  <div className="border-t border-slate-800 bg-slate-50 p-2.5 sm:p-3 space-y-2">
                    {grupo.egresos.map((e) => {
                      const items2 = parsearConceptosEgreso(e.concepto);
                      const esTransferencia = e.metodo_pago === "Transferencia";

                      return (
                        <div
                          key={e.id}
                          className="bg-white rounded-lg border border-slate-200 overflow-hidden transition-colors grid grid-cols-1 sm:grid-cols-[100px_180px_minmax(0,1fr)_140px]"
                          onMouseEnter={ev => (ev.currentTarget.style.backgroundColor = hexToRgba(acento, 0.03))}
                          onMouseLeave={ev => (ev.currentTarget.style.backgroundColor = "")}
                        >
                          {/* Comprobante + fecha */}
                          <div className="min-w-0 flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-x-3 gap-y-0.5 px-3.5 sm:px-4 py-2.5 sm:py-3 border-b sm:border-b-0 sm:border-r border-slate-100">
                            <span className="text-[11.5px] font-black tabular-nums whitespace-nowrap" style={{ color: acento }}>CE-{e.recibo_n}</span>
                            <span className="text-[10px] font-semibold text-slate-400 whitespace-nowrap">{e.fecha}</span>
                          </div>

                          {/* Proveedor + método */}
                          <div className="min-w-0 flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-x-3 gap-y-1 px-3.5 sm:px-4 py-2.5 sm:py-3 border-b sm:border-b-0 sm:border-r border-slate-100">
                            <span className="min-w-0 max-w-full text-[11.5px] font-black text-slate-900 uppercase truncate">{e.pagado_a}</span>
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wide flex items-center gap-1 shrink-0 ${esTransferencia ? 'bg-blue-50 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                                {esTransferencia ? <Landmark size={9} /> : <Wallet size={9} />} {e.metodo_pago}
                              </span>
                              {e.categoria && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase tracking-wide flex items-center gap-1 shrink-0"
                                  style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                                  <Tag size={9} /> {e.categoria}
                                </span>
                              )}
                              {e.notas && (
                                <span title={e.notas} className="text-slate-300 shrink-0"><StickyNote size={11} /></span>
                              )}
                            </div>
                          </div>

                          {/* Conceptos — lista minimalista en una sola columna, mismo color para nombre y valor */}
                          <div className="min-w-0 px-3.5 sm:px-4 py-2 sm:py-2.5 border-b sm:border-b-0 sm:border-r border-slate-100">
                            {items2.length > 0 ? items2.map((c, i) => (
                              <div key={i} className="flex items-center justify-between gap-3 py-1">
                                <span className="min-w-0 text-[11.5px] italic text-slate-500 truncate">{c.nombre}</span>
                                <span className="text-[11.5px] font-bold text-slate-500 tabular-nums shrink-0 whitespace-nowrap">
                                  ${c.valor.toLocaleString("es-CO")}
                                </span>
                              </div>
                            )) : (
                              <p className="text-[11px] text-slate-400 italic py-1">Sin desglose disponible</p>
                            )}
                          </div>

                          {/* Total + acciones */}
                          <div className="min-w-0 flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 px-3.5 sm:px-4 py-2.5 sm:py-3 bg-slate-50/60 sm:bg-transparent">
                            <span className="text-sm font-black tabular-nums whitespace-nowrap" style={{ color: acento }}>
                              -${Number(e.monto).toLocaleString('es-CO')}
                            </span>
                            <div className="flex gap-1">
                              <button
                                onClick={() => iniciarEdicion(e)}
                                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-all"
                                title="Editar"
                              >
                                <Pencil size={13} />
                              </button>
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
                      );
                    })}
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