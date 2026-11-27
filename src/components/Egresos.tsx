"use client";
import { useState, useEffect, useMemo, type ComponentType, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { fechaColStr, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Plus, Search, Trash2, Printer,
  Loader2, X, Receipt,
  Trash, ListPlus,
  ChevronDown, ChevronUp, TrendingDown, RotateCcw,
  Copy, AlertCircle, Wallet, Landmark,
  Pencil, Tag, ArrowUpDown, DollarSign, SlidersHorizontal, StickyNote,
  Calendar, Check
} from "lucide-react";
import ComprobanteEgreso from "./ComprobanteEgreso";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";

const MESES: Record<string, string> = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre"
};

// Mismas categorías del presupuesto oficial del conjunto (Presupuesto 2026) para que
// los egresos se comparen rubro por rubro y se repitan en los años siguientes.
export const CATEGORIAS_GASTO = [
  "Administración",
  "Contabilidad",
  "Servicio de Portería",
  "Servicio de Aseo y Podada (Todero)",
  "Servicio de Energía",
  "Servicio de Acueducto",
  "Servicio Movil Portería",
  "Servicio Internet HV",
  "Gastos Locativos",
  "Gastos de Papelería",
  "Elementos de Aseo",
  "Fondo de Reserva Presupuestal",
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

// ── Tabla de egresos de un mes: EGRESO · BENEFICIARIO · CONCEPTO · MONTO (+ acciones) ──
// PC (≥1024px): tabla con encabezado negro y filas alternas, igual que el historial de recibos.
// Celular y tablet: cada egreso es una fila apilada, sin scroll horizontal.
const COLUMNAS_EGRESOS = "grid-cols-[112px_minmax(150px,1fr)_minmax(230px,2.2fr)_104px_112px] gap-x-4 px-5";

function TablaEgresos({ egresos, acento, onEditar, onImprimir, onEliminar }: {
  egresos: any[];
  acento: string;
  onEditar: (e: any) => void;
  onImprimir: (e: any) => void;
  onEliminar: (e: any) => void;
}) {
  const boton = "rounded-lg bg-white border border-slate-200 text-slate-400 transition-colors active:scale-95";
  const botones = (e: any, grande: boolean) => {
    const t = grande ? "w-10 h-10" : "w-8 h-8";
    return (
      <>
        <button onClick={() => onEditar(e)} title="Editar" aria-label="Editar"
          className={`${t} flex items-center justify-center ${boton} hover:text-[var(--accent)] hover:border-[var(--accent)]`}>
          <Pencil size={grande ? 15 : 13} />
        </button>
        <button onClick={() => onImprimir(e)} title="Imprimir comprobante" aria-label="Imprimir comprobante"
          className={`${t} flex items-center justify-center ${boton} hover:bg-black hover:border-black hover:text-white`}>
          <Printer size={grande ? 15 : 13} />
        </button>
        <button onClick={() => onEliminar(e)} title="Eliminar" aria-label="Eliminar"
          className={`${t} flex items-center justify-center ${boton} hover:bg-rose-500 hover:border-rose-500 hover:text-white`}>
          <Trash size={grande ? 15 : 13} />
        </button>
      </>
    );
  };
  const chips = (e: any) => {
    const esTransferencia = e.metodo_pago === "Transferencia";
    return (
      <div className="flex items-center gap-1 flex-wrap">
        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wide flex items-center gap-1 shrink-0 ${esTransferencia ? "bg-sky-50 text-sky-600" : "bg-slate-100 text-slate-500"}`}>
          {esTransferencia ? <Landmark size={9} /> : <Wallet size={9} />} {e.metodo_pago}
        </span>
        {e.categoria && (
          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wide flex items-center gap-1 min-w-0 max-w-full"
            style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
            <Tag size={9} className="shrink-0" /> <span className="truncate">{e.categoria}</span>
          </span>
        )}
        {e.notas && <span title={e.notas} className="text-slate-300 shrink-0"><StickyNote size={11} /></span>}
      </div>
    );
  };

  return (
    <div>
      {/* Encabezado (solo PC) */}
      <div className={`hidden lg:grid ${COLUMNAS_EGRESOS} py-3 bg-black text-white text-[9px] font-black uppercase tracking-[0.14em]`}>
        <span>Egreso</span>
        <span>Beneficiario</span>
        <span>Concepto</span>
        <span className="text-right">Monto</span>
        <span className="text-right">Acciones</span>
      </div>

      {egresos.map((e, i) => {
        const items = parsearConceptosEgreso(e.concepto);
        const fondo = i % 2 === 1 ? "bg-slate-50" : "bg-white";
        const monto = `-$${Number(e.monto).toLocaleString("es-CO")}`;
        return (
          <div key={e.id} className={`${fondo} border-b border-slate-100 last:border-b-0 transition-colors hover:bg-slate-100/70`}>

            {/* ── PC: fila de tabla ── */}
            <div className={`hidden lg:grid ${COLUMNAS_EGRESOS} py-3 items-center text-[10.5px]`}>
              <div className="min-w-0">
                <p className="font-black text-slate-800 tabular-nums whitespace-nowrap">CE-{e.recibo_n}</p>
                <p className="text-[9.5px] font-semibold text-slate-400 mt-0.5 whitespace-nowrap">{fechaCorta(e.fecha)}</p>
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="uppercase text-slate-700 font-bold leading-snug break-words">{e.pagado_a}</p>
                {chips(e)}
              </div>
              <div className="space-y-1 min-w-0">
                {items.length > 0 ? items.map((c, k) => (
                  <div key={k} className="flex items-baseline justify-between gap-4">
                    <span className="uppercase text-slate-500 leading-snug break-words min-w-0">{c.nombre}</span>
                    <span className="tabular-nums text-slate-500 shrink-0 whitespace-nowrap">${c.valor.toLocaleString("es-CO")}</span>
                  </div>
                )) : <span className="text-[10px] font-semibold text-slate-400 italic">Sin desglose disponible</span>}
              </div>
              <span className="text-right font-black tabular-nums text-rose-600 text-[11px] whitespace-nowrap">{monto}</span>
              <div className="flex justify-end gap-1">{botones(e, false)}</div>
            </div>

            {/* ── Celular / tablet: fila apilada, sin scroll horizontal ── */}
            <div className="lg:hidden px-3.5 sm:px-5 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 flex-wrap">
                    <span className="text-[12.5px] font-black text-slate-800 tabular-nums whitespace-nowrap">CE-{e.recibo_n}</span>
                    <span className="text-[10.5px] font-semibold text-slate-400 whitespace-nowrap">{fechaCorta(e.fecha)}</span>
                  </p>
                  <p className="mt-1 text-[11.5px] font-bold uppercase text-slate-700 leading-snug break-words">{e.pagado_a}</p>
                </div>
                <span className="shrink-0 text-[14px] font-black tabular-nums text-rose-600">{monto}</span>
              </div>

              <div className="mt-1.5">{chips(e)}</div>

              <div className="mt-2 pt-2 border-t border-slate-200/70 space-y-1">
                {items.length > 0 ? items.map((c, k) => (
                  <div key={k} className="flex items-baseline justify-between gap-3 text-[10.5px]">
                    <span className="uppercase text-slate-500 leading-snug break-words min-w-0">{c.nombre}</span>
                    <span className="tabular-nums text-slate-500 shrink-0 whitespace-nowrap">${c.valor.toLocaleString("es-CO")}</span>
                  </div>
                )) : <span className="text-[10.5px] font-semibold text-slate-400 italic">Sin desglose disponible</span>}
              </div>

              <div className="mt-2.5 flex justify-end gap-2">{botones(e, true)}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Formatea dígitos crudos ("2169300") como miles ("2.169.300") para mostrar
// mientras el usuario escribe, sin perder el valor numérico real subyacente.
function formatMiles(valorCrudo: string): string {
  const digitos = (valorCrudo || "").replace(/[^\d]/g, "");
  if (!digitos) return "";
  return Number(digitos).toLocaleString("es-CO");
}

// Mismo oscuro del AppHeader / Sidebar / Centro de Recaudo de Ingresos.
const FONDO_OSCURO = "#000"; // negro puro, igual que el resto de cabeceras
// Negro puro (Centro de Egresos y cabeceras de mes), igual que Recaudo.
const FONDO_PANEL = "#000";
const SOMBRA_OSCURA = "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]";

// Hojas del AppHeader a su proporción real (150×56) para que nunca se recorten.
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
      <HeaderLeaves color={color} className="w-full h-full" />
    </div>
  );
}

// Texto legible (blanco u oscuro) sobre el color de acento que elija el usuario.
function textoSobre(hex: string): string {
  let h = (hex || "").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (h.length !== 6) return "#ffffff";
  const [r, g, b] = [0, 2, 4]
    .map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#111114" : "#ffffff";
}

// Tarjeta KPI del panel oscuro (icono circular · divisor · etiqueta/valor)
function KpiOscuro({ icono: Icono, color, label, valor, sub }: {
  icono: ComponentType<{ size?: number }>; color: string; label: string; valor: ReactNode; sub?: string;
}) {
  return (
    <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 min-w-0 flex items-center gap-2.5 sm:gap-3">
      <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1"
        style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
        <Icono size={16} />
      </span>
      <span className="hidden lg:block w-px h-8 bg-white/10 shrink-0" />
      <div className="min-w-0">
        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
        <p className="text-white font-extrabold text-[15px] sm:text-lg tabular-nums leading-tight truncate">{valor}</p>
        {sub && <p className="text-[9.5px] sm:text-[10.5px] text-slate-500 font-semibold truncate">{sub}</p>}
      </div>
    </div>
  );
}

// Desplegable propio (el <select> nativo se dibuja distinto en cada navegador).
function Desplegable({ icono: Icono, valor, opciones, onChange, acento, alineacion = "izq", altura = "h-11", fondo = "#f8fafc" }: {
  icono: ComponentType<{ size?: number; className?: string }>;
  valor: string;
  opciones: { value: string; label: string }[];
  onChange: (v: string) => void;
  acento: string;
  alineacion?: "izq" | "der";
  altura?: string;
  fondo?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const actual = opciones.find(o => o.value === valor) || opciones[0];
  return (
    <div className="relative">
      <button type="button" onClick={() => setAbierto(v => !v)}
        className={`w-full ${altura} flex items-center gap-2 border rounded-xl pl-3 pr-2.5 text-left transition-all hover:bg-white`}
        style={{ borderColor: abierto ? acento : "#e2e8f0", backgroundColor: abierto ? "#fff" : fondo }}>
        <Icono size={14} className="text-slate-400 shrink-0" />
        <span className="flex-1 min-w-0 truncate text-[11px] sm:text-xs font-bold text-slate-700">{actual?.label}</span>
        <ChevronDown size={14} className={`text-slate-400 shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setAbierto(false)} />
          <div className={`absolute z-30 mt-2 min-w-full w-max max-w-[min(280px,85vw)] bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150 ${alineacion === "der" ? "right-0" : "left-0"}`}>
            <div className="max-h-64 overflow-y-auto py-1.5">
              {opciones.map(o => {
                const sel = o.value === valor;
                return (
                  <button key={o.value} type="button" onClick={() => { onChange(o.value); setAbierto(false); }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-bold hover:bg-slate-50 transition-colors"
                    style={sel ? { backgroundColor: hexToRgba(acento, 0.1), color: "#0f172a" } : { color: "#475569" }}>
                    <span className="flex-1 truncate">{o.label}</span>
                    {sel && <Check size={14} strokeWidth={3} style={{ color: acento }} />}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
// "2026-10-14" → "14 oct 2026" (si el formato no es el esperado, devuelve el texto tal cual)
function fechaCorta(f?: string | null): string {
  const m = (f || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return f || "";
  return `${parseInt(m[3], 10)} ${MESES_CORTOS[parseInt(m[2], 10) - 1] || m[2]} ${m[1]}`;
}
const porcentaje = (parte: number, total: number) => (total > 0 ? Math.round((parte / total) * 100) : 0);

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

  // KPIs del panel (según los filtros activos) y conteos por método de pago (sobre todo el historial)
  const sumaMonto = (lista: any[]) => lista.reduce((a, e) => a + Number(e.monto || 0), 0);
  const totalFiltrado = sumaMonto(egresosFiltrados);
  const totalTransf = sumaMonto(egresosFiltrados.filter(e => e.metodo_pago === "Transferencia"));
  const totalEfectivo = sumaMonto(egresosFiltrados.filter(e => e.metodo_pago === "Efectivo"));
  const conteoMetodo = {
    TODOS: egresos.length,
    Efectivo: egresos.filter(e => e.metodo_pago === "Efectivo").length,
    Transferencia: egresos.filter(e => e.metodo_pago === "Transferencia").length,
  };

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <CargandoInline acento={acento} mensaje="Cargando egresos" />
    </div>
  );

  const txtAcento = textoSobre(acento);
  const pl = (n: number, s: string, p: string) => (n === 1 ? s : p);
  const campoClaro = "w-full h-10 bg-slate-50 border rounded-lg px-3 outline-none text-sm transition-all placeholder:text-slate-400 placeholder:font-normal";
  const clsOk = "border-slate-200 focus:bg-white focus:border-[var(--accent)]";
  const clsError = "border-rose-400 ring-2 ring-rose-100 bg-white";
  const labelForm = "text-[10px] font-black text-slate-500 uppercase tracking-widest";

  return (
    <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans" style={{ ["--accent" as any]: acento }}>

      <datalist id="lista-proveedores">
        {proveedoresUnicos.map(p => <option key={p} value={p} />)}
      </datalist>
      <datalist id="lista-conceptos">
        {conceptosUnicos.map(c => <option key={c} value={c} />)}
      </datalist>

      {showForm ? (
        /* ══════════════════════════════════════════════════════════════
            FORMULARIO — cabecera y pie oscuros, cuerpo claro
        ══════════════════════════════════════════════════════════════ */
        <section className={`relative z-[40] rounded-2xl bg-white border border-slate-200 ${SOMBRA_OSCURA}`}>

          <div className="relative overflow-hidden rounded-t-2xl flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]" style={{ background: FONDO_PANEL }}>
            <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
            <div className="relative flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                {editandoId ? <Pencil size={18} style={{ color: txtAcento }} /> : <Receipt size={19} style={{ color: txtAcento }} />}
              </div>
              <span className="w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <h3 className="text-white font-bold text-[15px] sm:text-lg leading-tight truncate">
                  {editandoId ? `Editar egreso Nº ${form.recibo_n}` : "Registrar nuevo gasto"}
                </h3>
                <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">
                  {editandoId ? "Los cambios se reflejarán en el comprobante" : "Completa los datos del egreso"}
                </p>
              </div>
            </div>
            <button onClick={resetForm} aria-label="Cerrar formulario"
              className="relative h-9 w-9 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-lg text-slate-300 hover:text-white transition-colors">
              <X size={17} />
            </button>
          </div>

          <div className="p-3 sm:p-4 space-y-3">

            {hayErrores && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-600">
                <AlertCircle size={16} className="shrink-0" />
                <p className="text-[11px] sm:text-xs font-bold">Completa los campos resaltados en rojo para continuar.</p>
              </div>
            )}

            {/* Número + fecha + proveedor */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="space-y-1">
                <label className={labelForm}>Egreso No.</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400 pointer-events-none">CE-</span>
                  <input
                    className={`${campoClaro} ${clsOk} pl-9 font-black text-slate-900 tabular-nums`}
                    value={form.recibo_n}
                    onChange={(e) => setForm({ ...form, recibo_n: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className={labelForm}>Fecha</label>
                <input type="date"
                  className={`${campoClaro} ${clsOk} font-bold text-slate-700`}
                  value={form.fecha}
                  onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                />
              </div>
              <div className="col-span-2 space-y-1">
                <label className={labelForm}>Proveedor / Beneficiario</label>
                <input
                  list="lista-proveedores"
                  className={`${campoClaro} ${erroresForm.pagado_a ? clsError : clsOk} font-bold uppercase text-slate-900 placeholder:normal-case`}
                  placeholder="EJ: EMPRESA DE VIGILANCIA"
                  value={form.pagado_a}
                  onChange={(e) => { setForm({ ...form, pagado_a: e.target.value }); if (erroresForm.pagado_a) setErroresForm(prev => ({ ...prev, pagado_a: false })); }}
                />
              </div>
            </div>

            {/* Método de pago + categoría + notas (una sola fila en pantallas grandes) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-2.5">
              <div className="space-y-1 lg:col-span-4">
                <label className={labelForm}>Método de pago</label>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
                  {["Transferencia", "Efectivo"].map((metodo) => {
                    const activo = form.metodo_pago === metodo;
                    return (
                      <button key={metodo} type="button"
                        onClick={() => setForm({ ...form, metodo_pago: metodo, referencia: "" })}
                        className="h-8 rounded-md font-black text-[10px] sm:text-[11px] uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 active:scale-[0.98]"
                        style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
                        {metodo === "Transferencia" ? <Landmark size={13} /> : <Wallet size={13} />}
                        {metodo}
                      </button>
                    );
                  })}
                </div>
                {form.metodo_pago === "Transferencia" && (
                  <input
                    className={`${campoClaro} ${clsOk} font-bold text-slate-700 animate-in fade-in slide-in-from-top-1 duration-200`}
                    placeholder="Nº referencia / soporte"
                    value={form.referencia}
                    onChange={(e) => setForm({ ...form, referencia: e.target.value })}
                  />
                )}
              </div>

              <div className="space-y-1 lg:col-span-4">
                <label className={`${labelForm} flex items-center gap-1.5`}>
                  <Tag size={11} /> Categoría <span className="font-semibold normal-case tracking-normal text-slate-400">(opcional)</span>
                </label>
                <Desplegable icono={Tag} valor={form.categoria} acento={acento} altura="h-10" fondo="#f8fafc"
                  onChange={(v) => setForm({ ...form, categoria: v })}
                  opciones={[{ value: "", label: "Sin categorizar" }, ...CATEGORIAS_GASTO.map(c => ({ value: c, label: c }))]} />
              </div>

              <div className="space-y-1 md:col-span-2 lg:col-span-4">
                <label className={`${labelForm} flex items-center gap-1.5`}>
                  <StickyNote size={11} /> Notas <span className="font-semibold normal-case tracking-normal text-slate-400">(opcional)</span>
                </label>
                <input
                  className={`${campoClaro} ${clsOk} font-semibold text-slate-700`}
                  placeholder="Ej: corresponde a la cuota 2 de 3…"
                  value={form.notas}
                  onChange={(e) => setForm({ ...form, notas: e.target.value })}
                />
              </div>
            </div>

            {/* Desglose */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className={`${labelForm} flex items-center gap-1.5`}>
                  <span className="w-1 h-3.5 rounded-full" style={{ backgroundColor: acento }} /> Desglose de gastos
                </label>
                {conteoItemsValidos > 0 && (
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    {conteoItemsValidos} {pl(conteoItemsValidos, "concepto", "conceptos")}
                  </span>
                )}
              </div>

              {items.map((item, index) => {
                const errorItem = erroresForm.items?.[index];
                return (
                  <div key={index} className="flex flex-wrap sm:flex-nowrap gap-2 p-2 sm:p-0 bg-slate-50 sm:bg-transparent border border-slate-100 sm:border-0 rounded-xl">
                    <input
                      list="lista-conceptos"
                      className={`basis-full sm:basis-auto sm:flex-1 min-w-0 ${campoClaro} ${errorItem ? clsError : clsOk} font-bold uppercase text-slate-900 placeholder:normal-case`}
                      placeholder="Descripción del concepto"
                      value={item.concepto}
                      onChange={(e) => actualizarItem(index, "concepto", e.target.value)}
                    />
                    <div className="relative flex-1 sm:flex-none sm:w-44 min-w-0">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-black text-sm text-slate-400 pointer-events-none">$</span>
                      <input
                        type="text" inputMode="numeric"
                        className={`${campoClaro} ${errorItem ? clsError : clsOk} pl-8 font-black text-slate-900 tabular-nums`}
                        placeholder="0"
                        value={formatMiles(item.valor)}
                        onChange={(e) => actualizarItem(index, "valor", e.target.value.replace(/[^\d]/g, ""))}
                      />
                    </div>
                    <button type="button" onClick={() => duplicarItem(index)} title="Duplicar línea" aria-label="Duplicar línea"
                      className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-[var(--accent)] hover:border-[var(--accent)] transition-all active:scale-95">
                      <Copy size={15} />
                    </button>
                    {items.length > 1 && (
                      <button type="button" onClick={() => eliminarItem(index)} title="Eliminar línea" aria-label="Eliminar línea"
                        className="h-10 w-10 shrink-0 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-rose-300 hover:text-white hover:bg-rose-500 hover:border-rose-500 transition-all active:scale-95">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                );
              })}

              <button type="button" onClick={agregarItem}
                className="w-full h-10 border-2 border-dashed border-slate-200 rounded-lg text-[11px] font-black text-slate-400 uppercase tracking-widest hover:border-[var(--accent)] hover:text-[var(--accent)] transition-all flex items-center justify-center gap-2">
                <ListPlus size={15} /> Añadir línea
              </button>
            </div>
          </div>

          {/* Pie oscuro: total + acciones */}
          <div className="relative overflow-hidden rounded-b-2xl px-3.5 sm:px-5 py-3 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4" style={{ background: FONDO_PANEL }}>
            <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-40" />
            <div className="relative flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1"
                style={{ backgroundColor: "rgba(251,113,133,0.16)", color: "#fb7185", ["--tw-ring-color" as any]: "rgba(251,113,133,0.35)" }}>
                <TrendingDown size={16} />
              </span>
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight">Total egreso</p>
                <p className="text-white font-extrabold text-xl sm:text-2xl tabular-nums leading-tight truncate">${totalGasto.toLocaleString("es-CO")}</p>
              </div>
            </div>
            <div className="relative flex gap-2 w-full sm:w-auto">
              <button type="button" onClick={resetForm}
                className="h-10 px-4 sm:px-5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-black text-[11px] uppercase tracking-widest transition-colors active:scale-95">
                Cancelar
              </button>
              <button onClick={guardarEgreso} disabled={procesando || totalGasto === 0}
                className="flex-1 sm:flex-none h-10 px-6 sm:px-7 rounded-lg font-black text-[11px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 hover:opacity-90"
                style={{ backgroundColor: acento, color: txtAcento, boxShadow: totalGasto > 0 ? `0 12px 24px -10px ${hexToRgba(acento, 0.55)}` : undefined }}>
                {procesando ? <Loader2 className="animate-spin" size={16} /> : (editandoId ? "Guardar cambios" : "Procesar")}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* ══════════════════════════════════════════════════════════
              CENTRO DE EGRESOS — panel oscuro con KPIs
          ══════════════════════════════════════════════════════════ */}
          <section className={`relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
            <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
              <HojasMarca color={acento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
              <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                <TrendingDown size={19} style={{ color: txtAcento }} />
              </div>
              <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
              <div className="relative min-w-0 flex-1">
                <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight">Centro de Egresos</h2>
                <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Gastos y proveedores de la propiedad horizontal</p>
              </div>
              <button
                onClick={() => { setShowForm(true); sugerirSiguienteEgreso(); }}
                aria-label="Registrar gasto"
                className="relative shrink-0 h-10 w-10 sm:w-auto sm:px-4 rounded-xl flex items-center justify-center gap-2 font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 hover:opacity-90"
                style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(acento, 0.6)}` }}
              >
                <Plus size={17} strokeWidth={2.5} />
                <span className="hidden sm:inline">Registrar gasto</span>
              </button>
            </div>

            <div className="relative p-2.5 sm:p-3 grid grid-cols-2 lg:grid-cols-4 gap-2">
              <KpiOscuro icono={TrendingDown} color="#fb7185" label="Total egresos"
                valor={`$${totalFiltrado.toLocaleString("es-CO")}`}
                sub={hayFiltros ? "Según los filtros aplicados" : "Todo el historial"} />
              <KpiOscuro icono={Landmark} color="#38bdf8" label="Por transferencia"
                valor={`$${totalTransf.toLocaleString("es-CO")}`}
                sub={`${porcentaje(totalTransf, totalFiltrado)}% del total`} />
              <KpiOscuro icono={Wallet} color="#34d399" label="En efectivo"
                valor={`$${totalEfectivo.toLocaleString("es-CO")}`}
                sub={`${porcentaje(totalEfectivo, totalFiltrado)}% del total`} />
              <KpiOscuro icono={Receipt} color={acento} label="N° de egresos"
                valor={egresosFiltrados.length}
                sub={egresosFiltrados.length > 0 ? `Promedio $${Math.round(totalFiltrado / egresosFiltrados.length).toLocaleString("es-CO")}` : "Sin registros"} />
            </div>
          </section>

          {/* ══════════════════════════════════════════════════════════
              FILTROS — tarjeta clara con hojas
          ══════════════════════════════════════════════════════════ */}
          <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm z-[40]">
            <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
              <HojasMarca color={acento} className="top-0 right-0 h-[52px] sm:h-[64px] rotate-180 opacity-70" />
            </div>

            <div className="relative p-3 sm:p-4 space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
                  <SlidersHorizontal size={19} style={{ color: acento }} />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Filtros de gastos</p>
                  <h3 className="text-base sm:text-[17px] font-black text-slate-900 tracking-tight leading-tight mt-0.5">Buscar egresos</h3>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="w-4 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
                    <p className="text-[11px] sm:text-xs text-slate-400 font-semibold">
                      {egresosFiltrados.length} de {egresos.length} {pl(egresos.length, "egreso", "egresos")}
                    </p>
                    {hayFiltros && (
                      <button onClick={limpiarFiltros}
                        className="flex items-center gap-1 text-[9px] sm:text-[10px] font-black uppercase tracking-wide px-2.5 py-1 rounded-lg border transition-all active:scale-95 hover:opacity-80"
                        style={{ color: acento, borderColor: hexToRgba(acento, 0.35), backgroundColor: hexToRgba(acento, 0.08) }}>
                        <RotateCcw size={11} /> Limpiar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Buscador + método de pago (en una fila en pantallas grandes) */}
              <div className="flex flex-col lg:flex-row gap-2">
                <div className="relative group flex-1 min-w-0">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors pointer-events-none" size={16} />
                  <input
                    placeholder="Buscar beneficiario o concepto…"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="w-full h-10 pl-10 pr-3 font-bold text-slate-900 text-sm outline-none bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-400 placeholder:font-normal focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all"
                    style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl lg:w-[400px] shrink-0">
                  {([
                    { key: "TODOS", label: "Todos" },
                    { key: "Efectivo", label: "Efectivo" },
                    { key: "Transferencia", label: "Transferencia" },
                  ] as const).map(({ key, label }) => {
                    const activo = filtroMetodo === key;
                    return (
                      <button key={key} onClick={() => setFiltroMetodo(key)}
                        className="h-8 flex items-center justify-center gap-1.5 px-1.5 rounded-lg text-[10px] sm:text-xs font-black transition-all active:scale-[0.97]"
                        style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
                        <span className="truncate">{label}</span>
                        <span className="hidden sm:inline text-[10px] tabular-nums px-1.5 py-0.5 rounded-md leading-none shrink-0"
                          style={activo ? { backgroundColor: "rgba(255,255,255,0.22)" } : { backgroundColor: "#e2e8f0", color: "#64748b" }}>
                          {conteoMetodo[key]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Más filtros */}
              <div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                    <input type="month" value={filtroMes} onChange={(e) => setFiltroMes(e.target.value)}
                      className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-2 text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-[var(--accent)] transition-all" />
                  </div>

                  {categoriasDisponibles.length > 0 && (
                    <Desplegable icono={Tag} valor={filtroCategoria} onChange={setFiltroCategoria} acento={acento} alineacion="der" altura="h-10"
                      opciones={[{ value: "TODAS", label: "Todas las categorías" }, ...categoriasDisponibles.map((c: string) => ({ value: c, label: c }))]} />
                  )}

                  <Desplegable icono={ArrowUpDown} valor={ordenarPor} onChange={(v) => setOrdenarPor(v as any)} acento={acento} altura="h-10"
                    alineacion={categoriasDisponibles.length > 0 ? "izq" : "der"}
                    opciones={[
                      { value: "fecha_desc", label: "Más reciente" }, { value: "fecha_asc", label: "Más antiguo" },
                      { value: "monto_desc", label: "Mayor valor" }, { value: "monto_asc", label: "Menor valor" },
                    ]} />

                  <div className="grid grid-cols-2 gap-2 col-span-2 lg:col-span-1">
                    {[
                      { ph: "Mínimo", val: montoMin, set: setMontoMin },
                      { ph: "Máximo", val: montoMax, set: setMontoMax },
                    ].map(({ ph, val, set }) => (
                      <div key={ph} className="relative">
                        <DollarSign className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input type="number" inputMode="numeric" placeholder={ph} value={val}
                          onChange={(e) => set(e.target.value)}
                          className="w-full h-10 bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-2 text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-[var(--accent)] transition-all placeholder:text-slate-400 placeholder:font-normal" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════
          LISTADO AGRUPADO POR MES
      ══════════════════════════════════════════════════════════════ */}
      {gruposOrdenados.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white">
          <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Receipt className="text-slate-300" size={24} />
          </div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">No hay gastos registrados</p>
          {hayFiltros && (
            <button onClick={limpiarFiltros} className="mt-3 text-[10px] font-black uppercase tracking-widest hover:opacity-80" style={{ color: acento }}>
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3 sm:space-y-4">
          {gruposOrdenados.map(([clave, grupo]) => {
            const [anio, mesNum] = clave.split("-");
            const mesLabel = `${MESES[mesNum] || mesNum} ${anio}`;
            const abierto = mesesAbiertos[clave] ?? false;

            return (
              <div key={clave} className={`rounded-2xl overflow-hidden border border-slate-200 bg-white ${SOMBRA_OSCURA}`}>

                {/* Cabecera del mes */}
                <button onClick={() => toggleMes(clave)}
                  className="relative w-full overflow-hidden flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 text-left"
                  style={{ background: FONDO_PANEL }}>
                  <HojasMarca color={acento} className="bottom-0 right-14 h-full opacity-40" />
                  <div className="relative flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-1 h-6 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                    <div className="min-w-0">
                      <p className="font-extrabold text-white text-sm sm:text-base uppercase tracking-tight truncate">{mesLabel}</p>
                      <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                        {grupo.egresos.length} {pl(grupo.egresos.length, "egreso", "egresos")}
                      </p>
                    </div>
                  </div>
                  <div className="relative flex items-center gap-2.5 sm:gap-3 shrink-0">
                    <span className="font-black tabular-nums text-sm sm:text-lg text-rose-300">-${grupo.total.toLocaleString("es-CO")}</span>
                    <span className="w-8 h-8 rounded-lg flex items-center justify-center transition-all"
                      style={abierto ? { backgroundColor: acento, color: txtAcento } : { backgroundColor: "rgba(255,255,255,0.08)", color: "#94a3b8" }}>
                      {abierto ? <ChevronUp size={15} strokeWidth={2.5} /> : <ChevronDown size={15} strokeWidth={2.5} />}
                    </span>
                  </div>
                </button>

                {abierto && (
                  <TablaEgresos
                    egresos={grupo.egresos}
                    acento={acento}
                    onEditar={iniciarEdicion}
                    onImprimir={setEgreSeleccionado}
                    onEliminar={async (e: any) => {
                      if (role === "contador") return alert("No tienes permiso para eliminar egresos.");
                      if (confirm("¿Eliminar este egreso?")) {
                        await supabase.from("egresos").delete().eq("id", e.id);
                        cargarEgresos();
                      }
                    }}
                  />
                )}

                {abierto && (
                  <div className="flex justify-between items-center px-4 sm:px-6 py-3 border-t border-white/[0.06]" style={{ background: FONDO_OSCURO }}>
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest text-slate-400">Total {mesLabel}</span>
                    <span className="font-black tabular-nums text-sm text-rose-300">-${grupo.total.toLocaleString("es-CO")}</span>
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