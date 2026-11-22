"use client";
import { useState, useEffect, useMemo, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, esVisibleEnConsulta, formatearUnidad, hexToRgba } from "@/lib/utils";
import { mesColStr } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
  Search, Loader2, X, Check,
  Plus, FileText, Wallet, LayoutGrid,
  DollarSign, Calendar, ChevronRight, ChevronDown,
  History, Receipt, SlidersHorizontal,
  UserPlus, Edit, Trash2, ArrowUpDown, Car,
  Home, Clock, Layers, ShieldCheck, Building2
} from "lucide-react";

import EstadoCuenta from "./EstadoCuenta";
import CuentaCobro from "./CuentaCobro";
import HistorialPagosAnual from "./HistorialPagosAnual";
import HistorialRecibos from "./HistorialRecibos";
import ResidenteFormModal from "./ResidenteFormModal";
import { CarIcon, MotoIcon, BikeIcon } from "./vehicleIcons";
import { HojasTarjeta, HojaMini, oscurecerHex } from "./HojasDecorativas";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// Mismo oscuro del Sidebar / Centro de Recaudo de Ingresos.
const FONDO_OSCURO = "#000"; // negro puro, igual que el resto de cabeceras
// Negro puro del panel superior: exactamente el mismo del sidebar.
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

// Tarjeta KPI del panel oscuro (icono circular · divisor · etiqueta/valor), versión compacta
function KpiOscuro({ icono: Icono, color, label, valor, sub, className = "" }: {
  icono: ComponentType<{ size?: number; className?: string }>; color: string; label: string; valor: ReactNode; sub?: string; className?: string;
}) {
  return (
    <div className={`rounded-xl bg-white/[0.05] border border-white/[0.07] px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-0 flex items-center gap-2.5 sm:gap-3 ${className}`}>
      <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1"
        style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
        <Icono className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
      </span>
      <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
      <div className="min-w-0">
        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
        <p className="text-white font-extrabold text-[17px] sm:text-xl tabular-nums leading-tight mt-0.5 truncate">{valor}</p>
        {sub && <p className="text-[9.5px] sm:text-[10.5px] text-slate-500 font-semibold leading-tight truncate">{sub}</p>}
      </div>
    </div>
  );
}

// Desplegable propio (el <select> nativo se dibuja distinto en cada navegador).
function Desplegable({ icono: Icono, valor, opciones, onChange, acento, alineacion = "izq" }: {
  icono: ComponentType<{ size?: number; className?: string }>;
  valor: string;
  opciones: { value: string; label: string }[];
  onChange: (v: string) => void;
  acento: string;
  alineacion?: "izq" | "der";
}) {
  const [abierto, setAbierto] = useState(false);
  const actual = opciones.find(o => o.value === valor) || opciones[0];
  return (
    <div className="relative">
      <button type="button" onClick={() => setAbierto(v => !v)}
        className="w-full h-10 flex items-center gap-2 border rounded-xl pl-3 pr-2.5 text-left transition-all hover:bg-white"
        style={{ borderColor: abierto ? acento : "#e2e8f0", backgroundColor: abierto ? "#fff" : "#f8fafc" }}>
        <Icono size={14} className="text-slate-400 shrink-0" />
        <span className="flex-1 min-w-0 truncate text-[11px] sm:text-xs font-bold text-slate-700">{actual?.label}</span>
        <ChevronDown size={14} className={`text-slate-400 shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setAbierto(false)} />
          <div className={`absolute z-30 mt-2 min-w-full w-max max-w-[min(260px,85vw)] bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150 ${alineacion === "der" ? "right-0" : "left-0"}`}>
            <div className="max-h-64 overflow-y-auto py-1.5">
              {opciones.map(o => {
                const sel = o.value === valor;
                return (
                  <button key={o.value} type="button" onClick={() => { onChange(o.value); setAbierto(false); }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-bold hover:bg-slate-50 transition-colors"
                    style={sel ? { backgroundColor: hexToRgba(acento, 0.1), color: oscurecerHex(acento) } : { color: "#475569" }}>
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

// Botón de acción de la tarjeta: compacto (ícono · texto corto) con hoja de adorno.
// `titulo` es el nombre completo (se ve al pasar el mouse / lectores de pantalla).
function BotonMini({ icono: Icono, texto, titulo, onClick, acento, tinta, disabled = false }: {
  icono: ComponentType<{ size?: number; strokeWidth?: number; className?: string; style?: CSSProperties }>;
  texto: string;
  titulo: string;
  onClick: () => void;
  acento: string;
  tinta: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={titulo}
      aria-label={titulo}
      className={`group relative overflow-hidden flex items-center justify-center gap-1 h-9 px-1.5 rounded-lg border transition-all active:scale-[0.97]
        @[260px]:flex-col @[260px]:gap-0.5 @[260px]:h-[46px] @[260px]:px-1
        @[400px]:flex-row @[400px]:justify-start @[400px]:gap-1.5 @[400px]:h-9 @[400px]:px-2.5 ${disabled
          ? "bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed"
          : "bg-[var(--tinta-fondo)] border-[var(--tinta-borde)] text-slate-800 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white"
        }`}
      style={!disabled ? ({ "--tinta-fondo": hexToRgba(acento, 0.09), "--tinta-borde": hexToRgba(acento, 0.28) } as CSSProperties) : undefined}
    >
      <HojaMini color={disabled ? "#94a3b8" : acento} className="hidden @[400px]:block absolute -right-6 -bottom-6 group-hover:opacity-0" />
      <Icono
        size={16}
        strokeWidth={2}
        className={`shrink-0 relative z-10 ${disabled ? "" : "group-hover:!text-white transition-colors"}`}
        style={!disabled ? { color: tinta } : undefined}
      />
      <span className="relative z-10 min-w-0 max-w-full truncate text-[9.5px] @[260px]:text-[9px] @[400px]:text-[10px] font-black uppercase tracking-wide">{texto}</span>
    </button>
  );
}

export default function Deudores({ role }: { role?: string }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const [residentes, setResidentes] = useState<any[]>([]);
  const [deudas, setDeudas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTorre, setFiltroTorre] = useState("TODAS");
  const [filtroEstado, setFiltroEstado] = useState("TODOS");
  const [filtroVehiculo, setFiltroVehiculo] = useState("TODOS");
  const [montoMinimo, setMontoMinimo] = useState("");
  const [ordenarPor, setOrdenarPor] = useState("torre");
  const [showManualModal, setShowManualModal] = useState(false);
  const [masFiltros, setMasFiltros] = useState(false); // celular: muestra/oculta torre, orden, vehículo y saldo mínimo

  const [residenteDetalle, setResidenteDetalle] = useState<any>(null);
  const [cobroResidente, setCobroResidente] = useState<any>(null);
  const [historialResidente, setHistorialResidente] = useState<any>(null);
  const [recibosResidente, setRecibosResidente] = useState<any>(null);
  const [busquedaManual, setBusquedaManual] = useState("");
  const [reciboMatchIds, setReciboMatchIds] = useState<number[]>([]);
  const [reciboAutoAbrir, setReciboAutoAbrir] = useState<string | null>(null);
  const [formManual, setFormManual] = useState({
    residente_id: "", concepto: "", mes: mesColStr(), valor: ""
  });

  // ── Edición/creación de residentes (fusionado desde la sección Residentes) ──
  const [showResidenteModal, setShowResidenteModal] = useState(false);
  const [residenteEditando, setResidenteEditando] = useState<any>(null);

  function abrirNuevoResidente() {
    setResidenteEditando(null);
    setShowResidenteModal(true);
  }
  function abrirEditarResidente(res: any) {
    setResidenteEditando(res);
    setShowResidenteModal(true);
  }
  async function eliminarResidente(res: any) {
    if (role === "contador") return alert("No tienes permiso para eliminar residentes.");
    if (!confirm(`¿Eliminar a ${res.nombre} (${res.torre} - ${res.apartamento})? Esta acción no se puede deshacer.`)) return;
    const { error } = await supabase.from("residentes").delete().eq("id", res.id);
    if (error) alert("Error al eliminar: " + error.message);
    else cargarInformacion();
  }

  useEffect(() => {
    cargarInformacion();
    const canal = supabase.channel("deudores-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "deudas_residentes" }, cargarInformacion)
      .on("postgres_changes", { event: "*", schema: "public", table: "residentes" }, cargarInformacion)
      .subscribe();
    return () => { supabase.removeChannel(canal); };
  }, []);

  async function cargarInformacion() {
    setLoading(true);
    const { data: resData } = await supabase.from("residentes").select("*");
    const { data: deudasData } = await supabase
      .from("deudas_residentes")
      .select("*, causaciones_globales(mes_causado, tipo_cobro)")
      .neq("saldo_pendiente", 0);
    if (resData) setResidentes(resData);
    if (deudasData) setDeudas(deudasData);
    setLoading(false);
  }

  // ── Búsqueda por N° de recibo ─────────────────────────────────────────
  // Si lo que se escribe parece un número de recibo, se buscan en la tabla
  // "pagos" las unidades dueñas de ese recibo para incluirlas en la lista,
  // sin depender del nombre o el apto.
  useEffect(() => {
    const term = busqueda.trim();
    if (!term || !/^\d+$/.test(term) || term.length < 2) {
      setReciboMatchIds([]);
      return;
    }
    let activo = true;
    const timeout = setTimeout(async () => {
      const { data } = await supabase
        .from("pagos")
        .select("residente_id, numero_recibo")
        .ilike("numero_recibo", `%${term}%`)
        .limit(30);
      if (activo) {
        setReciboMatchIds(data ? data.map((p: any) => p.residente_id).filter(Boolean) : []);

        // Si el término escrito coincide EXACTAMENTE con un único recibo,
        // abrimos directamente el historial de esa unidad con ese recibo
        // resaltado y desplegado, en vez de solo filtrar la lista.
        const exactos = (data || []).filter((p: any) => String(p.numero_recibo) === term);
        if (exactos.length === 1 && exactos[0].residente_id) {
          const res = residentes.find(r => r.id === exactos[0].residente_id);
          if (res) {
            setReciboAutoAbrir(String(exactos[0].numero_recibo));
            setRecibosResidente(res);
          }
        }
      }
    }, 300);
    return () => { activo = false; clearTimeout(timeout); };
  }, [busqueda, residentes]);

  const lista = useMemo(() => {
    return residentes.map(r => {
      const deudasUnidad = deudas.filter(d => d.residente_id === r.id && esVisibleEnConsulta(d));
      const saldoReal = deudasUnidad.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0);
      return { ...r, saldoReal };
    }).filter(r => {
      const term = busqueda.toLowerCase().trim();
      const coincideTorre = filtroTorre === "TODAS" || r.torre === filtroTorre;
      const esMora = r.saldoReal > 0;
      const esFavor = r.saldoReal < 0;
      const esAlDia = r.saldoReal === 0;
      const coincideEstado =
        filtroEstado === "TODOS" ||
        (filtroEstado === "MORA" && esMora) ||
        (filtroEstado === "FAVOR" && esFavor) ||
        (filtroEstado === "ALDIA" && esAlDia);
      const tieneVehiculo = (Number(r.carros) || 0) + (Number(r.motos) || 0) + (Number(r.bicis) || 0) > 0;
      const coincideVehiculo =
        filtroVehiculo === "TODOS" ||
        (filtroVehiculo === "CON" && tieneVehiculo) ||
        (filtroVehiculo === "SIN" && !tieneVehiculo);
      const coincideMontoMinimo = !montoMinimo || Math.abs(r.saldoReal) >= Number(montoMinimo);
      if (!coincideTorre || !coincideEstado || !coincideVehiculo || !coincideMontoMinimo) return false;
      if (!term) return true;
      if (reciboMatchIds.includes(r.id)) return true;
      if (term.includes("-") || /^\d{4,}$/.test(term)) {
        const [t, a] = term.includes("-") ? term.split("-") : [term[0], term.slice(1)];
        return r.torre.includes(t) && r.apartamento.startsWith(a);
      }
      return r.nombre.toLowerCase().includes(term) || r.apartamento.includes(term);
    }).sort((a, b) => {
      if (ordenarPor === "nombre") return a.nombre.localeCompare(b.nombre);
      if (ordenarPor === "monto_desc") return b.saldoReal - a.saldoReal;
      if (ordenarPor === "monto_asc") return a.saldoReal - b.saldoReal;
      const ordenTorre = (t: string) => t === "Torre 1" ? 9 : parseInt(t.replace("Torre ", ""));
      if (a.torre !== b.torre) return ordenTorre(a.torre) - ordenTorre(b.torre);
      return parseInt(a.apartamento) - parseInt(b.apartamento);
    });
  }, [residentes, deudas, busqueda, filtroTorre, filtroEstado, reciboMatchIds, filtroVehiculo, montoMinimo, ordenarPor]);

  // Categorías por torre: "Torre 5", "Torre 6"… El orden elegido se aplica dentro de cada torre.
  const grupos = useMemo(() => {
    const ordenTorre = (t: string) => {
      if (t === "Torre 1") return 9;
      const n = parseInt(t.replace("Torre ", ""), 10);
      return isNaN(n) ? 99 : n;
    };
    const mapa = new Map<string, any[]>();
    lista.forEach(r => {
      const k = r.torre || "Sin torre";
      if (!mapa.has(k)) mapa.set(k, []);
      mapa.get(k)!.push(r);
    });
    return [...mapa.entries()]
      .sort((a, b) => ordenTorre(a[0]) - ordenTorre(b[0]))
      .map(([torre, items]) => ({
        torre,
        items,
        moras: items.filter(i => i.saldoReal > 0).length,
        cartera: items.reduce((acc, i) => acc + (i.saldoReal > 0 ? i.saldoReal : 0), 0),
      }));
  }, [lista]);

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroTorre("TODAS");
    setFiltroEstado("TODOS");
    setFiltroVehiculo("TODOS");
    setMontoMinimo("");
    setOrdenarPor("torre");
  }

  const masActivos = [filtroTorre !== "TODAS", ordenarPor !== "torre", filtroVehiculo !== "TODOS", !!montoMinimo].filter(Boolean).length;
  const hayFiltrosActivos = !!(busqueda || filtroTorre !== "TODAS" || filtroEstado !== "TODOS" || filtroVehiculo !== "TODOS" || montoMinimo || ordenarPor !== "torre");

  const totalCartera = lista.reduce((acc, r) => acc + (r.saldoReal > 0 ? r.saldoReal : 0), 0);
  const totalAnticipos = lista.reduce((acc, r) => acc + (r.saldoReal < 0 ? Math.abs(r.saldoReal) : 0), 0);
  // Conteo por estado sobre TODAS las unidades (independiente de los demás filtros)
  const conteoEstados = useMemo(() => {
    let MORA = 0, FAVOR = 0, ALDIA = 0;
    residentes.forEach(r => {
      const sd = deudas.filter(d => d.residente_id === r.id && esVisibleEnConsulta(d)).reduce((a, d) => a + calcularValorDeudaHoy(d), 0);
      if (sd > 0) MORA++; else if (sd < 0) FAVOR++; else ALDIA++;
    });
    return { TODOS: residentes.length, MORA, FAVOR, ALDIA };
  }, [residentes, deudas]);
  const ctMorosos = conteoEstados.MORA;

  async function guardarCargoManual(e: React.FormEvent) {
    e.preventDefault();
    if (!formManual.residente_id || !formManual.valor) return;
    setLoading(true);
    const [anio, mesNum] = formManual.mes.split("-");
    const mesesNombres = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
    const periodoTexto = `${mesesNombres[parseInt(mesNum) - 1]} ${anio}`;
    const conceptoFinal = `${formManual.concepto.toUpperCase()} (${periodoTexto})`;
    const monto = parseFloat(formManual.valor);
    const { error } = await supabase.from("deudas_residentes").insert([{
      residente_id: parseInt(formManual.residente_id),
      concepto_nombre: conceptoFinal,
      monto_original: monto, saldo_pendiente: monto,
      precio_m1: monto, precio_m2: monto, precio_m3: monto,
      fecha_vencimiento: `${formManual.mes}-01`
    }]);
    if (!error) {
      setShowManualModal(false);
      cargarInformacion();
      setFormManual({ residente_id: "", concepto: "", mes: formManual.mes, valor: "" });
      setBusquedaManual("");
    }
    setLoading(false);
  }

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <CargandoInline acento={acento} mensaje="Cargando cartera" />
    </div>
  );

  const txtAcento = textoSobre(acento);
  const pl = (n: number, s: string, p: string) => (n === 1 ? s : p);
  const pctMora = residentes.length ? Math.round((ctMorosos / residentes.length) * 100) : 0;
  const estados = [
    { key: "TODOS", label: "Todos", Icon: LayoutGrid },
    { key: "MORA", label: "En mora", Icon: Clock },
    { key: "FAVOR", label: "A favor", Icon: Layers },
    { key: "ALDIA", label: "Paz y salvo", Icon: ShieldCheck },
  ];
  const campoClaro = "w-full h-10 bg-slate-50 border border-slate-200 rounded-xl text-[11px] sm:text-xs font-bold text-slate-700 outline-none focus:bg-white focus:border-[var(--accent)] transition-all placeholder:text-slate-400 placeholder:font-normal";

  return (
    <div className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800" style={{ ["--accent" as any]: acento }}>

      {/* ══════════════════════════════════════════════════════════════
          CARTERA EN CALLE — panel oscuro con KPIs
      ══════════════════════════════════════════════════════════════ */}
      <section className={`relative rounded-2xl overflow-hidden ring-1 ring-white/[0.08] ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
        {/* Resplandores tenues del acento (los mismos del sidebar) sobre el negro puro */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(55% 90% at 100% 0%, ${hexToRgba(acento, 0.10)}, transparent 70%), radial-gradient(45% 80% at 0% 100%, ${hexToRgba(acento, 0.08)}, transparent 70%)` }} />

        <div className="relative overflow-hidden flex items-center gap-2.5 sm:gap-3.5 px-3 sm:px-5 py-2.5 sm:py-3 border-b border-white/[0.07]">
          <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-60" />
          <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
            <Building2 className="w-[18px] h-[18px] sm:w-5 sm:h-5" style={{ color: txtAcento }} />
          </div>
          <span className="relative w-px h-7 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0 flex-1">
            <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight truncate">Cartera en Calle</h2>
            <p className="hidden sm:block text-slate-400 text-xs font-medium mt-0.5 truncate">Resumen de la cartera y estado de las unidades</p>
          </div>
          <div className="relative hidden sm:flex items-center gap-2 border px-3 py-1.5 rounded-full shrink-0"
            style={{ borderColor: hexToRgba(acento, 0.4), backgroundColor: hexToRgba(acento, 0.1) }}>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: acento }} />
            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: acento }}>{residentes.length} unidades</span>
          </div>
        </div>

        <div className="relative p-2.5 sm:p-3 grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
          <KpiOscuro className="col-span-2 lg:col-span-1" icono={Wallet} color={acento} label="Cartera en calle"
            valor={`$${totalCartera.toLocaleString("es-CO")}`}
            sub={hayFiltrosActivos ? "Según los filtros aplicados" : "Total por cobrar hoy"} />
          <KpiOscuro icono={Layers} color="#34d399" label="Saldos a favor"
            valor={`$${totalAnticipos.toLocaleString("es-CO")}`}
            sub="Anticipos disponibles" />
          <KpiOscuro icono={Home} color="#fb7185" label="Unidades morosas"
            valor={<>{ctMorosos}<span className="text-xs sm:text-sm font-bold text-slate-400"> / {residentes.length}</span></>}
            sub={`${pctMora}% de las unidades`} />
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          FILTROS — tarjeta clara con hojas
      ══════════════════════════════════════════════════════════════ */}
      <section className="relative bg-white rounded-2xl border border-slate-200 shadow-sm z-[40]">
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          <HojasMarca color={acento} className="top-0 right-0 h-[56px] sm:h-[72px] rotate-180 opacity-70" />
        </div>

        <div className="relative p-3 sm:p-4 space-y-2.5 sm:space-y-3">

          {/* Fila 1: título · buscador · acciones */}
          <div className="flex flex-wrap lg:flex-nowrap items-center gap-2.5 sm:gap-3">

            {/* Título + contador */}
            <div className="order-1 flex-1 min-w-0 lg:flex-none lg:w-[215px] flex items-center gap-2.5">
              <div className="hidden sm:flex w-10 h-10 rounded-xl items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
                <SlidersHorizontal size={18} style={{ color: acento }} />
              </div>
              <div className="min-w-0">
                <h3 className="text-[15px] sm:text-base font-black text-slate-900 tracking-tight leading-tight truncate"><span className="sm:hidden">Unidades</span><span className="hidden sm:inline">Buscar unidades</span></h3>
                <div className="flex items-center gap-2 mt-0.5 min-w-0">
                  <p className="text-[10.5px] sm:text-[11px] text-slate-400 font-semibold truncate">
                    {lista.length} de {residentes.length} {pl(residentes.length, "unidad", "unidades")}
                  </p>
                  {hayFiltrosActivos && (
                    <button onClick={limpiarFiltros}
                      className="shrink-0 flex items-center gap-1 text-[9px] font-black uppercase tracking-wide px-2 py-0.5 rounded-md border transition-all active:scale-95 hover:opacity-80"
                      style={{ color: acento, borderColor: hexToRgba(acento, 0.35), backgroundColor: hexToRgba(acento, 0.08) }}>
                      <X size={10} /> Limpiar
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Acciones */}
            {role !== "contador" && (
              <div className="order-2 lg:order-3 flex gap-2 shrink-0">
                <button onClick={abrirNuevoResidente}
                  className="h-9 sm:h-10 flex items-center justify-center gap-1.5 px-2.5 sm:px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl font-black uppercase tracking-wide text-[10px] transition-all active:scale-95 whitespace-nowrap">
                  <UserPlus size={14} />
                  <span className="hidden sm:inline">Nuevo residente</span>
                  <span className="sm:hidden">Residente</span>
                </button>
                <button onClick={() => setShowManualModal(true)}
                  className="h-9 sm:h-10 flex items-center justify-center gap-1.5 px-2.5 sm:px-4 rounded-xl font-black uppercase tracking-wide text-[10px] transition-all active:scale-95 hover:opacity-90 whitespace-nowrap"
                  style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 10px 20px -12px ${hexToRgba(acento, 0.6)}` }}>
                  <Plus size={14} />
                  <span className="hidden sm:inline">Cargo manual</span>
                  <span className="sm:hidden">Cargo</span>
                </button>
              </div>
            )}

            {/* Buscador (+ botón de filtros en celular) */}
            <div className="order-3 lg:order-2 w-full lg:w-auto lg:flex-1 flex gap-2">
              <div className="relative flex-1 min-w-0 group">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors pointer-events-none" size={16} />
                <input
                  placeholder="Nombre, unidad (5-101) o N° de recibo…"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-full h-11 lg:h-10 pl-10 pr-3 font-bold text-slate-900 text-[13px] sm:text-sm outline-none bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-400 placeholder:font-normal focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all"
                  style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
                />
              </div>
              <button type="button" onClick={() => setMasFiltros(v => !v)} aria-label="Más filtros" aria-expanded={masFiltros}
                className="sm:hidden relative w-11 h-11 shrink-0 flex items-center justify-center rounded-xl border transition-all active:scale-95"
                style={masFiltros || masActivos > 0
                  ? { backgroundColor: hexToRgba(acento, 0.12), borderColor: hexToRgba(acento, 0.45), color: oscurecerHex(acento) }
                  : { backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#64748b" }}>
                <ArrowUpDown size={17} />
                {masActivos > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-black leading-none"
                    style={{ backgroundColor: acento, color: txtAcento }}>{masActivos}</span>
                )}
              </button>
            </div>

          </div>

          {/* Fila 2: estado · filtros */}
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-2.5 sm:gap-3">

            {/* Estado */}
            <div className="order-4 w-full xl:w-auto flex gap-0.5 sm:gap-1 bg-slate-100 p-1 rounded-xl overflow-x-auto no-scrollbar">
              {estados.map(({ key, label, Icon }) => {
                const activo = filtroEstado === key;
                return (
                  <button key={key} onClick={() => setFiltroEstado(key)}
                    className="h-9 flex-1 xl:flex-none shrink-0 flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3.5 rounded-lg text-[10.5px] sm:text-xs font-black whitespace-nowrap transition-all active:scale-[0.97]"
                    style={activo ? { backgroundColor: acento, color: txtAcento } : { color: "#64748b" }}>
                    <Icon size={14} className="shrink-0 hidden sm:block" />
                    {key === "ALDIA" ? (
                      <>
                        {/* En pantallas muy angostas (<380 px) se acorta para que los 4 estados quepan sin scroll */}
                        <span className="min-[380px]:hidden">Al día</span>
                        <span className="hidden min-[380px]:inline">{label}</span>
                      </>
                    ) : <span>{label}</span>}
                    <span className="text-[10px] tabular-nums px-1 sm:px-1.5 py-0.5 rounded-md leading-none shrink-0"
                      style={activo ? { backgroundColor: "rgba(255,255,255,0.22)" } : { backgroundColor: "#e2e8f0", color: "#64748b" }}>
                      {conteoEstados[key as keyof typeof conteoEstados]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Más filtros (en celular se abren con el botón del buscador) */}
            <div className={`order-5 w-full xl:w-auto xl:flex-1 grid-cols-2 sm:grid-cols-4 gap-2 ${masFiltros ? "grid" : "hidden sm:grid"}`}>
              <Desplegable icono={Building2} valor={filtroTorre} onChange={setFiltroTorre} acento={acento}
                opciones={[
                  { value: "TODAS", label: "Todas las torres" },
                  { value: "Torre 5", label: "Torre 5" }, { value: "Torre 6", label: "Torre 6" },
                  { value: "Torre 7", label: "Torre 7" }, { value: "Torre 8", label: "Torre 8" },
                  { value: "Torre 1", label: "Torre 1" },
                ]} />
              <Desplegable icono={ArrowUpDown} valor={ordenarPor} onChange={setOrdenarPor} acento={acento} alineacion="der"
                opciones={[
                  { value: "torre", label: "Torre / Apto" }, { value: "nombre", label: "Nombre A-Z" },
                  { value: "monto_desc", label: "Mayor deuda" }, { value: "monto_asc", label: "Menor deuda" },
                ]} />
              <Desplegable icono={Car} valor={filtroVehiculo} onChange={setFiltroVehiculo} acento={acento}
                opciones={[
                  { value: "TODOS", label: "Con o sin vehículo" },
                  { value: "CON", label: "Con vehículo" }, { value: "SIN", label: "Sin vehículo" },
                ]} />
              <div className="relative">
                <DollarSign className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input type="number" inputMode="numeric" placeholder="Saldo mínimo" value={montoMinimo}
                  onChange={(e) => setMontoMinimo(e.target.value)}
                  className={`${campoClaro} pl-8 pr-3`} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════
          TARJETAS DE UNIDADES
      ══════════════════════════════════════════════════════════════ */}
      {lista.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-slate-200 rounded-2xl bg-white">
          <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <LayoutGrid size={24} className="text-slate-300" />
          </div>
          <p className="text-sm font-bold text-slate-500">No se encontraron unidades</p>
          {hayFiltrosActivos && (
            <button onClick={limpiarFiltros} className="mt-3 text-[10px] font-black uppercase tracking-widest hover:opacity-80" style={{ color: acento }}>
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6 sm:space-y-8">
          {grupos.map(g => (
            <section key={g.torre} aria-label={g.torre}>
              {/* Categoría: Torre 5, Torre 6… */}
              <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                <span className="w-1 h-5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-none shrink-0">{g.torre}</h2>
                <span className="shrink-0 text-[9.5px] sm:text-[10px] font-black uppercase tracking-wide px-2 sm:px-2.5 py-1 rounded-lg"
                  style={{ backgroundColor: hexToRgba(acento, 0.12), color: oscurecerHex(acento) }}>
                  {g.items.length} {pl(g.items.length, "unidad", "unidades")}
                </span>
                {g.moras > 0 && (
                  <span className="shrink-0 text-[9.5px] sm:text-[10px] font-black uppercase tracking-wide px-2 sm:px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600">
                    {g.moras} en mora<span className="hidden sm:inline"> · ${g.cartera.toLocaleString("es-CO")}</span>
                  </span>
                )}
                <span className="h-px flex-1 min-w-2 bg-slate-200" />
              </div>

              <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
                {g.items.map(res => {
                  const esMora = res.saldoReal > 0;
                  const esFavor = res.saldoReal < 0;
                  const torreNum = res.torre.replace("Torre ", "T");
                  const tinta = oscurecerHex(acento);
                  const esTorre1 = res.torre === "Torre 1";
                  // Color por estado: mora (rojo), a favor (verde), paz y salvo (acento)
                  const tono = esMora
                    ? { fg: "#be123c", bg: "rgba(225,29,72,0.10)", dot: "#e11d48", etiqueta: "En mora" }
                    : esFavor
                      ? { fg: "#047857", bg: "rgba(16,185,129,0.12)", dot: "#10b981", etiqueta: "A favor" }
                      : { fg: tinta, bg: hexToRgba(acento, 0.14), dot: acento, etiqueta: "Paz y salvo" };
                  const vehiculos = [
                    { Icon: CarIcon, count: res.carros || 0, label: "Carros" },
                    { Icon: MotoIcon, count: res.motos || 0, label: "Motos" },
                    { Icon: BikeIcon, count: res.bicis || 0, label: "Bicicletas" },
                  ];

                  return (
                    <div key={res.id}
                      className="@container relative flex flex-col min-w-0 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm hover:shadow-lg transition-shadow duration-300">
                      <HojasTarjeta color={acento} posicion="arriba-der" escala={0.45} />

                      <div className="relative z-10 flex flex-col flex-1 gap-2.5 p-3 @[300px]:p-3.5">
                        {/* Unidad + estado · acciones */}
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="shrink-0 px-2.5 py-1 rounded-md font-black text-[11px] @[300px]:text-xs text-white whitespace-nowrap bg-black">
                              {formatearUnidad(torreNum, res.apartamento, config.formatoUnidad)}
                            </span>
                            <span className="shrink-0 inline-flex items-center gap-1.5 text-[9px] @[300px]:text-[10px] font-black uppercase tracking-wide px-2 @[300px]:px-2.5 py-1 rounded-md whitespace-nowrap"
                              style={{ backgroundColor: tono.bg, color: tono.fg }}>
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: tono.dot }} />
                              {/* entre ~1024 y 1150 px la tarjeta es muy angosta: solo queda el punto de color */}
                              <span className="lg:max-[1149px]:hidden">{tono.etiqueta}</span>
                            </span>
                          </div>
                          {role !== "contador" && (
                            <div className="flex items-center gap-1 shrink-0 ml-auto">
                              <button title="Editar residente" aria-label="Editar residente" onClick={() => abrirEditarResidente(res)}
                                className="w-7 h-7 @[300px]:w-8 @[300px]:h-8 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-500 shadow-sm hover:text-[var(--accent)] hover:border-[var(--accent)] transition-colors">
                                <Edit size={14} />
                              </button>
                              <button title="Eliminar residente" aria-label="Eliminar residente" onClick={() => eliminarResidente(res)}
                                className="w-7 h-7 @[300px]:w-8 @[300px]:h-8 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-500 shadow-sm hover:text-rose-500 hover:border-rose-200 transition-colors">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Nombre (máx. 2 líneas) */}
                        <h3 title={res.nombre} className="font-black text-[13.5px] @[300px]:text-sm leading-tight uppercase tracking-tight text-slate-900 line-clamp-2">
                          {res.nombre}
                        </h3>

                        <div className="mt-auto flex flex-col gap-2.5">
                          {/* Saldo · vehículos */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Wallet size={22} strokeWidth={1.8} className="hidden @[260px]:block shrink-0" style={{ color: tono.fg }} />
                            <p title={esMora ? "Deuda" : esFavor ? "Saldo a favor" : "Paz y salvo"}
                              className="flex-1 min-w-0 truncate font-black tabular-nums leading-none text-[18px] @[260px]:text-[22px] @[360px]:text-[26px]"
                              style={{ color: tono.fg }}>
                              ${Math.abs(res.saldoReal).toLocaleString("es-CO")}
                            </p>
                            {!esTorre1 && (
                              <div className="shrink-0 self-stretch flex items-center gap-2 @[300px]:gap-3 pl-2.5 @[300px]:pl-3 border-l" style={{ borderColor: hexToRgba(acento, 0.28) }}>
                                {vehiculos.map((v, i) => {
                                  const activo = v.count > 0;
                                  return (
                                    <span key={i} title={`${v.label}: ${v.count}`} className="flex flex-col items-center gap-0.5 leading-none">
                                      <span className={activo ? "" : "text-slate-300"} style={activo ? { color: tinta } : undefined}><v.Icon size={18} /></span>
                                      <span className={`text-xs font-black tabular-nums ${activo ? "text-slate-800" : "text-slate-300"}`}>{v.count}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Acciones: 2×2 en tarjetas muy angostas; 4 en fila en el resto */}
                          <div className="grid grid-cols-2 @[260px]:grid-cols-4 gap-1.5">
                            <BotonMini icono={FileText} texto="Estado" titulo="Estado de cuenta" onClick={() => setResidenteDetalle(res)} acento={acento} tinta={tinta} />
                            <BotonMini icono={DollarSign} texto="Cobro" titulo="Cuenta de cobro" onClick={() => setCobroResidente(res)} acento={acento} tinta={tinta} disabled={!esMora} />
                            <BotonMini icono={Receipt} texto="Recibos" titulo="Historial de recibos" onClick={() => { setReciboAutoAbrir(null); setRecibosResidente(res); }} acento={acento} tinta={tinta} />
                            <BotonMini icono={History} texto="Pagos" titulo="Historial de pagos" onClick={() => setHistorialResidente(res)} acento={acento} tinta={tinta} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ── MODALES ─────────────────────────────────────────────────── */}
      {residenteDetalle && (
        <EstadoCuenta
          residente={residenteDetalle}
          deudas={deudas.filter(d => d.residente_id === residenteDetalle.id)}
          onClose={() => setResidenteDetalle(null)}
        />
      )}
      {cobroResidente && (
        <CuentaCobro
          residente={cobroResidente}
          deudas={deudas.filter(d => d.residente_id === cobroResidente.id)}
          onClose={() => setCobroResidente(null)}
        />
      )}
      {historialResidente && (
        <HistorialPagosAnual residente={historialResidente} onClose={() => setHistorialResidente(null)} />
      )}
      {recibosResidente && (
        <HistorialRecibos
          residente={recibosResidente}
          reciboDestacado={reciboAutoAbrir}
          onClose={() => { setRecibosResidente(null); setReciboAutoAbrir(null); }}
        />
      )}
      {showResidenteModal && (
        <ResidenteFormModal
          key={residenteEditando?.id ?? "nuevo"}
          role={role}
          residenteEditando={residenteEditando}
          residentesExistentes={residentes}
          onClose={() => setShowResidenteModal(false)}
          onGuardado={cargarInformacion}
        />
      )}

      {/* ── MODAL CARGO MANUAL ──────────────────────────────────────── */}
      {showManualModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-300">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">

            <div className="relative overflow-hidden flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08] shrink-0" style={{ background: FONDO_OSCURO }}>
              <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
              <div className="relative flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
                  <Plus size={18} style={{ color: txtAcento }} strokeWidth={2.5} />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-white text-sm sm:text-base leading-tight">Cargar obligación manual</h3>
                  <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium mt-0.5 truncate">Gestión extraordinaria de cartera</p>
                </div>
              </div>
              <button onClick={() => { setShowManualModal(false); setBusquedaManual(""); }} aria-label="Cerrar"
                className="relative h-10 w-10 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={guardarCargoManual} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">

              {/* Unidad responsable */}
              <div className="relative group">
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1 mb-1.5 block">Unidad responsable</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[var(--accent)] transition-colors" size={16} />
                  <input
                    className="w-full h-12 bg-slate-50 border border-slate-200 pl-11 pr-10 rounded-xl outline-none font-bold text-sm focus:bg-white focus:border-[var(--accent)] transition-all placeholder:text-slate-400 placeholder:font-normal"
                    placeholder="Busca por nombre o apto (ej: 5-101)"
                    value={formManual.residente_id
                      ? `${residentes.find(r => r.id === Number(formManual.residente_id))?.nombre} | ${formatearUnidad(`T${residentes.find(r => r.id === Number(formManual.residente_id))?.torre.slice(-1)}`, residentes.find(r => r.id === Number(formManual.residente_id))?.apartamento, config.formatoUnidad)}`
                      : busquedaManual}
                    onChange={(e) => {
                      setBusquedaManual(e.target.value);
                      setFormManual({ ...formManual, residente_id: "" });
                    }}
                  />
                  {formManual.residente_id && (
                    <button type="button" aria-label="Quitar unidad"
                      onClick={() => { setFormManual({ ...formManual, residente_id: "" }); setBusquedaManual(""); }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-rose-400 hover:bg-rose-50">
                      <X size={14} />
                    </button>
                  )}
                </div>
                {busquedaManual && !formManual.residente_id && (
                  <div className="absolute top-[105%] left-0 right-0 bg-white border border-slate-200 z-[1000] max-h-52 overflow-y-auto shadow-2xl rounded-xl py-1.5 animate-in slide-in-from-top-2">
                    {residentes.filter(r => {
                      const term = busquedaManual.toLowerCase().trim();
                      if (term.includes("-")) {
                        const [t, a] = term.split("-");
                        return r.torre.includes(t) && r.apartamento.startsWith(a);
                      }
                      return r.nombre.toLowerCase().includes(term) || r.apartamento.includes(term);
                    }).slice(0, 5).map(r => (
                      <button key={r.id} type="button"
                        onClick={() => { setFormManual({ ...formManual, residente_id: r.id.toString() }); setBusquedaManual(""); }}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors">
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-black text-slate-700 uppercase truncate">{r.nombre}</span>
                          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">{r.torre}</span>
                        </div>
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black shrink-0"
                          style={{ backgroundColor: hexToRgba(acento, 0.1), color: oscurecerHex(acento) }}>
                          Apto {r.apartamento}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Concepto */}
              <div>
                <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1 mb-1.5 block">Descripción del cargo</label>
                <input
                  className="w-full h-12 bg-slate-50 border border-slate-200 px-4 rounded-xl outline-none font-bold text-sm uppercase focus:bg-white focus:border-[var(--accent)] transition-all placeholder:text-slate-400 placeholder:font-normal"
                  placeholder="EJ: MULTA POR RUIDO"
                  value={formManual.concepto}
                  onChange={(e) => setFormManual({ ...formManual, concepto: e.target.value })}
                  required
                />
              </div>

              {/* Periodo + valor */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1 mb-1.5 block">Periodo</label>
                  <div className="relative">
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={14} />
                    <input type="month"
                      className="w-full h-12 bg-slate-50 border border-slate-200 pl-9 pr-2 rounded-xl font-bold text-xs outline-none focus:bg-white focus:border-[var(--accent)] transition-all"
                      value={formManual.mes}
                      onChange={(e) => setFormManual({ ...formManual, mes: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="text-[9px] font-black text-rose-500 uppercase tracking-widest ml-1 mb-1.5 block">Valor</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 text-rose-400 pointer-events-none" size={14} />
                    <input type="number" inputMode="numeric" placeholder="0"
                      className="w-full h-12 bg-rose-50 border border-rose-100 pl-9 pr-3 rounded-xl font-black text-sm text-rose-600 outline-none focus:bg-white focus:border-rose-300 transition-all placeholder:text-rose-300"
                      value={formManual.valor}
                      onChange={(e) => setFormManual({ ...formManual, valor: e.target.value })} required />
                  </div>
                </div>
              </div>

              <button type="submit"
                className="w-full h-12 rounded-xl font-black uppercase text-[11px] tracking-[0.15em] active:scale-[0.98] hover:opacity-90 transition-all flex items-center justify-center gap-2.5"
                style={{ backgroundColor: acento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(acento, 0.6)}` }}>
                {loading ? <Loader2 className="animate-spin" size={16} /> : <>Guardar en cartera <ChevronRight size={15} /></>}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}