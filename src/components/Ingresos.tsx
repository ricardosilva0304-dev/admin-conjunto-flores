"use client";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import ReciboCaja from "./ReciboCaja";
import CuentaCobro from "./CuentaCobro";
import HistorialPagosAnual from "./HistorialPagosAnual";
import HistorialRecibos from "./HistorialRecibos";
import ImpresionRecibosLote from "./ImpresionRecibosLote";
import { cargarTarifas, conceptoDelMes, type Tarifa } from "@/lib/tarifas";
import { calcularValorDeudaHoy, formatPeriodo, fechaColStr, mesColStr, hoyCol, formatearUnidad, hexToRgba, calcularInteresMora, periodoOrdenDeuda, limpiarNombreInteresDuplicado } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { oscurecerHex } from "./HojasDecorativas";
import { HeaderLeaves } from "./ui/BrandDecor";
import {
  Search, Wallet, Loader2, X, Receipt, Printer,
  Calendar, ChevronRight, Hash, CreditCard,
  CheckCircle2, Plus, DollarSign, Clock,
  Trash2, AlertCircle, Pencil,
  ShieldCheck, Banknote, TrendingUp, Lock,
  AlertTriangle, Percent, XCircle,
  ScrollText, FileText, History, ChevronDown,
  Users, Home, Layers, Landmark,
  Coins, ArrowLeftRight, ReceiptText, FileDigit, WalletCards, Info, RefreshCcwDot, Check
} from "lucide-react";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// Mismo oscuro del AppHeader (y del Sidebar) para que todo quede igualado.
const FONDO_OSCURO = "#000"; // negro puro, igual que el resto de cabeceras
// Negro puro del panel "Centro de Recaudo": exactamente el mismo del sidebar.
const FONDO_PANEL = "#000";
const SOMBRA_OSCURA = "shadow-[0_10px_30px_-12px_rgba(15,23,42,0.5)]";

// Hojas del AppHeader dibujadas a su proporción real (150×56): así nunca se recortan,
// sin importar el alto de la tarjeta. Tamaño por clases (h-*), posición por `className`.
function HojasMarca({ color, className = "" }: { color: string; className?: string }) {
  return (
    <div aria-hidden="true" className={`absolute pointer-events-none select-none aspect-[150/56] ${className}`}>
      <HeaderLeaves color={color} className="w-full h-full" />
    </div>
  );
}

// Encabezado oscuro de los modales (mismo oscuro y hojas del AppHeader / Sidebar).
function ModalEncabezado({ acento, icono, titulo, subtitulo, onClose, fondo = FONDO_OSCURO }: {
  acento: string; icono: React.ReactNode; titulo: string; subtitulo?: string; onClose: () => void; fondo?: string;
}) {
  return (
    <div className="relative overflow-hidden shrink-0 flex items-center gap-3 px-4 sm:px-5 py-4 border-b border-white/[0.07]" style={{ background: fondo }}>
      <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-60" />
      <span className="relative w-1 h-9 rounded-full shrink-0" style={{ backgroundColor: acento }} />
      <span className="relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-white/[0.06] ring-1 ring-white/[0.07]" style={{ color: acento }}>
        {icono}
      </span>
      <div className="relative min-w-0 flex-1">
        <h3 className="text-white font-bold text-[16px] sm:text-lg leading-tight tracking-normal truncate">{titulo}</h3>
        {subtitulo && <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 truncate">{subtitulo}</p>}
      </div>
      <button type="button" onClick={onClose} aria-label="Cerrar"
        className="relative shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.07] text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all">
        <X size={17} />
      </button>
    </div>
  );
}

// Menú desplegable personalizado (año / concepto) del modal de intereses.
// El panel se dibuja en un portal con posición fija para que el modal
// (overflow-hidden) no lo recorte; se abre hacia arriba si abajo no cabe.
interface OpcionFiltro { valor: string; etiqueta: string; cuenta?: number }

function SelectFiltro({ caption, valor, opciones, onChange, tinta, className = "" }: {
  caption: string; valor: string; opciones: OpcionFiltro[]; onChange: (v: string) => void; tinta: string; className?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; maxH: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const calcular = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const vw = window.innerWidth, vh = window.innerHeight;
    const ancho = Math.min(Math.max(r.width, 230), vw - 16);
    const left = Math.min(Math.max(8, r.left), vw - ancho - 8);
    const abajo = vh - r.bottom - 12, arriba = r.top - 12;
    const haciaArriba = abajo < 220 && arriba > abajo;
    const maxH = Math.max(160, Math.min(320, haciaArriba ? arriba : abajo));
    setPos(haciaArriba
      ? { bottom: vh - r.top + 6, left, width: ancho, maxH }
      : { top: r.bottom + 6, left, width: ancho, maxH });
  }, []);

  useEffect(() => {
    if (!abierto) return;
    calcular();
    const cerrarFuera = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setAbierto(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setAbierto(false); } };
    window.addEventListener("resize", calcular);
    window.addEventListener("scroll", calcular, true);
    document.addEventListener("pointerdown", cerrarFuera);
    document.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("resize", calcular);
      window.removeEventListener("scroll", calcular, true);
      document.removeEventListener("pointerdown", cerrarFuera);
      document.removeEventListener("keydown", esc);
    };
  }, [abierto, calcular]);

  const actual = opciones.find(o => o.valor === valor) || opciones[0];

  return (
    <div className={className}>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        onClick={() => setAbierto(a => !a)}
        className={`w-full flex items-center gap-2 text-left bg-white border rounded-xl pl-3.5 pr-3 py-2 transition-all active:scale-[0.99] ${abierto ? "border-slate-800 shadow-sm" : "border-slate-200 hover:border-slate-300"}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[8.5px] font-black text-slate-400 uppercase tracking-[0.16em] leading-none">{caption}</span>
          <span className="block text-[12.5px] font-black text-slate-800 uppercase leading-tight mt-1 truncate">{actual?.etiqueta}</span>
        </span>
        {actual?.cuenta !== undefined && (
          <span className="shrink-0 text-[10px] font-black text-slate-500 bg-slate-100 rounded-md px-1.5 py-0.5 tabular-nums">{actual.cuenta}</span>
        )}
        <ChevronDown size={15} className={`shrink-0 text-slate-400 transition-transform duration-200 ${abierto ? "rotate-180" : ""}`} />
      </button>

      {abierto && pos && typeof document !== "undefined" && createPortal(
        <div
          ref={panelRef}
          role="listbox"
          className="fixed z-[700] bg-white border border-slate-200 rounded-2xl shadow-[0_20px_40px_-12px_rgba(15,23,42,0.35)] p-1.5 overflow-y-auto animate-in fade-in zoom-in-95 duration-150"
          style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxH }}
        >
          {opciones.map(o => {
            const activa = o.valor === valor;
            return (
              <button
                key={o.valor}
                type="button"
                role="option"
                aria-selected={activa}
                onClick={() => { onChange(o.valor); setAbierto(false); }}
                className="w-full flex items-center gap-2.5 text-left rounded-xl px-3 py-2.5 hover:bg-slate-50 active:bg-slate-100 transition-colors"
              >
                <span className="w-4 shrink-0 flex items-center justify-center" style={{ color: tinta }}>
                  {activa && <Check size={15} strokeWidth={3} />}
                </span>
                <span className={`min-w-0 flex-1 text-[12px] uppercase leading-tight break-words ${activa ? "font-black text-slate-900" : "font-bold text-slate-600"}`}>{o.etiqueta}</span>
                {o.cuenta !== undefined && (
                  <span className="shrink-0 text-[10.5px] font-bold text-slate-400 tabular-nums">{o.cuenta}</span>
                )}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

export default function Ingresos({ role }: { role?: string }) {
  const { config } = useConfigGlobal();
  const acento = config.colorAcento;
  const tintaAcento = oscurecerHex(acento); // versión oscura del acento para textos sobre fondo claro
  const [residentes, setResidentes] = useState<any[]>([]);
  const [deudas, setDeudas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [datosRecibo, setDatosRecibo] = useState<any>(null);
  const [busqueda, setBusqueda] = useState("");
  const [resSeleccionado, setResSeleccionado] = useState<any>(null);
  const resSeleccionadoRef = useRef<any>(null);

  const [formRecibo, setFormRecibo] = useState({
    numero: "",
    fecha: fechaColStr(),
    metodo: "Transferencia",
    referencia: "",
    fechaTransaccion: fechaColStr(),
  });
  const [abonos, setAbonos] = useState<{ [key: string]: string }>({});

  // Pago que el residente reportó desde el portal ("Ya pagué"): se precarga para registrarlo con un clic
  const [reporte, setReporte] = useState<{ id: number; monto: number } | null>(null);
  const reporteRef = useRef<{ id: number; monto: number } | null>(null);
  const [eliminandoId, setEliminandoId] = useState<number | null>(null);

  // ── CARGO MANUAL ──────────────────────────────────────────────────────────
  const [showManualModal, setShowManualModal] = useState(false);
  const [guardandoManual, setGuardandoManual] = useState(false);
  const [formManual, setFormManual] = useState({
    concepto: "",
    mes: mesColStr(),
    valor: "",
  });

  // ── INTERESES DE MORA ─────────────────────────────────────────────────────
  const [tasasMora, setTasasMora] = useState<Record<string, number>>({});
  const [showInteresesModal, setShowInteresesModal] = useState(false);
  const [seleccionIntereses, setSeleccionIntereses] = useState<Record<number, boolean>>({});
  const [guardandoIntereses, setGuardandoIntereses] = useState(false);
  // Filtros del modal, para ubicar rápido lo que debe cada residente
  // (ej: solo Administración, solo Parqueadero Carro, solo deudas de 2025).
  const [filtroConceptoIntereses, setFiltroConceptoIntereses] = useState("TODOS");
  const [filtroAnioIntereses, setFiltroAnioIntereses] = useState("TODOS");

  async function cargarTasasMora() {
    const { data } = await supabase.from("tasas_mora_historico").select("mes, tasa_ea");
    if (data) {
      const mapa: Record<string, number> = {};
      data.forEach((t: any) => { mapa[t.mes] = Number(t.tasa_ea); });
      setTasasMora(mapa);
    }
  }

  // Obligaciones de la unidad seleccionada que sí pueden generar interés:
  // deben estar vencidas y no ser ya un cargo de interés (para no cobrar
  // interés sobre interés).
  const deudasConMora = useMemo(
    () => deudas.filter(d => !d.es_interes && d.fecha_vencimiento && d.fecha_vencimiento < fechaColStr()),
    [deudas]
  );

  const calculosIntereses = useMemo(() => {
    const mapa: Record<number, ReturnType<typeof calcularInteresMora>> = {};
    deudasConMora.forEach(d => { mapa[d.id] = calcularInteresMora(d, tasasMora); });
    return mapa;
  }, [deudasConMora, tasasMora]);

  // Nombre "base" del concepto, sin el periodo entre paréntesis, para poder
  // agrupar "ADMINISTRACIÓN (AGOSTO 2026)" y "ADMINISTRACIÓN (JULIO 2026)"
  // bajo un mismo filtro: "ADMINISTRACIÓN".
  const conceptoBaseIntereses = useCallback((nombre: string) => {
    return (nombre || "").replace(/\s*\([^)]*\)\s*$/, "").trim() || "OTROS";
  }, []);

  // Año de la obligación (del mes causado o, si no aplica, del vencimiento),
  // para poder filtrar "solo deudas de 2025", "solo deudas de 2026", etc.
  const anioDeuda = useCallback((d: any) => {
    const fechaStr = d.causaciones_globales?.mes_causado || d.fecha_vencimiento?.substring(0, 7);
    return fechaStr ? fechaStr.substring(0, 4) : null;
  }, []);

  const conceptosDisponiblesIntereses = useMemo(() => {
    const set = new Set<string>();
    deudasConMora.forEach(d => {
      const nombre = d.causaciones_globales?.concepto_nombre || d.concepto_nombre;
      set.add(conceptoBaseIntereses(nombre));
    });
    return Array.from(set).sort();
  }, [deudasConMora, conceptoBaseIntereses]);

  const aniosDisponiblesIntereses = useMemo(() => {
    const set = new Set<string>();
    deudasConMora.forEach(d => { const a = anioDeuda(d); if (a) set.add(a); });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [deudasConMora, anioDeuda]);

  const nombreConceptoDeuda = useCallback(
    (d: any) => conceptoBaseIntereses(d.causaciones_globales?.concepto_nombre || d.concepto_nombre),
    [conceptoBaseIntereses]
  );

  // Más recientes primero (igual que la Cuenta de Cobro).
  const deudasConMoraFiltradas = useMemo(() => {
    return deudasConMora
      .filter(d => {
        if (filtroConceptoIntereses !== "TODOS" && nombreConceptoDeuda(d) !== filtroConceptoIntereses) return false;
        if (filtroAnioIntereses !== "TODOS" && anioDeuda(d) !== filtroAnioIntereses) return false;
        return true;
      })
      .sort((a, b) => periodoOrdenDeuda(b).localeCompare(periodoOrdenDeuda(a)));
  }, [deudasConMora, filtroConceptoIntereses, filtroAnioIntereses, nombreConceptoDeuda, anioDeuda]);

  // Contadores de los chips: cada grupo cuenta según el OTRO filtro activo.
  const conteoPorAnioIntereses = useMemo(() => {
    const m: Record<string, number> = {};
    deudasConMora.forEach(d => {
      if (filtroConceptoIntereses !== "TODOS" && nombreConceptoDeuda(d) !== filtroConceptoIntereses) return;
      const a = anioDeuda(d); if (a) m[a] = (m[a] || 0) + 1;
    });
    return m;
  }, [deudasConMora, filtroConceptoIntereses, nombreConceptoDeuda, anioDeuda]);

  const conteoPorConceptoIntereses = useMemo(() => {
    const m: Record<string, number> = {};
    deudasConMora.forEach(d => {
      if (filtroAnioIntereses !== "TODOS" && anioDeuda(d) !== filtroAnioIntereses) return;
      const c = nombreConceptoDeuda(d); m[c] = (m[c] || 0) + 1;
    });
    return m;
  }, [deudasConMora, filtroAnioIntereses, nombreConceptoDeuda, anioDeuda]);

  // Días transcurridos desde el vencimiento (informativo en cada fila).
  const diasEnMora = useCallback((d: any) => {
    if (!d.fecha_vencimiento) return 0;
    const hoy = hoyCol(); hoy.setHours(0, 0, 0, 0);
    const venc = new Date(d.fecha_vencimiento + "T00:00:00");
    return Math.max(0, Math.floor((hoy.getTime() - venc.getTime()) / 86400000));
  }, []);

  function abrirModalIntereses() {
    const init: Record<number, boolean> = {};
    deudasConMora.forEach(d => {
      const calc = calculosIntereses[d.id];
      // Preseleccionadas por defecto solo las que sí tienen interés calculable
      // (con tasa registrada para todos sus meses en mora).
      init[d.id] = !!calc && calc.total > 0 && calc.mesesFaltantes.length === 0;
    });
    setSeleccionIntereses(init);
    setFiltroConceptoIntereses("TODOS");
    setFiltroAnioIntereses("TODOS");
    setShowInteresesModal(true);
  }

  // Marca/desmarca de una sola vez todas las obligaciones que están
  // actualmente visibles según los filtros aplicados (concepto/año).
  function toggleSeleccionFiltradas(marcar: boolean) {
    setSeleccionIntereses(prev => {
      const next = { ...prev };
      deudasConMoraFiltradas.forEach(d => {
        const calc = calculosIntereses[d.id];
        if (calc && calc.total > 0) next[d.id] = marcar;
      });
      return next;
    });
  }

  // Lo que se ve en la lista es lo que se agrega: solo cuentan las marcadas
  // que están visibles con el filtro actual.
  const seleccionablesIntereses = deudasConMoraFiltradas.filter(d => (calculosIntereses[d.id]?.total || 0) > 0);
  const seleccionadasIntereses = seleccionablesIntereses.filter(d => seleccionIntereses[d.id]);
  const todasMarcadasIntereses = seleccionablesIntereses.length > 0 && seleccionadasIntereses.length === seleccionablesIntereses.length;
  const totalInteresesSeleccionado = seleccionadasIntereses.reduce((acc, d) => acc + (calculosIntereses[d.id]?.total || 0), 0);

  async function aplicarInteresesSeleccionados() {
    // La mora se liquida sola (tarea "liquidar-mora", desde enero de 2027); aplicarla a mano duplicaría el cobro
    return alert("La mora ahora se cobra automáticamente: desde enero de 2027, el día 1 de cada mes se carga la del mes anterior.");
    if (role === 'contador') return alert("No tienes permiso para aplicar intereses.");
    if (!resSeleccionado) return;
    const aplicar = seleccionadasIntereses;
    if (aplicar.length === 0) return;

    setGuardandoIntereses(true);
    try {
      const unidad = `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`;
      for (const d of aplicar) {
        const valor = calculosIntereses[d.id].total;
        const conceptoOriginal = d.causaciones_globales?.concepto_nombre || d.concepto_nombre;
        // Se quita el periodo que ya venga entre paréntesis en el concepto
        // original (ej. "ADMINISTRACIÓN (MAYO 2025)") para no duplicarlo al
        // agregar el periodo del interés.
        const conceptoBase = conceptoBaseIntereses(conceptoOriginal);
        const nombreInteres = `INTERÉS DE MORA - ${conceptoBase} (${formatPeriodo(d)})`;

        // Evita duplicar el mismo interés si ya se había generado antes.
        const { data: existente } = await supabase
          .from("deudas_residentes").select("id")
          .eq("residente_id", resSeleccionado.id)
          .eq("concepto_nombre", nombreInteres).maybeSingle();
        if (existente) continue;

        const { error } = await supabase.from("deudas_residentes").insert([{
          residente_id: resSeleccionado.id,
          unidad,
          concepto_nombre: nombreInteres,
          monto_original: valor, saldo_pendiente: valor,
          precio_m1: valor, precio_m2: valor, precio_m3: valor,
          fecha_vencimiento: fechaColStr(),
          es_interes: true,
        }]);
        if (error) throw error;
      }
      setShowInteresesModal(false);
      await cargarDeudasResidente(resSeleccionado);
      cargarKPIs();
    } catch (err: any) {
      alert("Error al aplicar intereses: " + err.message);
    } finally {
      setGuardandoIntereses(false);
    }
  }

  // ── PAGO ANTICIPADO ───────────────────────────────────────────────────────
  const [showAnticipoModal, setShowAnticipoModal] = useState(false);
  const [guardandoAnticipo, setGuardandoAnticipo] = useState(false);
  const [conceptosPago, setConceptosPago] = useState<any[]>([]);
  const [anticiposActivos, setAnticimposActivos] = useState<any[]>([]);

  // Tipo de una línea en el carrito de anticipos
  type LineaAnticipo = {
    corte1: number | null; corte2: number | null;
    id: string; // key temporal
    concepto_id: string;
    mes: string;
    valorSugerido: number;
    valorPersonalizado: string; // string para el input, "" = usa sugerido
    editandoValor: boolean;
    valorM2: number;
    valorM3: number;
  };

  const [lineasAnticipo, setLineasAnticipo] = useState<LineaAnticipo[]>([]);
  const [formAnticipoBase, setFormAnticipoBase] = useState({
    metodo: "Transferencia",
    referencia: "",
    fechaRecibo: fechaColStr(),
    fechaTransaccion: fechaColStr(),
    numeroRecibo: "",
  });
  // Línea que se está configurando (selector añadir)
  const [nuevaLinea, setNuevaLinea] = useState({ concepto_id: "", mes: "" });

  const MESES_NOMBRES = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];

  function mesLabel(mes: string) {
    if (!mes) return "";
    const [a, m] = mes.split("-");
    return `${MESES_NOMBRES[parseInt(m) - 1]} ${a}`;
  }

  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  useEffect(() => { cargarTarifas().then(setTarifas).catch(e => alert(e.message)); }, []);

  function calcularValoresPorConcepto(concepto_id: string, mes: string = mesColStr()): { m1: number; m2: number; m3: number; corte1: number | null; corte2: number | null } {
    const base = conceptosPago.find(c => c.id === parseInt(concepto_id));
    if (!base || !resSeleccionado) return { m1: 0, m2: 0, m3: 0, corte1: null, corte2: null };
    const c = conceptoDelMes(base, mes, tarifas);
    const escalar = (precio: number) => {
      if (!c.cobro_por_vehiculo) return precio;
      const n = c.nombre.toUpperCase();
      if (n.includes("CARRO")) return precio * (Number(resSeleccionado.carros) || 0);
      if (n.includes("MOTO")) return precio * (Number(resSeleccionado.motos) || 0);
      if (n.includes("BICI")) return precio * (Number(resSeleccionado.bicis) || 0);
      return 0;
    };
    return {
      m1: escalar(Number(c.monto_1_10) || 0),
      m2: escalar(Number(c.monto_11_20) || Number(c.monto_1_10) || 0),
      m3: escalar(Number(c.monto_21_adelante) || Number(c.monto_1_10) || 0),
      corte1: c.corte1,
      corte2: c.corte2,
    };
  }

  function agregarLineaAnticipo() {
    if (!nuevaLinea.concepto_id || !nuevaLinea.mes) return;
    // Evitar duplicado
    const existe = lineasAnticipo.find(
      l => l.concepto_id === nuevaLinea.concepto_id && l.mes === nuevaLinea.mes
    );
    if (existe) return alert(`⚠️ Ya agregaste ese concepto para ${mesLabel(nuevaLinea.mes)}.`);
    const vals = calcularValoresPorConcepto(nuevaLinea.concepto_id, nuevaLinea.mes);
    const linea: LineaAnticipo = {
      id: `${nuevaLinea.concepto_id}-${nuevaLinea.mes}-${Date.now()}`,
      concepto_id: nuevaLinea.concepto_id,
      mes: nuevaLinea.mes,
      valorSugerido: vals.m1,
      valorPersonalizado: "",
      editandoValor: false,
      valorM2: vals.m2,
      valorM3: vals.m3,
      corte1: vals.corte1,
      corte2: vals.corte2,
    };
    setLineasAnticipo(prev => [...prev, linea]);
    setNuevaLinea({ concepto_id: "", mes: "" });
  }

  const getValorLinea = useCallback((l: LineaAnticipo): number => {
    const v = Number(l.valorPersonalizado);
    return v > 0 ? v : l.valorSugerido;
  }, []);

  const totalAnticipo = useMemo(
    () => lineasAnticipo.reduce((acc, l) => acc + getValorLinea(l), 0),
    [lineasAnticipo, getValorLinea]
  );

  function minMesAnticipo(): string {
    const d = hoyCol();
    d.setMonth(d.getMonth() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }

  async function cargarAnticimposActivos(resId: number) {
    const { data } = await supabase
      .from("deudas_residentes")
      .select("id, concepto_nombre, saldo_pendiente, fecha_vencimiento")
      .eq("residente_id", resId)
      .eq("estado", "ANTICIPO")
      .gt("saldo_pendiente", 0);
    setAnticimposActivos(data || []);
  }

  const [ultimoRecibo, setUltimoRecibo] = useState<{ numero: string; fecha: string; nombre: string; monto: number } | null>(null);
  const [deudasPorResidente, setDeudasPorResidente] = useState<{ [key: number]: number }>({});

  async function cargarUltimoRecibo() {
    const { data } = await supabase
      .from("pagos")
      .select("numero_recibo, fecha_pago, monto_total, unidad")
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data) setUltimoRecibo({
      numero: data.numero_recibo,
      fecha: data.fecha_pago,
      nombre: data.unidad,
      monto: data.monto_total,
    });
  }

  // ── KPIs EN TIEMPO REAL ───────────────────────────────────────────────────
  const [kpi, setKpi] = useState({
    recaudadoHoy: 0, recibosHoy: 0, carteraTotal: 0,
    // Ingresos del mes en curso (se calculan solos, sin filtro de mes)
    transferenciasMes: 0, efectivoMes: 0, totalMes: 0,
  });
  const [kpiLoading, setKpiLoading] = useState(true);
  const nombreMesActual = (() => {
    const t = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" }).format(hoyCol());
    return t.charAt(0).toUpperCase() + t.slice(1);
  })();

  async function cargarKPIs() {
    const hoy = fechaColStr();
    // Rango del mes actual: [día 1, día 1 del mes siguiente)
    const [anioHoy, mesHoy] = hoy.split("-").map(Number);
    const primerDiaMes = `${anioHoy}-${String(mesHoy).padStart(2, "0")}-01`;
    const primerDiaMesSig = mesHoy === 12
      ? `${anioHoy + 1}-01-01`
      : `${anioHoy}-${String(mesHoy + 1).padStart(2, "0")}-01`;
    const [pagosHoyRes, pagosMesRes, deudasRes] = await Promise.all([
      supabase.from("pagos").select("monto_total").eq("fecha_pago", hoy),
      supabase.from("pagos").select("monto_total, metodo_pago")
        .gte("fecha_pago", primerDiaMes).lt("fecha_pago", primerDiaMesSig),
      supabase.from("deudas_residentes")
        .select("saldo_pendiente, precio_m1, precio_m2, precio_m3, corte1, corte2, total_abonado, fecha_vencimiento, causaciones_globales(mes_causado, tipo_cobro)")
        .gt("saldo_pendiente", 0),
    ]);
    const recaudadoHoy = (pagosHoyRes.data || []).reduce((acc, p: any) => acc + (Number(p.monto_total) || 0), 0);
    const recibosHoy = (pagosHoyRes.data || []).length;
    const carteraTotal = (deudasRes.data || []).reduce((acc, d: any) => acc + calcularValorDeudaHoy(d), 0);
    const pagosMes = pagosMesRes.data || [];
    const sumarMetodo = (metodo?: string) => pagosMes
      .filter((p: any) => !metodo || p.metodo_pago === metodo)
      .reduce((acc, p: any) => acc + (Number(p.monto_total) || 0), 0);
    setKpi({
      recaudadoHoy, recibosHoy, carteraTotal,
      transferenciasMes: sumarMetodo("Transferencia"),
      efectivoMes: sumarMetodo("Efectivo"),
      totalMes: sumarMetodo(),
    });
    setKpiLoading(false);
  }

  useEffect(() => {
    if (!residentes.length) return;
    let raw: string | null = null;
    try { raw = sessionStorage.getItem("ingresos_prefill"); } catch { /* sin acceso */ }
    if (!raw) return;
    try {
      sessionStorage.removeItem("ingresos_prefill");
      const p = JSON.parse(raw);
      const res = residentes.find((r: any) => r.id === p.residenteId);
      if (!res) return;
      reporteRef.current = { id: p.reporteId, monto: p.monto };
      setReporte({ id: p.reporteId, monto: p.monto });
      cargarDeudasResidente(res, p.monto).then(() => setFormRecibo(prev => ({
        ...prev,
        metodo: p.metodo === "Efectivo" ? "Efectivo" : "Transferencia",
        referencia: p.referencia ?? "",
        fechaTransaccion: p.fecha || prev.fechaTransaccion,
      })));
    } catch { /* dato corrupto: se ignora */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [residentes]);

  useEffect(() => {
    cargarResidentes(); cargarConceptos(); cargarUltimoRecibo(); cargarKPIs(); cargarTasasMora();
    const canal = supabase.channel("ingresos-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "deudas_residentes" }, () => {
        if (resSeleccionadoRef.current) cargarDeudasResidente(resSeleccionadoRef.current);
        cargarKPIs();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "residentes" }, cargarResidentes)
      .on("postgres_changes", { event: "*", schema: "public", table: "pagos" }, () => {
        cargarUltimoRecibo();
        cargarKPIs();
      })
      .subscribe();

    // Respaldo de sincronización: además de los eventos push de Supabase
    // Realtime (canal de arriba, que requiere tener la réplica activada en
    // el proyecto para las tablas "pagos" y "deudas_residentes"), se hace
    // un refresco periódico silencioso de los KPIs y del último recibo.
    // Así el panel "Centro de Recaudo" queda siempre al día —incluso con
    // pagos hechos desde otra sesión, dispositivo o pestaña— sin necesidad
    // de recargar la página ni cambiar de sección.
    const intervalo = setInterval(() => {
      cargarKPIs();
      cargarUltimoRecibo();
    }, 15000);

    // Refresca también al volver a la pestaña/ventana (p.ej. el usuario
    // estuvo en otra app y regresa), para no esperar hasta el próximo tick.
    const alVolverAEnfocar = () => { if (document.visibilityState === "visible") { cargarKPIs(); cargarUltimoRecibo(); } };
    document.addEventListener("visibilitychange", alVolverAEnfocar);
    window.addEventListener("focus", alVolverAEnfocar);

    return () => {
      supabase.removeChannel(canal);
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolverAEnfocar);
      window.removeEventListener("focus", alVolverAEnfocar);
    };
  }, []);

  async function cargarConceptos() {
    const { data } = await supabase.from("conceptos_pago").select("*");
    if (data) setConceptosPago(data);
  }

  async function cargarResidentes() {
    const { data } = await supabase
      .from("residentes").select("*").order("torre", { ascending: true });
    if (data) setResidentes(data);
    setLoading(false);
  }

  async function sugerirSiguienteRecibo(): Promise<string> {
    const { data, error } = await supabase.rpc("siguiente_numero_recibo");
    if (!error && data) return data as string;
    return "1";
  }

  async function cargarDeudasResidente(res: any, montoSugerido?: number) {
    // Si el admin elige a otro residente a mano, el aviso del pago reportado deja de aplicar
    if (reporteRef.current && resSeleccionadoRef.current?.id !== res.id && montoSugerido === undefined) {
      reporteRef.current = null; setReporte(null);
    }
    setResSeleccionado(res);
    resSeleccionadoRef.current = res;
    setBusqueda("");
    const { data } = await supabase
      .from("deudas_residentes")
      .select(`*, causaciones_globales(id, mes_causado, concepto_nombre, tipo_cobro)`)
      .eq("residente_id", res.id)
      .gt("saldo_pendiente", 0);

    if (data) {
      // Limpia en pantalla el nombre de intereses generados antes de la
      // corrección (periodo duplicado al final), sin tocar lo guardado en BD.
      const limpias = data.map((d: any) =>
        d.es_interes ? { ...d, concepto_nombre: limpiarNombreInteresDuplicado(d.concepto_nombre) } : d
      );
      const ordenadas = limpias.sort((a: any, b: any) => {
        const fA = periodoOrdenDeuda(a);
        const fB = periodoOrdenDeuda(b);
        if (fB !== fA) return fB.localeCompare(fA);
        return (!a.causaciones_globales ? 1 : 0) - (!b.causaciones_globales ? 1 : 0);
      });
      setDeudas(ordenadas);
      const init: any = {};
      ordenadas.forEach((d: any) => (init[d.id] = ""));
      // Pago reportado: se reparte el valor empezando por la obligación más antigua
      if (montoSugerido && montoSugerido > 0) {
        let resto = Math.round(montoSugerido);
        for (const d of [...ordenadas].reverse()) {
          if (resto <= 0) break;
          const v = Math.min(resto, maxPagoDeuda(d));
          if (v > 0) { init[d.id] = String(v); resto -= v; }
        }
      }
      setAbonos(init);
    }
    await cargarAnticimposActivos(res.id);
    const sig = await sugerirSiguienteRecibo();
    setFormRecibo(prev => ({ ...prev, numero: sig }));
  }

  const totalDeudaAcumulada = useMemo(
    () => deudas.reduce((acc, d) => acc + calcularValorDeudaHoy(d), 0),
    [deudas]
  );
  const totalAPagarRecibo = Object.values(abonos)
    .reduce((acc, val) => acc + (Number(val) || 0), 0);

  // ── SEGURIDAD DE COBRO: tope máximo por concepto ──────────────────────────
  // Ningún abono puede superar el saldo vigente de su propia obligación.
  const [avisoTope, setAvisoTope] = useState<{ [key: number]: boolean }>({});
  const avisoTimers = useRef<{ [key: number]: any }>({});

  function maxPagoDeuda(d: any): number {
    return Math.max(0, Math.round(Number(calcularValorDeudaHoy(d)) || 0));
  }

  function handleAbonoChange(d: any, valorCrudo: string) {
    if (valorCrudo === "") {
      setAbonos(prev => ({ ...prev, [d.id]: "" }));
      return;
    }
    const nRaw = Number(valorCrudo);
    if (isNaN(nRaw)) return;
    const max = maxPagoDeuda(d);

    if (nRaw < 0) {
      setAbonos(prev => ({ ...prev, [d.id]: "" }));
      return;
    }
    if (nRaw > max) {
      // Tope de seguridad: nunca se permite ingresar más del saldo real.
      setAbonos(prev => ({ ...prev, [d.id]: max > 0 ? String(max) : "" }));
      setAvisoTope(prev => ({ ...prev, [d.id]: true }));
      if (avisoTimers.current[d.id]) clearTimeout(avisoTimers.current[d.id]);
      avisoTimers.current[d.id] = setTimeout(() => {
        setAvisoTope(prev => ({ ...prev, [d.id]: false }));
      }, 2400);
      return;
    }
    setAbonos(prev => ({ ...prev, [d.id]: valorCrudo }));
  }

  function pagarTodoCompleto() {
    const nuevo: { [key: string]: string } = {};
    deudas.forEach(d => {
      const max = maxPagoDeuda(d);
      nuevo[d.id] = max > 0 ? String(max) : "";
    });
    setAbonos(nuevo);
  }

  function quitarTodo() {
    setAbonos({});
  }

  // Atajos nuevos en el header: reutilizan los mismos modales que ya
  // existen en Deudores, mostrando la info del residente seleccionado
  // aquí en Ingresos, sin duplicar lógica.
  const [showCuentaCobro, setShowCuentaCobro] = useState(false);
  const [showHistorialAnual, setShowHistorialAnual] = useState(false);
  const [showHistorialRecibos, setShowHistorialRecibos] = useState(false);
  const [showImpresionLote, setShowImpresionLote] = useState(false);

  // ── CARGO MANUAL ──────────────────────────────────────────────────────────
  async function guardarCargoManual(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert("No tienes permiso para registrar cargos.");
    if (!resSeleccionado || !formManual.valor || !formManual.concepto) return;
    setGuardandoManual(true);
    const [a, m] = formManual.mes.split("-");
    const nn = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO",
      "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
    const monto = parseFloat(formManual.valor);
    const { error } = await supabase.from("deudas_residentes").insert([{
      residente_id: resSeleccionado.id,
      unidad: `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`,
      concepto_nombre: `${formManual.concepto.toUpperCase()} (${nn[parseInt(m) - 1]} ${a})`,
      monto_original: monto, saldo_pendiente: monto,
      precio_m1: monto, precio_m2: monto, precio_m3: monto,
      fecha_vencimiento: `${formManual.mes}-01`,
    }]);
    if (!error) {
      setShowManualModal(false);
      setFormManual({ concepto: "", mes: formManual.mes, valor: "" });
      await cargarDeudasResidente(resSeleccionado);
      cargarKPIs();
    } else alert("Error: " + error.message);
    setGuardandoManual(false);
  }

  // ── ANTICIPO MULTI-LÍNEA + RECIBO DE CAJA ────────────────────────────────
  async function guardarAnticipo(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert("No tienes permiso para registrar anticipos.");
    if (!resSeleccionado || lineasAnticipo.length === 0) return;
    if (totalAnticipo <= 0) return alert("El total a anticipar debe ser mayor a $0.");

    // Validar que ninguna línea tenga valor 0
    for (const l of lineasAnticipo) {
      if (getValorLinea(l) <= 0) {
        const c = conceptosPago.find(c => c.id === parseInt(l.concepto_id));
        return alert(`⚠️ El valor de "${c?.nombre}" para ${mesLabel(l.mes)} no puede ser $0.`);
      }
    }

    // Validar duplicados en BD para cada línea
    const unidad = `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`;
    for (const l of lineasAnticipo) {
      const c = conceptosPago.find(c => c.id === parseInt(l.concepto_id));
      if (!c) continue;
      const nombreAnticipo = `ANTICIPO - ${c.nombre.trim().toUpperCase()} (${mesLabel(l.mes)})`;
      const { data: existente } = await supabase
        .from("deudas_residentes").select("id")
        .eq("residente_id", resSeleccionado.id)
        .eq("concepto_nombre", nombreAnticipo).maybeSingle();
      if (existente)
        return alert(`⚠️ Ya existe un anticipo de "${c.nombre}" para ${mesLabel(l.mes)}.`);
    }

    setGuardandoAnticipo(true);
    try {
      // Insertar cada anticipo como obligación pendiente (saldo positivo)
      // El pago se hará desde la lista normal de obligaciones
      for (const l of lineasAnticipo) {
        const c = conceptosPago.find(c => c.id === parseInt(l.concepto_id))!;
        const nombreAnticipo = `ANTICIPO - ${c.nombre.trim().toUpperCase()} (${mesLabel(l.mes)})`;
        const valorFinal = getValorLinea(l);
        const { error: errDeuda } = await supabase.from("deudas_residentes").insert([{
          residente_id: resSeleccionado.id,
          unidad,
          concepto_nombre: nombreAnticipo,
          monto_original: l.valorM2,
          saldo_pendiente: l.valorM2,
          precio_m1: valorFinal,
          precio_m2: l.valorM2,
          precio_m3: l.valorM3,
          corte1: l.corte1,
          corte2: l.corte2,
          fecha_vencimiento: `${l.mes}-01`,
          estado: "ANTICIPO",
        }]);
        if (errDeuda) throw errDeuda;
      }

      setShowAnticipoModal(false);
      setLineasAnticipo([]);
      setNuevaLinea({ concepto_id: "", mes: "" });
      setFormAnticipoBase({
        metodo: "Transferencia", referencia: "",
        fechaRecibo: fechaColStr(),
        fechaTransaccion: fechaColStr(),
        numeroRecibo: "",
      });
      // Recargar la lista para que aparezcan los anticipos recién creados
      await cargarDeudasResidente(resSeleccionado);
      cargarKPIs();
    } catch (err: any) {
      alert("Error al guardar anticipo: " + err.message);
    } finally {
      setGuardandoAnticipo(false);
    }
  }

  // ── ELIMINAR OBLIGACIÓN ───────────────────────────────────────────────────
  // ── EDITAR OBLIGACIÓN (mes o valor total) ───────────────────────────────
  // Permite corregir el mes o el valor total a pagar de UNA obligación
  // puntual, sin afectar a los demás residentes. Si la obligación venía de
  // una causación global (mismo cargo aplicado a todo el conjunto), al
  // editarla se "desconecta" de esa causación (causacion_id: null) y pasa a
  // comportarse como un cargo individual, con su propio nombre, mes y valor.
  const MESES_NOMBRE_EDICION = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO",
    "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
  const [editandoObligacionId, setEditandoObligacionId] = useState<number | null>(null);
  const [formEditarObligacion, setFormEditarObligacion] = useState({ mes: "", valor: "" });
  const [guardandoEdicionObligacion, setGuardandoEdicionObligacion] = useState(false);

  function abrirEditarObligacion(d: any) {
    if (role === 'contador') return alert("No tienes permiso para editar obligaciones.");
    const mesActual = periodoOrdenDeuda(d);
    const valorActual = Number(d.precio_m1 ?? d.monto_original ?? d.saldo_pendiente ?? 0);
    setFormEditarObligacion({
      mes: mesActual && mesActual !== "0000-00" ? mesActual : mesColStr(),
      valor: valorActual > 0 ? String(Math.round(valorActual)) : "",
    });
    setEditandoObligacionId(d.id);
  }

  function cancelarEdicionObligacion() {
    setEditandoObligacionId(null);
    setFormEditarObligacion({ mes: "", valor: "" });
  }

  async function guardarEdicionObligacion(d: any) {
    const nuevoValor = parseFloat(formEditarObligacion.valor);
    if (!formEditarObligacion.mes || isNaN(nuevoValor) || nuevoValor <= 0) {
      alert("Verifica el mes y el valor de la obligación.");
      return;
    }
    setGuardandoEdicionObligacion(true);
    try {
      const nombreBase = (d.causaciones_globales?.concepto_nombre || d.concepto_nombre || "")
        .replace(/\s*\([^)]*\)\s*$/, "").trim() || "CARGO";
      const [anio, mes] = formEditarObligacion.mes.split("-");
      const mesLabel = `${MESES_NOMBRE_EDICION[parseInt(mes) - 1]} ${anio}`;
      const nuevoNombre = `${nombreBase} (${mesLabel})`;
      const totalAbonado = Number(d.total_abonado || 0);
      const valorRedondeado = Math.round(nuevoValor);
      const nuevoSaldo = Math.max(0, valorRedondeado - totalAbonado);

      const { error } = await supabase.from("deudas_residentes").update({
        causacion_id: null,
        concepto_nombre: nuevoNombre,
        monto_original: valorRedondeado,
        precio_m1: valorRedondeado,
        precio_m2: valorRedondeado,
        precio_m3: valorRedondeado,
        saldo_pendiente: nuevoSaldo,
        fecha_vencimiento: `${formEditarObligacion.mes}-01`,
      }).eq("id", d.id);
      if (error) throw error;

      cancelarEdicionObligacion();
      if (resSeleccionadoRef.current) await cargarDeudasResidente(resSeleccionadoRef.current);
      cargarKPIs();
    } catch (err: any) {
      alert(err.message || "No se pudo editar la obligación.");
    } finally {
      setGuardandoEdicionObligacion(false);
    }
  }

  async function eliminarObligacion(deuda: any) {
    if (role === 'contador') return alert("No tienes permiso para eliminar obligaciones.");
    const nombre = deuda.causaciones_globales?.concepto_nombre || deuda.concepto_nombre;
    const confirmar = window.confirm(
      `¿Eliminar la obligación "${nombre}" de ${resSeleccionado?.nombre}?\n\nEsta acción no se puede deshacer.`
    );
    if (!confirmar) return;
    setEliminandoId(deuda.id);
    const { error } = await supabase
      .from("deudas_residentes")
      .delete()
      .eq("id", deuda.id);
    if (error) {
      alert("Error al eliminar: " + error.message);
    } else {
      await cargarDeudasResidente(resSeleccionado);
      cargarKPIs();
    }
    setEliminandoId(null);
  }

  // ── PAGO NORMAL ───────────────────────────────────────────────────────────
  async function procesarPago() {
    if (role === 'contador') return alert("No tienes permiso para registrar pagos.");
    if (totalAPagarRecibo <= 0 || !formRecibo.numero)
      return alert("Verifica montos y número de recibo.");
    setProcesando(true);
    try {
      // Segunda barrera de seguridad: se recalculan y limitan los abonos
      // contra el saldo vigente de cada obligación justo antes de guardar,
      // por si el saldo cambió (p.ej. por otro pago simultáneo) entre que
      // se cargó la pantalla y se dio clic en "Procesar".
      const abonosSeguros: { [key: string]: number } = {};
      deudas.forEach(d => {
        const crudo = Number(abonos[d.id] || 0);
        const max = maxPagoDeuda(d);
        abonosSeguros[d.id] = Math.min(Math.max(crudo, 0), max);
      });
      const totalSeguro = Object.values(abonosSeguros).reduce((a, b) => a + b, 0);
      if (totalSeguro <= 0) return alert("Verifica montos y número de recibo.");

      const { data: existe } = await supabase.from("pagos").select("numero_recibo")
        .eq("numero_recibo", formRecibo.numero).maybeSingle();
      if (existe) {
        alert("⚠️ Este número de recibo ya existe.");
        const sig = await sugerirSiguienteRecibo();
        setFormRecibo(prev => ({ ...prev, numero: sig }));
        return;
      }

      const saldoPrevio = totalDeudaAcumulada;
      const conceptoTextoParaDB = deudas
        .filter(d => abonosSeguros[d.id] > 0)
        .map(d => {
          const nombre = d.causaciones_globales?.concepto_nombre || d.concepto_nombre;
          return `${nombre}|$${abonosSeguros[d.id].toLocaleString("es-CO")}`;
        }).join("||");

      const { data: pagoInsertado, error: errP } = await supabase.from("pagos").insert([{
        residente_id: resSeleccionado.id,
        unidad: `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`,
        numero_recibo: formRecibo.numero,
        monto_total: totalSeguro,
        fecha_pago: formRecibo.fecha,
        metodo_pago: formRecibo.metodo,
        comprobante: formRecibo.referencia.toUpperCase(),
        fecha_transaccion: formRecibo.fechaTransaccion,
        concepto_texto: conceptoTextoParaDB,
        saldo_anterior: saldoPrevio,
      }]).select("id").single();
      if (errP) throw errP;

      for (const [dId, montoAbono] of Object.entries(abonosSeguros)) {
        if (montoAbono > 0) {
          const orig = deudas.find(d => d.id === Number(dId));
          // El saldo real a cobrar hoy es calcularValorDeudaHoy (respeta m1 o m2 según el día).
          // Si el abono cubre ese valor, la deuda queda en 0.
          // Si es un pago parcial, queda la diferencia del valor real de hoy.
          const valorHoy = calcularValorDeudaHoy(orig);
          const nuevoSaldo = Math.max(0, valorHoy - montoAbono);
          // IMPORTANTE: se acumula el abono en total_abonado (nunca se toca
          // precio_m1/m2/m3, que son la tarifa fija del periodo). Así,
          // calcularValorDeudaHoy siempre puede reconstruir el saldo exacto
          // como tarifaVigente - total_abonado, sin importar si el pago se
          // hizo en tarifa puntual o tardía, ni cuántos abonos parciales haya
          // habido. Ver la nota en utils.ts sobre el bug histórico que esto
          // reemplaza.
          const nuevoTotalAbonado = Number(orig.total_abonado || 0) + montoAbono;
          await supabase.from("deudas_residentes")
            .update({ saldo_pendiente: nuevoSaldo, total_abonado: nuevoTotalAbonado }).eq("id", dId);

          // Trazabilidad: qué deuda/causación exacta cubrió este recibo.
          // No afecta el saldo ni la contabilidad; es solo un registro
          // adicional para poder auditar y, en el futuro, anular pagos
          // con precisión.
          if (pagoInsertado?.id) {
            await supabase.from("pagos_detalle").insert([{
              pago_id: pagoInsertado.id,
              deuda_id: orig.id,
              causacion_id: orig.causacion_id ?? null,
              monto_abonado: montoAbono,
            }]);
          }
        }
      }

      // Si este pago salió de un reporte del residente, se marca como aprobado y queda enlazado al recibo
      if (reporteRef.current && pagoInsertado?.id) {
        await supabase.from("pagos_reportados")
          .update({ estado: "APROBADO", pago_id: pagoInsertado.id, revisado_en: new Date().toISOString() })
          .eq("id", reporteRef.current.id);
        reporteRef.current = null; setReporte(null);
      }

      setDatosRecibo({
        numero: formRecibo.numero,
        fecha: formRecibo.fecha,
        nombre: resSeleccionado.nombre,
        unidad: `T${resSeleccionado.torre.slice(-1)}-${resSeleccionado.apartamento}`,
        valor: totalSeguro,
        concepto: conceptoTextoParaDB,
        metodo: formRecibo.metodo,
        comprobante: formRecibo.referencia,
        fechaTransaccion: formRecibo.fechaTransaccion,
        saldoAnterior: saldoPrevio,
        email: resSeleccionado.email,
      });
      setResSeleccionado(null);
      setDeudas([]);

      // Refresco inmediato del panel "Centro de Recaudo": recaudado hoy,
      // recibos hoy, cartera pendiente y último recibo, sin esperar al
      // canal de Supabase Realtime ni al ciclo de refresco periódico.
      cargarKPIs();
      cargarUltimoRecibo();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setProcesando(false);
    }
  }

  const filteredRes = busqueda.length > 0
    ? residentes.filter(r => {
      const t = busqueda.toLowerCase().replace(/[-\s]/g, "");
      const u = `${r.torre.replace("Torre ", "")}${r.apartamento}`;
      return r.nombre.toLowerCase().includes(t) || u.includes(t);
    }).slice(0, 5)
    : [];

  // Cargar deudas de los resultados filtrados para mostrar en el dropdown
  useEffect(() => {
    if (filteredRes.length === 0) return;
    const ids = filteredRes.map(r => r.id);
    const faltantes = ids.filter(id => !(id in deudasPorResidente));
    if (faltantes.length === 0) return;
    supabase
      .from("deudas_residentes")
      .select("residente_id, saldo_pendiente, precio_m1, precio_m2, precio_m3, corte1, corte2, total_abonado, fecha_vencimiento, causaciones_globales(id, mes_causado, concepto_nombre, tipo_cobro)")
      .in("residente_id", faltantes)
      .gt("saldo_pendiente", 0)
      .then(({ data }) => {
        if (!data) return;
        const totales: { [key: number]: number } = {};
        faltantes.forEach(id => { totales[id] = 0; });
        data.forEach((d: any) => {
          totales[d.residente_id] = (totales[d.residente_id] || 0) + calcularValorDeudaHoy(d);
        });
        setDeudasPorResidente(prev => ({ ...prev, ...totales }));
      });
  }, [busqueda]);

  if (loading) return (
    <div className="flex h-96 items-center justify-center">
      <CargandoInline acento={acento} mensaje="Cargando ingresos" />
    </div>
  );

  return (
    <div
      className="w-full max-w-none space-y-4 sm:space-y-6 pb-24 font-sans text-slate-800"
      style={{ ["--accent" as any]: acento, ["--accent-ring" as any]: hexToRgba(acento, 0.18) }}
    >
      {datosRecibo && <ReciboCaja datos={datosRecibo} onClose={() => setDatosRecibo(null)} />}

      {/* ══════════════════════════════════════════════════════════════════
          ENCABEZADO — CENTRO DE RECAUDO
      ══════════════════════════════════════════════════════════════════ */}
      <section
        className={`relative rounded-2xl overflow-hidden ring-1 ring-white/[0.08] ${SOMBRA_OSCURA}`}
        style={{ background: FONDO_PANEL }}
      >
        {/* Resplandores tenues del acento (los mismos del sidebar) sobre el negro puro */}
        <div aria-hidden="true" className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(55% 90% at 100% 0%, ${hexToRgba(acento, 0.10)}, transparent 70%), radial-gradient(45% 80% at 0% 100%, ${hexToRgba(acento, 0.08)}, transparent 70%)` }} />

        {/* Encabezado compacto */}
        <div className="relative overflow-hidden flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 sm:py-3 border-b border-white/[0.07]">
          {/* Hojas de la marca: nacen del borde derecho del encabezado */}
          <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-60" />
          <div className="relative flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: acento }}>
              <WalletCards className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-[#111114]" />
            </div>
            <span className="w-px h-7 bg-white/10 shrink-0 hidden sm:block" />
            <div className="min-w-0">
              <h2 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight truncate">Centro de Recaudo</h2>
              <p className="hidden sm:block text-slate-400 text-xs font-medium mt-0.5 truncate">Ingresos y cartera de la propiedad horizontal</p>
            </div>
          </div>
          <button type="button" onClick={() => setShowImpresionLote(true)}
            className="relative z-10 flex items-center gap-2 h-8 sm:h-9 px-3 sm:px-4 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wide text-[#111114] active:scale-[0.97] hover:brightness-110 transition shrink-0"
            style={{ backgroundColor: acento }}>
            <Printer size={15} className="shrink-0" />
            <span className="hidden sm:inline">Imprimir recibos</span>
            <span className="sm:hidden">Recibos</span>
          </button>
        </div>

        <div className="relative p-2.5 sm:p-3 space-y-2 sm:space-y-2.5">
          {/* KPIs del día */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 sm:gap-2.5">
            {/* Recaudado hoy */}
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.07] px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-0 flex items-center gap-2.5 sm:gap-3">
              <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ring-1"
                style={{ backgroundColor: hexToRgba(acento, 0.18), color: acento, ["--tw-ring-color" as any]: hexToRgba(acento, 0.35) }}>
                <Coins className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </span>
              <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Recaudado hoy</p>
                {kpiLoading
                  ? <div className="h-5 w-20 bg-white/10 rounded animate-pulse mt-1" />
                  : <p className="text-[14px] sm:text-lg font-black text-white tabular-nums truncate leading-tight mt-0.5">${kpi.recaudadoHoy.toLocaleString("es-CO")}</p>}
              </div>
            </div>

            {/* Recibos hoy */}
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.07] px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-0 flex items-center gap-2.5 sm:gap-3">
              <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/35">
                <ReceiptText className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </span>
              <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Recibos hoy</p>
                {kpiLoading
                  ? <div className="h-5 w-10 bg-white/10 rounded animate-pulse mt-1" />
                  : <p className="text-[14px] sm:text-lg font-black text-white tabular-nums leading-tight mt-0.5">{kpi.recibosHoy}</p>}
              </div>
            </div>

            {/* Cartera pendiente */}
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.07] px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-0 flex items-center gap-2.5 sm:gap-3">
              <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35">
                <Wallet className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </span>
              <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Cartera<span className="hidden sm:inline"> pendiente</span></p>
                {kpiLoading
                  ? <div className="h-5 w-24 bg-white/10 rounded animate-pulse mt-1" />
                  : <p className="text-[14px] sm:text-lg font-black text-white tabular-nums truncate leading-tight mt-0.5">${kpi.carteraTotal.toLocaleString("es-CO")}</p>}
              </div>
            </div>

            {/* Último recibo */}
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.07] px-2.5 py-2 sm:px-3.5 sm:py-2.5 min-w-0 flex items-center gap-2.5 sm:gap-3">
              <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/40">
                <FileDigit className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
              </span>
              <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
              <div className="min-w-0">
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Último recibo</p>
                {ultimoRecibo ? (
                  <>
                    <p className="text-[14px] sm:text-lg font-black text-white tabular-nums truncate leading-tight mt-0.5">N° {ultimoRecibo.numero}</p>
                    <p className="text-[9px] sm:text-[10px] text-slate-400 font-semibold truncate leading-tight">{ultimoRecibo.nombre} · ${ultimoRecibo.monto.toLocaleString("es-CO")}</p>
                  </>
                ) : <p className="text-[11px] text-slate-500 font-bold mt-0.5">Sin registros aún</p>}
              </div>
            </div>
          </div>

          {/* Ingresos del mes en curso (automático, sin filtro) */}
          <div className="relative overflow-hidden rounded-xl bg-white/[0.05] border border-white/[0.07] px-3 sm:px-4 py-2.5 sm:py-3">
            <div className="absolute -bottom-12 -left-12 w-40 h-40 pointer-events-none"
              style={{ background: `radial-gradient(circle at 35% 65%, ${hexToRgba(acento, 0.22)}, transparent 65%)` }} />
            <div className="relative flex items-center gap-2.5 mb-1.5 sm:mb-2.5">
              <span className="w-1 h-3.5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
              <p className="text-[12px] sm:text-[13px] font-bold text-white tracking-normal truncate">Ingresos de {nombreMesActual}</p>
            </div>

            <div className="relative grid grid-cols-1 sm:grid-cols-3 divide-y divide-white/[0.07] sm:divide-y-0 sm:divide-x">
              {/* Total */}
              <div className="flex items-center gap-2.5 sm:gap-3 py-2 first:pt-0 sm:py-0 sm:pr-4 min-w-0">
                <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                  <Coins className="w-4 h-4 sm:w-5 sm:h-5" />
                </span>
                <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2 sm:block">
                  <p className="text-[9.5px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Total ingresos del mes</p>
                  {kpiLoading
                    ? <div className="h-5 w-24 bg-white/10 rounded animate-pulse sm:mt-1" />
                    : <p className="text-[15px] sm:text-xl font-black text-white tabular-nums truncate shrink-0 sm:mt-0.5 leading-tight">${kpi.totalMes.toLocaleString("es-CO")}</p>}
                </div>
              </div>

              {/* Transferencias */}
              <div className="flex items-center gap-2.5 sm:gap-3 py-2 sm:py-0 sm:px-4 min-w-0">
                <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/35">
                  <ArrowLeftRight className="w-4 h-4 sm:w-5 sm:h-5" />
                </span>
                <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2 sm:block">
                  <p className="text-[9.5px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Por transferencias</p>
                  {kpiLoading
                    ? <div className="h-5 w-24 bg-white/10 rounded animate-pulse sm:mt-1" />
                    : <p className="text-[15px] sm:text-xl font-black text-white tabular-nums truncate shrink-0 sm:mt-0.5 leading-tight">${kpi.transferenciasMes.toLocaleString("es-CO")}</p>}
                </div>
              </div>

              {/* Efectivo */}
              <div className="flex items-center gap-2.5 sm:gap-3 py-2 last:pb-0 sm:py-0 sm:pl-4 min-w-0">
                <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/35">
                  <Banknote className="w-4 h-4 sm:w-5 sm:h-5" />
                </span>
                <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
                <div className="min-w-0 flex-1 flex items-center justify-between gap-2 sm:block">
                  <p className="text-[9.5px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">Por efectivo</p>
                  {kpiLoading
                    ? <div className="h-5 w-24 bg-white/10 rounded animate-pulse sm:mt-1" />
                    : <p className="text-[15px] sm:text-xl font-black text-white tabular-nums truncate shrink-0 sm:mt-0.5 leading-tight">${kpi.efectivoMes.toLocaleString("es-CO")}</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          BUSCADOR DE UNIDAD
      ══════════════════════════════════════════════════════════════════ */}
      <section className="relative bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm overflow-hidden z-[40]">
        <HojasMarca color={acento} className="top-0 right-0 h-[52px] sm:h-[64px] rotate-180 opacity-70" />

        <div className="relative flex items-center gap-3 mb-3">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16) }}>
            <Users size={19} style={{ color: acento }} />
          </div>
          <div className="min-w-0">
            <p className="text-[8.5px] sm:text-[9px] font-black text-slate-400 uppercase tracking-[0.2em]">Unidad responsable del pago</p>
            <h3 className="text-base sm:text-[17px] font-black text-slate-900 tracking-tight leading-tight mt-0.5 truncate">Buscar unidad o responsable</h3>
            <div className="hidden sm:flex items-center gap-2 mt-1">
              <span className="w-4 h-[3px] rounded-full shrink-0" style={{ backgroundColor: acento }} />
              <p className="text-[11px] text-slate-400 font-semibold truncate">Escribe el número de unidad o el nombre del responsable para continuar</p>
            </div>
          </div>
        </div>

        <div className="relative group">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="w-full bg-slate-50 border border-slate-200 pl-10 pr-11 py-2.5 rounded-xl outline-none font-bold text-slate-900 text-sm focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal"
            style={{ ["--tw-ring-color" as any]: hexToRgba(acento, 0.18) }}
            placeholder="Nombre o Unidad (ej: 1101)"
            value={resSeleccionado
              ? `${resSeleccionado.nombre} | ${formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)}`
              : busqueda}
            onChange={e => { setBusqueda(e.target.value); setResSeleccionado(null); }}
          />
          {(busqueda || resSeleccionado) && (
            <button
              onClick={() => { setBusqueda(""); setResSeleccionado(null); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center text-slate-400 hover:text-rose-500 border border-slate-200 hover:border-rose-200 bg-white rounded-full transition-all"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {filteredRes.length > 0 && (
          <div className="relative mt-2.5 max-h-[420px] overflow-y-auto space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200 pr-0.5">
            {filteredRes.map(r => {
              const deudaTotal = deudasPorResidente[r.id];
              const unidad = formatearUnidad(`T${r.torre.slice(-1)}`, r.apartamento, config.formatoUnidad);
              const tieneDeuda = deudaTotal !== undefined && deudaTotal > 0;
              const tinta = oscurecerHex(acento);
              return (
                <button key={r.id} onClick={() => cargarDeudasResidente(r)}
                  className="relative overflow-hidden w-full flex items-center gap-3 sm:gap-3.5 rounded-xl border px-3 sm:px-4 py-2.5 text-left shadow-sm hover:shadow-md transition-all duration-300 active:scale-[0.99] group"
                  style={{ borderColor: "#e2e8f0" }}
                >
                  <HojasMarca color={acento} className="top-0 right-0 h-full rotate-180 opacity-60" />
                  <span className="relative z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.16), color: tinta }}>
                    <Home size={17} />
                  </span>
                  <div className="relative z-10 min-w-0 flex-1 flex items-center gap-2.5 sm:gap-3">
                    <span
                      className="inline-block font-black text-[10px] sm:text-[11px] tracking-wide px-2.5 py-1 rounded-lg text-white whitespace-nowrap shrink-0"
                      style={{ backgroundColor: tinta }}
                    >
                      {unidad}
                    </span>
                    <p className="font-black text-[12.5px] sm:text-[13px] uppercase truncate transition-colors" style={{ color: tinta }}>
                      {r.nombre}
                    </p>
                  </div>
                  <div className="relative z-10 flex items-center gap-2 sm:gap-3 shrink-0">
                    {deudaTotal === undefined ? (
                      <div className="w-20 h-7 bg-slate-100 rounded-xl animate-pulse" />
                    ) : tieneDeuda ? (
                      <span
                        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-wide tabular-nums whitespace-nowrap"
                        style={{ backgroundColor: hexToRgba(acento, 0.14), color: tinta }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                        ${deudaTotal.toLocaleString("es-CO")}
                      </span>
                    ) : (
                      <span
                        className="px-2.5 sm:px-3 py-1 rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-wide whitespace-nowrap"
                        style={{ backgroundColor: "#f1f5f9", color: "#94a3b8" }}
                      >
                        Al día ✓
                      </span>
                    )}
                    <ChevronRight size={16} className="shrink-0 opacity-60 hidden xs:block" style={{ color: tinta }} />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          CONTENIDO PRINCIPAL — LIBRO DE OBLIGACIONES + TICKET DE CAJA
      ══════════════════════════════════════════════════════════════════ */}
      {resSeleccionado && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 animate-in slide-in-from-bottom-2 duration-500">

          {reporte && (
            <div className="lg:col-span-12 flex flex-wrap items-center gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-3.5">
              <Receipt size={22} className="text-amber-600 shrink-0" />
              <p className="flex-1 min-w-[16rem] text-sm font-semibold text-amber-900 leading-snug">
                <b>Pago reportado por el residente: ${reporte.monto.toLocaleString("es-CO")}.</b> Repartimos el valor desde la obligación más antigua y copiamos método y referencia.
                Revisa los abonos y pulsa el botón de registrar; el reporte quedará aprobado automáticamente.
              </p>
              <button onClick={() => { reporteRef.current = null; setReporte(null); }} className="h-9 px-3 rounded-lg text-xs font-bold text-amber-800 hover:bg-amber-100">Descartar aviso</button>
            </div>
          )}

          {/* ── COLUMNA IZQUIERDA — Libro de obligaciones ── */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">

              {/* Header */}
              <div className="relative overflow-hidden px-4 py-4 sm:px-6 sm:py-5 flex flex-col gap-4" style={{ background: FONDO_PANEL }}>
                <HojasMarca color={acento} className="top-0 right-0 h-[64px] sm:h-[84px] rotate-180 opacity-50" />

                {/* Fila 1: título + total */}
                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                    <span className="w-1 h-8 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                    <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border-2 border-white/90 flex items-center justify-center shrink-0 text-white">
                      <ReceiptText size={15} />
                    </span>
                    <span className="text-white font-black text-[13px] sm:text-lg uppercase tracking-[0.12em] sm:tracking-[0.2em] truncate">
                      Obligaciones
                    </span>
                  </div>
                  <span
                    className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-black whitespace-nowrap px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border shrink-0 tabular-nums"
                    style={
                      totalDeudaAcumulada < 0
                        ? { color: "#fff", backgroundColor: hexToRgba(acento, 0.18), borderColor: hexToRgba(acento, 0.45) }
                        : { color: "#fff", backgroundColor: "rgba(244,63,94,0.18)", borderColor: "rgba(244,63,94,0.5)" }
                    }>
                    <Wallet size={14} style={{ color: totalDeudaAcumulada < 0 ? acento : "#fb7185" }} />
                    ${Math.abs(totalDeudaAcumulada).toLocaleString("es-CO")}
                    {totalDeudaAcumulada < 0 ? " CR" : ""}
                  </span>
                </div>

                <div className="relative h-px bg-white/[0.12]" />

                {/* Fila 2: acciones (cuadrícula en celular, fila en pantallas grandes) */}
                <div className="relative grid grid-cols-4 gap-x-2 gap-y-4 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-4">
                  <AccionTile label="Cargo" acento={acento} onClick={() => setShowManualModal(true)} icon={<Plus size={20} />} />

                  <AccionTile label="Anticipo" acento={acento}
                    onClick={async () => {
                      const sig = await sugerirSiguienteRecibo();
                      setFormAnticipoBase(prev => ({ ...prev, numeroRecibo: sig }));
                      setLineasAnticipo([]);
                      setNuevaLinea({ concepto_id: "", mes: "" });
                      setShowAnticipoModal(true);
                    }}
                    icon={<Clock size={20} />} />

                  {config.cobroInteresesActivo && deudasConMora.length > 0 && (
                    <AccionTile label="Intereses" acento={acento} onClick={abrirModalIntereses} icon={<Percent size={20} />} />
                  )}

                  <AccionTile label="Recibos" acento={acento} onClick={() => setShowHistorialRecibos(true)} icon={<ScrollText size={20} />} />
                  <AccionTile label="Cta. cobro" acento={acento} onClick={() => setShowCuentaCobro(true)} icon={<FileText size={20} />} />
                  <AccionTile label="Historial" acento={acento} onClick={() => setShowHistorialAnual(true)} icon={<History size={20} />} />

                  {deudas.length > 1 && (
                    <AccionTile label="Pagar todo" acento={acento} variant="primary" onClick={pagarTodoCompleto} icon={<RefreshCcwDot size={20} />} />
                  )}

                  {totalAPagarRecibo > 0 && (
                    <AccionTile label="Quitar todo" acento={acento} variant="outline" onClick={quitarTodo} icon={<XCircle size={20} />} />
                  )}
                </div>
              </div>

              {/* Libro de líneas */}
              {deudas.length === 0 ? (
                <div className="py-14 text-center flex flex-col items-center gap-3">
                  <div className="w-13 h-13 rounded-full flex items-center justify-center" style={{ backgroundColor: hexToRgba(acento, 0.1), color: acento }}>
                    <CheckCircle2 size={26} />
                  </div>
                  <h4 className="text-sm font-black text-slate-800 uppercase tracking-tight">Unidad al día</h4>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Sin deudas pendientes.</p>
                </div>
              ) : (
                <div className={`p-3 sm:p-4 grid grid-cols-1 gap-2.5 ${deudas.length > 1 ? "xl:grid-cols-2" : ""}`}>
                  {deudas.map(d => {
                    const sHoy = calcularValorDeudaHoy(d);
                    const max = maxPagoDeuda(d);
                    const abonado = Number(abonos[d.id] || 0);
                    const tienePago = abonado > 0;
                    const enTope = !!avisoTope[d.id];
                    const enEdicion = editandoObligacionId === d.id;

                    // El mes ya se muestra como etiqueta propia: se quita del título el
                    // sufijo "(MES AÑO)" para no repetirlo.
                    const nombreCompleto: string = d.causaciones_globales?.concepto_nombre || d.concepto_nombre || "";
                    const nombreBase = nombreCompleto
                      .replace(/\s*\((?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)\s+\d{4}\)\s*$/i, "")
                      .trim() || nombreCompleto;
                    const periodoTxt = formatPeriodo(d);
                    const tituloObligacion = `${aTitulo(nombreBase)}${periodoTxt === "CARGO EXTRA" ? "" : ` (${aTitulo(periodoTxt)})`}`;

                    if (enEdicion) {
                      const nombreEdicion = aTitulo(nombreBase);
                      return (
                        <div
                          key={d.id}
                          className="@container relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 transition-all flex flex-col gap-3"
                        >
                          {/* Decoración de esquina: hojas del AppHeader */}
                          <HojasMarca color={acento} className="top-0 right-0 h-[56px] rotate-180 opacity-80" />

                          {/* Fila 1: ícono + divisor + título + cerrar */}
                          <div className="relative flex items-center gap-2.5 sm:gap-3">
                            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                              <Pencil size={17} />
                            </span>
                            <span className="w-px h-8 bg-slate-200 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <h4 className="text-sm sm:text-[15px] font-black text-slate-900 leading-snug break-words min-w-0">
                                {nombreEdicion}
                              </h4>
                              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">Editando obligación</p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0 self-start">
                              <button
                                type="button"
                                onClick={cancelarEdicionObligacion}
                                disabled={guardandoEdicionObligacion}
                                title="Cancelar"
                                className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all disabled:opacity-40"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>

                          {/* Fila 2: Mes + Valor, con las mismas cajas de Saldo / A pagar */}
                          <div className="relative grid grid-cols-2 gap-2">
                            <div className="rounded-xl px-2.5 py-2.5 @sm:px-3 grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 @sm:gap-x-2.5 @sm:gap-y-0 min-w-0" style={{ backgroundColor: hexToRgba(acento, 0.1) }}>
                              <span className="w-6 h-6 @sm:w-9 @sm:h-9 @sm:row-span-2 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                                <Calendar className="w-3 h-3 @sm:w-[15px] @sm:h-[15px]" />
                              </span>
                              <span className="text-[8.5px] @sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none @sm:self-end">Mes</span>
                              <input
                                type="month"
                                autoFocus
                                className="col-span-2 @sm:col-span-1 @sm:col-start-2 @sm:mt-1 w-full min-w-0 bg-transparent outline-none font-black text-[13px] @sm:text-[15px] leading-none text-slate-900 [&::-webkit-calendar-picker-indicator]:opacity-60 [&::-webkit-calendar-picker-indicator]:cursor-pointer"
                                value={formEditarObligacion.mes}
                                onChange={e => setFormEditarObligacion(prev => ({ ...prev, mes: e.target.value }))}
                              />
                            </div>

                            <div className="rounded-xl px-2.5 py-2.5 @sm:px-3 grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 @sm:gap-x-2.5 @sm:gap-y-0 min-w-0 bg-slate-100/80">
                              <span
                                className="w-6 h-6 @sm:w-9 @sm:h-9 @sm:row-span-2 rounded-full flex items-center justify-center shrink-0 font-black text-[11px] @sm:text-sm"
                                style={{ backgroundColor: acento, color: "#111114" }}>
                                $
                              </span>
                              <span className="text-[8.5px] @sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none @sm:self-end">Valor</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                className="col-span-2 @sm:col-span-1 @sm:col-start-2 @sm:mt-1 w-full min-w-0 bg-transparent outline-none font-black text-[clamp(0.9rem,6cqw,1.35rem)] leading-none tabular-nums text-slate-900 placeholder:text-slate-400"
                                value={formEditarObligacion.valor}
                                onChange={e => setFormEditarObligacion(prev => ({ ...prev, valor: e.target.value }))}
                                placeholder="0"
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => guardarEdicionObligacion(d)}
                            disabled={guardandoEdicionObligacion}
                            className="relative w-full py-3 rounded-xl text-[10px] font-black uppercase tracking-widest text-white transition-all active:scale-[0.98] disabled:opacity-40 flex items-center justify-center gap-1.5 hover:opacity-90"
                            style={{ backgroundColor: acento }}
                          >
                            {guardandoEdicionObligacion ? <Loader2 size={11} className="animate-spin" /> : "Guardar cambios"}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={d.id}
                        className={`@container relative overflow-hidden rounded-2xl border p-3 sm:p-4 transition-all flex flex-col gap-3 ${enTope
                          ? "border-rose-300 bg-rose-50/60"
                          : tienePago
                            ? "shadow-sm"
                            : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        style={tienePago && !enTope ? {
                          borderColor: hexToRgba(acento, 0.35),
                          backgroundColor: hexToRgba(acento, 0.05),
                        } : undefined}
                      >
                        {/* Decoración de esquina: hojas del AppHeader */}
                        <HojasMarca color={acento} className="top-0 right-0 h-[56px] rotate-180 opacity-80" />

                        {/* Fila 1: ícono + divisor + concepto/mes + acciones */}
                        <div className="relative flex items-center gap-2.5 sm:gap-3">
                          <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                            <Calendar size={18} />
                          </span>
                          <span className="w-px h-8 bg-slate-200 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <h4 className="text-sm sm:text-[15px] font-black text-slate-900 leading-snug break-words min-w-0">
                                {tituloObligacion}
                              </h4>
                              {d.es_interes && (
                                <span className="shrink-0 mt-0.5 flex items-center gap-0.5 bg-rose-100 text-rose-600 text-[7.5px] font-black uppercase px-1.5 py-0.5 rounded-lg">
                                  <Percent size={8} /> Mora
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 self-start">
                            <button
                              onClick={() => abrirEditarObligacion(d)}
                              title="Editar mes o valor"
                              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all"
                            >
                              <Pencil size={12} />
                            </button>
                            <button
                              onClick={() => eliminarObligacion(d)}
                              disabled={eliminandoId === d.id}
                              title="Eliminar obligación"
                              className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/80 text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-all disabled:opacity-40"
                            >
                              {eliminandoId === d.id
                                ? <Loader2 size={12} className="animate-spin" />
                                : <Trash2 size={12} />}
                            </button>
                          </div>
                        </div>

                        {/* Fila 2: Saldo + A pagar, lado a lado */}
                        <div className="relative grid grid-cols-2 gap-2">
                          <div className="rounded-xl px-2.5 py-2.5 @sm:px-3 grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 @sm:gap-x-2.5 @sm:gap-y-0 min-w-0" style={{ backgroundColor: hexToRgba(acento, 0.1) }}>
                            <span className="w-6 h-6 @sm:w-9 @sm:h-9 @sm:row-span-2 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                              <Layers className="w-3 h-3 @sm:w-[15px] @sm:h-[15px]" />
                            </span>
                            <span className="text-[8.5px] @sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none @sm:self-end">Saldo</span>
                            <p className="col-span-2 @sm:col-span-1 @sm:col-start-2 text-[clamp(0.9rem,6cqw,1.35rem)] font-black tabular-nums leading-none truncate text-slate-900 @sm:mt-1">
                              ${sHoy.toLocaleString("es-CO")}
                            </p>
                          </div>

                          <div className={`rounded-xl px-2.5 py-2.5 @sm:px-3 grid grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 @sm:gap-x-2.5 @sm:gap-y-0 min-w-0 ${enTope ? "bg-rose-100/70" : "bg-slate-100/80"}`}>
                            <span
                              className="w-6 h-6 @sm:w-9 @sm:h-9 @sm:row-span-2 rounded-full flex items-center justify-center shrink-0 font-black text-[11px] @sm:text-sm"
                              style={{ backgroundColor: enTope ? "#fda4af" : tienePago ? acento : "#cbd5e1", color: "#111114" }}>
                              $
                            </span>
                            <span className="text-[8.5px] @sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none @sm:self-end">A pagar</span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={max}
                              className="col-span-2 @sm:col-span-1 @sm:col-start-2 @sm:mt-1 w-full min-w-0 font-black text-[clamp(0.9rem,6cqw,1.35rem)] leading-none tabular-nums outline-none bg-transparent text-slate-900 placeholder:text-slate-400"
                              value={abonos[d.id] || ""}
                              onChange={e => handleAbonoChange(d, e.target.value)}
                              placeholder="0"
                            />
                          </div>
                        </div>
                        {enTope && (
                          <p className="relative text-[8px] font-black text-rose-500 uppercase -mt-1.5 flex items-center justify-end gap-0.5">
                            <Lock size={8} /> Máx. ${max.toLocaleString("es-CO")}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Panel anticipos activos */}
            {anticiposActivos.length > 0 && (
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Clock size={12} className="text-amber-500" />
                  <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest">
                    Anticipos pendientes de pago — incluidos arriba
                  </p>
                </div>
                <div className="space-y-2">
                  {anticiposActivos.map(a => (
                    <div key={a.id} className="flex items-center justify-between bg-white rounded-lg px-3 py-2.5 border border-amber-100">
                      <p className="text-[10px] font-bold text-slate-800 uppercase leading-tight flex-1 mr-2 break-words">
                        {a.concepto_nombre}
                      </p>
                      <span className="text-[10px] font-black text-amber-700 tabular-nums flex-shrink-0">
                        ${Number(a.saldo_pendiente).toLocaleString("es-CO")}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-[9px] text-amber-400 font-semibold mt-2.5 text-right">
                  Al pagar, quedarán como crédito para la causación
                </p>
              </div>
            )}
          </div>

          {/* ── COLUMNA DERECHA — Comprobante de caja (mismo lenguaje visual que Obligaciones) ── */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm lg:sticky lg:top-6">

              {/* Header */}
              <div className="relative overflow-hidden px-4 py-4 sm:px-6 sm:py-5 flex items-center gap-3" style={{ background: FONDO_PANEL }}>
                <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
                <span className="relative w-1 h-8 rounded-full shrink-0" style={{ backgroundColor: acento }} />
                <span className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg border-2 border-white/90 flex items-center justify-center shrink-0 text-white">
                  <ReceiptText size={15} />
                </span>
                <div className="relative min-w-0">
                  <h3 className="text-white font-black text-[13px] sm:text-lg uppercase tracking-[0.12em] sm:tracking-[0.2em] truncate">Comprobante de caja</h3>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wide mt-0.5 truncate">
                    {resSeleccionado.nombre} · {formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)}
                  </p>
                </div>
              </div>

              <div className="p-3 sm:p-4 flex flex-col gap-2.5">

                {/* Fecha del recibo + N° de recibo */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <CampoFechaRecibo
                    label="Fecha del recibo"
                    value={formRecibo.fecha}
                    onChange={v => setFormRecibo({ ...formRecibo, fecha: v })}
                    acento={acento}
                  />
                  <div className="rounded-xl px-3 py-2.5 bg-slate-100/80 flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                      <Hash size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[8.5px] sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">N° de recibo</p>
                      <input
                        className="w-full mt-1.5 bg-transparent outline-none font-black text-slate-900 text-[15px] leading-none"
                        value={formRecibo.numero}
                        onChange={e => setFormRecibo({ ...formRecibo, numero: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Medio de pago */}
                <div className="rounded-xl px-3 py-2.5 bg-slate-100/80">
                  <p className="text-[8.5px] sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none mb-2">Medio de pago</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { m: "Transferencia", icon: <ArrowLeftRight size={16} /> },
                      { m: "Efectivo", icon: <Banknote size={17} /> },
                    ].map(({ m, icon }) => {
                      const activo = formRecibo.metodo === m;
                      return (
                        <button key={m} type="button" onClick={() => setFormRecibo({ ...formRecibo, metodo: m })}
                          className={`flex items-center justify-center gap-1.5 sm:gap-2 py-3 rounded-lg border-[1.5px] text-[10px] sm:text-[11px] font-black uppercase tracking-wide transition-all active:scale-[0.98] ${activo ? "text-slate-900 bg-white" : "border-transparent bg-white/60 text-slate-500 hover:text-slate-700"}`}
                          style={activo ? { backgroundColor: hexToRgba(acento, 0.14), borderColor: acento } : undefined}>
                          <span className="shrink-0" style={activo ? { color: acento } : undefined}>{icon}</span>
                          {m}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Referencia */}
                <div className="rounded-xl px-3 py-2.5 bg-slate-100/80 flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                    <CreditCard size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[8.5px] sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">Referencia</p>
                    <input
                      className="w-full mt-1.5 bg-transparent outline-none font-black text-slate-900 text-[15px] leading-none placeholder:text-slate-400 placeholder:font-semibold"
                      placeholder="Ref bancaria..."
                      value={formRecibo.referencia}
                      onChange={e => setFormRecibo({ ...formRecibo, referencia: e.target.value })}
                    />
                  </div>
                </div>

                {/* Fecha de consignación */}
                <CampoFechaRecibo
                  label="Fecha consignación"
                  value={formRecibo.fechaTransaccion}
                  onChange={v => setFormRecibo({ ...formRecibo, fechaTransaccion: v })}
                  acento={acento}
                />

                {/* Totales: a recibir y saldo restante */}
                <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                  <div className="rounded-xl px-3 py-2.5 min-w-0" style={{ backgroundColor: hexToRgba(acento, 0.1) }}>
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
                        <ReceiptText size={15} />
                      </span>
                      <p className="text-[8.5px] sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">A recibir</p>
                    </div>
                    <h4 className="mt-2 text-lg sm:text-xl font-black tabular-nums truncate text-slate-900">${totalAPagarRecibo.toLocaleString("es-CO")}</h4>
                  </div>
                  <div className="rounded-xl px-3 py-2.5 min-w-0 bg-slate-100/80">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-slate-300 text-slate-700">
                        <Wallet size={15} />
                      </span>
                      <p className="text-[8.5px] sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">Saldo restante</p>
                    </div>
                    <h4 className="mt-2 text-lg sm:text-xl font-black tabular-nums truncate text-slate-900">
                      ${Math.abs(totalDeudaAcumulada - totalAPagarRecibo).toLocaleString("es-CO")}
                    </h4>
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-slate-100/80 rounded-xl px-3 py-2.5">
                  <Info size={18} className="text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-500 leading-relaxed">
                    Cada valor queda limitado automáticamente al saldo exacto de su concepto: no es posible cobrar de más.
                  </p>
                </div>

                <button onClick={procesarPago} disabled={procesando || totalAPagarRecibo <= 0}
                  className="w-full font-black py-3.5 rounded-xl uppercase tracking-widest text-[11px] sm:text-xs transition-all active:scale-[0.98] disabled:opacity-40 flex items-center justify-center gap-2"
                  style={{ backgroundColor: acento, color: "#111114", boxShadow: `0 10px 20px -8px ${hexToRgba(acento, 0.5)}` }}>
                  {procesando ? <Loader2 className="animate-spin" size={16} /> : <>Procesar y guardar <ChevronRight size={15} /></>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          MODAL INTERESES DE MORA — lista con filtros por año y concepto
      ══════════════════════════════════════════════════════════════════ */}
      {showInteresesModal && resSeleccionado && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 max-h-[92vh] flex flex-col">
            <ModalEncabezado
              acento={acento}
              icono={<Percent size={18} />}
              titulo="Intereses de Mora"
              fondo={FONDO_PANEL}
              subtitulo={`${resSeleccionado.nombre} · ${formatearUnidad(resSeleccionado.torre, resSeleccionado.apartamento, config.formatoUnidad)}`}
              onClose={() => setShowInteresesModal(false)}
            />

            {/* Filtros: año y concepto (menús desplegables) */}
            {deudasConMora.length > 0 && (aniosDisponiblesIntereses.length > 1 || conceptosDisponiblesIntereses.length > 1) && (
              <div className="grid grid-cols-2 gap-2.5 px-4 sm:px-5 py-3.5 shrink-0 border-b border-slate-100">
                {aniosDisponiblesIntereses.length > 1 && (
                  <SelectFiltro
                    className={conceptosDisponiblesIntereses.length > 1 ? "" : "col-span-2"}
                    caption="Año"
                    tinta={tintaAcento}
                    valor={filtroAnioIntereses}
                    onChange={setFiltroAnioIntereses}
                    opciones={[
                      { valor: "TODOS", etiqueta: "Todos los años", cuenta: Object.values(conteoPorAnioIntereses).reduce((a, b) => a + b, 0) },
                      ...aniosDisponiblesIntereses.map(a => ({ valor: a, etiqueta: a, cuenta: conteoPorAnioIntereses[a] || 0 })),
                    ]}
                  />
                )}
                {conceptosDisponiblesIntereses.length > 1 && (
                  <SelectFiltro
                    className={aniosDisponiblesIntereses.length > 1 ? "" : "col-span-2"}
                    caption="Concepto"
                    tinta={tintaAcento}
                    valor={filtroConceptoIntereses}
                    onChange={setFiltroConceptoIntereses}
                    opciones={[
                      { valor: "TODOS", etiqueta: "Todos los conceptos", cuenta: Object.values(conteoPorConceptoIntereses).reduce((a, b) => a + b, 0) },
                      ...conceptosDisponiblesIntereses.map(c => ({ valor: c, etiqueta: c, cuenta: conteoPorConceptoIntereses[c] || 0 })),
                    ]}
                  />
                )}
              </div>
            )}

            {deudasConMora.length === 0 ? (
              <p className="text-center text-slate-400 text-[10px] font-bold uppercase tracking-widest py-12 px-4">
                Esta unidad no tiene obligaciones vencidas.
              </p>
            ) : (
              <>
                {/* Barra: marcar/quitar todos + contador */}
                <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-slate-50 border-b border-slate-100 shrink-0">
                  <label className={`flex items-center gap-3 select-none ${seleccionablesIntereses.length === 0 ? "opacity-40" : "cursor-pointer"}`}>
                    <input
                      type="checkbox"
                      className="w-4 h-4 shrink-0"
                      style={{ accentColor: acento }}
                      checked={todasMarcadasIntereses}
                      disabled={seleccionablesIntereses.length === 0}
                      onChange={e => toggleSeleccionFiltradas(e.target.checked)}
                    />
                    <span className="text-[11px] font-black text-slate-700 uppercase tracking-wide">
                      {todasMarcadasIntereses ? "Quitar todos" : "Marcar todos"}
                    </span>
                  </label>
                  <span className="text-[11px] font-bold text-slate-400">
                    {deudasConMoraFiltradas.length} encontrada{deudasConMoraFiltradas.length !== 1 ? "s" : ""}
                  </span>
                </div>

                <div className="overflow-y-auto flex-1 min-h-0">
                  {deudasConMoraFiltradas.length === 0 ? (
                    <p className="text-center text-slate-400 text-[10px] font-bold uppercase tracking-widest py-12 px-4">
                      Ninguna obligación coincide con el filtro seleccionado.
                    </p>
                  ) : (
                    deudasConMoraFiltradas.map(d => {
                      const calc = calculosIntereses[d.id];
                      const capital = calcularValorDeudaHoy(d);
                      const interes = calc?.total || 0;
                      const sinTasa = !!calc && calc.mesesFaltantes.length > 0;
                      const seleccionable = interes > 0;
                      const seleccionado = !!seleccionIntereses[d.id] && seleccionable;
                      const [vy, vm, vd] = (d.fecha_vencimiento || "").split("-");
                      const vence = vy ? `${vd}/${vm}/${vy}` : "—";
                      const dias = diasEnMora(d);
                      return (
                        <label
                          key={d.id}
                          className={`flex items-start gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-100 last:border-b-0 transition-colors ${seleccionable ? "cursor-pointer" : "cursor-not-allowed opacity-60"} ${seleccionable ? "hover:bg-slate-50" : ""}`}
                        >
                          <input
                            type="checkbox"
                            className="mt-0.5 w-4 h-4 shrink-0"
                            style={{ accentColor: acento }}
                            checked={seleccionado}
                            disabled={!seleccionable}
                            onChange={e => setSeleccionIntereses(prev => ({ ...prev, [d.id]: e.target.checked }))}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] font-black text-slate-800 uppercase leading-tight break-words">
                              {nombreConceptoDeuda(d)} <span className="text-slate-400 font-bold">· {formatPeriodo(d)}</span>
                            </p>
                            <p className="text-[10.5px] font-semibold text-slate-400 mt-0.5">
                              Vence {vence} · {dias} día{dias !== 1 ? "s" : ""} en mora · Capital ${capital.toLocaleString("es-CO")}
                            </p>
                            {sinTasa && (
                              <p className="text-[9.5px] font-black text-amber-600 uppercase mt-1 flex items-center gap-1">
                                <AlertTriangle size={10} className="shrink-0" /> Falta tasa de {calc!.mesesFaltantes.join(", ")}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 text-[13px] font-black tabular-nums" style={{ color: interes > 0 ? tintaAcento : "#94a3b8" }}>
                            +${interes.toLocaleString("es-CO")}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>

                <div className="p-4 sm:p-5 border-t border-slate-100 space-y-3 shrink-0">
                  <div className="flex items-center justify-between rounded-xl px-4 py-3.5" style={{ background: FONDO_OSCURO }}>
                    <div>
                      <span className="block text-slate-400 text-[9px] font-black uppercase tracking-widest">Total a agregar</span>
                      <span className="block text-slate-500 text-[10px] font-bold mt-0.5">
                        {seleccionadasIntereses.length} seleccionada{seleccionadasIntereses.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                    <span className="text-white text-lg font-black tabular-nums">${totalInteresesSeleccionado.toLocaleString("es-CO")}</span>
                  </div>
                  <button
                    onClick={aplicarInteresesSeleccionados}
                    disabled={guardandoIntereses || totalInteresesSeleccionado <= 0}
                    className="w-full font-black py-4 rounded-xl uppercase tracking-widest text-[11px] transition-all active:scale-[0.98] hover:brightness-105 disabled:opacity-30 flex items-center justify-center gap-2"
                    style={{ backgroundColor: acento, color: "#111114", boxShadow: `0 10px 20px -8px ${hexToRgba(acento, 0.5)}` }}
                  >
                    {guardandoIntereses ? <Loader2 className="animate-spin" size={16} /> : <>Agregar a Obligaciones <ChevronRight size={14} /></>}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          MODAL CARGO MANUAL
      ══════════════════════════════════════════════════════════════════ */}
      {showManualModal && resSeleccionado && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
            <ModalEncabezado
              acento={acento}
              icono={<Plus size={19} />}
              titulo="Cargo Extraordinario"
              fondo={FONDO_PANEL}
              subtitulo={`${formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)} · ${resSeleccionado.nombre}`}
              onClose={() => setShowManualModal(false)}
            />
            <form onSubmit={guardarCargoManual} className="p-5 space-y-4">
              <div>
                <label className="text-[9px] font-black text-slate-700 uppercase tracking-widest mb-1.5 block">Descripción del Cargo</label>
                <input
                  className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl outline-none font-bold text-slate-900 text-sm uppercase focus:bg-white focus:border-[var(--accent)] focus:ring-4 focus:ring-[color:var(--accent-ring)] transition-all placeholder:text-slate-400"
                  placeholder="EJ: MULTA, DAÑO, SALÓN..."
                  value={formManual.concepto}
                  onChange={e => setFormManual({ ...formManual, concepto: e.target.value })}
                  required autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-700 uppercase tracking-widest block">Periodo</label>
                  <div className="relative">
                    <Calendar className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: acento }} size={13} />
                    <input type="month"
                      className="w-full bg-slate-50 border border-slate-200 p-3 pl-8 rounded-xl font-bold text-slate-800 text-xs outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 focus:ring-[color:var(--accent-ring)] transition-all"
                      value={formManual.mes}
                      onChange={e => setFormManual({ ...formManual, mes: e.target.value })}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-black text-slate-700 uppercase tracking-widest block">Valor</label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: tintaAcento }} size={13} />
                    <input type="number" inputMode="numeric" min={0}
                      className="w-full border p-3 pl-8 rounded-xl font-black text-sm text-slate-900 outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[color:var(--accent-ring)] transition-all"
                      style={{ backgroundColor: hexToRgba(acento, 0.1), borderColor: hexToRgba(acento, 0.3) }}
                      placeholder="0" value={formManual.valor}
                      onChange={e => setFormManual({ ...formManual, valor: e.target.value })}
                      required
                    />
                  </div>
                </div>
              </div>
              <button type="submit" disabled={guardandoManual}
                className="w-full font-black py-4 rounded-xl uppercase text-[10px] tracking-[0.15em] active:scale-[0.98] hover:brightness-105 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
                style={{ backgroundColor: acento, color: "#111114", boxShadow: `0 10px 20px -8px ${hexToRgba(acento, 0.5)}` }}>
                {guardandoManual ? <Loader2 className="animate-spin" size={15} /> : <>AGREGAR Y RECARGAR <ChevronRight size={13} /></>}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          MODAL PAGO ANTICIPADO (MULTI-LÍNEA)
      ══════════════════════════════════════════════════════════════════ */}
      {showAnticipoModal && resSeleccionado && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-md z-[500] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200 flex flex-col max-h-[95vh]">

            {/* Header */}
            <ModalEncabezado
              acento={acento}
              icono={<Clock size={18} />}
              titulo="Pagos Anticipados"
              fondo={FONDO_PANEL}
              subtitulo={`${resSeleccionado.nombre} · ${formatearUnidad(`T${resSeleccionado.torre.slice(-1)}`, resSeleccionado.apartamento, config.formatoUnidad)}`}
              onClose={() => setShowAnticipoModal(false)}
            />

            <form onSubmit={guardarAnticipo} className="flex-1 overflow-y-auto">

              {/* ══ PASO 1: AGREGAR CONCEPTOS ══════════════════════════ */}
              <div className="p-4 sm:p-5 space-y-3">
                {/* Etiqueta de paso */}
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black flex-shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>1</span>
                  <p className="text-[9px] font-black text-slate-700 uppercase tracking-widest">¿Qué mes va a pagar por adelantado?</p>
                </div>

                {/* Selector concepto + mes */}
                <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: hexToRgba(acento, 0.07), borderColor: hexToRgba(acento, 0.25) }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-700 uppercase tracking-widest block">Concepto</label>
                      <select
                        className="w-full bg-white border border-slate-200 p-3 rounded-xl font-bold text-sm outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[color:var(--accent-ring)] transition-all appearance-none"
                        value={nuevaLinea.concepto_id}
                        onChange={e => setNuevaLinea(prev => ({ ...prev, concepto_id: e.target.value }))}
                      >
                        <option value="">Seleccionar...</option>
                        {conceptosPago.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-700 uppercase tracking-widest block">Mes Futuro</label>
                      <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: acento }} size={13} />
                        <input type="month"
                          className="w-full bg-white border border-slate-200 p-3 pl-9 rounded-xl font-bold text-sm outline-none focus:border-[var(--accent)] focus:ring-4 focus:ring-[color:var(--accent-ring)] transition-all"
                          value={nuevaLinea.mes}
                          min={minMesAnticipo()}
                          onChange={e => setNuevaLinea(prev => ({ ...prev, mes: e.target.value }))}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Preview del valor sugerido */}
                {nuevaLinea.concepto_id && nuevaLinea.mes && (() => {
                  const vals = calcularValoresPorConcepto(nuevaLinea.concepto_id);
                  return vals.m1 > 0 ? (
                    <div className="flex items-center justify-between bg-white rounded-xl px-3 py-2.5 border" style={{ borderColor: hexToRgba(acento, 0.35) }}>
                      <div>
                        <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: tintaAcento }}>Valor con descuento (días 1–10)</p>
                        <p className="text-[8px] text-slate-400 mt-0.5">Se puede ajustar después de agregar</p>
                      </div>
                      <span className="text-base font-black tabular-nums" style={{ color: tintaAcento }}>${vals.m1.toLocaleString("es-CO")}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 bg-rose-50 rounded-xl px-3 py-2 border border-rose-100">
                      <AlertCircle size={12} className="text-rose-400 flex-shrink-0" />
                      <span className="text-[9px] font-black text-rose-500 uppercase">Sin vehículos registrados para este concepto</span>
                    </div>
                  );
                })()}

                <button type="button" onClick={agregarLineaAnticipo}
                  disabled={!nuevaLinea.concepto_id || !nuevaLinea.mes}
                  className="w-full hover:brightness-105 disabled:opacity-30 font-black py-3 rounded-xl text-[10px] uppercase tracking-widest transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                  style={{ backgroundColor: acento, color: "#111114" }}>
                  <Plus size={12} /> Agregar al recibo
                </button>
              </div>

              {/* ── Lista de conceptos agregados ── */}
              {lineasAnticipo.length > 0 ? (
                <div className="px-4 sm:px-5 space-y-2">
                  <p className="text-[9px] font-black text-slate-700 uppercase tracking-widest pt-1">
                    Conceptos en este recibo ({lineasAnticipo.length})
                  </p>
                  {lineasAnticipo.map((l, idx) => {
                    const c = conceptosPago.find(c => c.id === parseInt(l.concepto_id));
                    const valorFinal = getValorLinea(l);
                    const esPersonalizado = Number(l.valorPersonalizado) > 0;
                    return (
                      <div key={l.id} className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-[9px] font-black" style={{ backgroundColor: hexToRgba(acento, 0.16), color: tintaAcento }}>
                          {idx + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] font-black text-slate-900 uppercase leading-tight">{c?.nombre}</p>
                          <p className="text-[9px] font-bold" style={{ color: tintaAcento }}>{mesLabel(l.mes)}</p>
                        </div>

                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          {l.editandoValor ? (
                            <>
                              <div className="relative w-24">
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 font-black text-xs" style={{ color: acento }}>$</span>
                                <input type="number" inputMode="numeric" autoFocus
                                  className="w-full bg-slate-50 border p-2 pl-6 rounded-lg text-sm font-black outline-none focus:border-[var(--accent)]"
                                  style={{ borderColor: hexToRgba(acento, 0.5) }}
                                  placeholder={l.valorSugerido.toString()}
                                  value={l.valorPersonalizado}
                                  onChange={e => setLineasAnticipo(prev => prev.map(x =>
                                    x.id === l.id ? { ...x, valorPersonalizado: e.target.value } : x
                                  ))}
                                />
                              </div>
                              <button type="button"
                                onClick={() => setLineasAnticipo(prev => prev.map(x =>
                                  x.id === l.id ? { ...x, editandoValor: false } : x
                                ))}
                                className="text-[9px] font-black px-2 py-1.5 rounded-lg whitespace-nowrap transition-colors"
                                style={{ color: acento, backgroundColor: hexToRgba(acento, 0.1) }}>
                                OK
                              </button>
                            </>
                          ) : (
                            <div className="text-right">
                              <div className="flex items-center gap-1">
                                <span className="text-sm font-black tabular-nums" style={{ color: esPersonalizado ? acento : tintaAcento }}>
                                  ${valorFinal.toLocaleString("es-CO")}
                                </span>
                                <button type="button"
                                  onClick={() => setLineasAnticipo(prev => prev.map(x =>
                                    x.id === l.id ? { ...x, editandoValor: true } : x
                                  ))}
                                  className="text-slate-300 hover:text-slate-600 transition-colors p-0.5">
                                  <Pencil size={10} />
                                </button>
                              </div>
                              {esPersonalizado && (
                                <p className="text-[8px] text-slate-400">sugerido ${l.valorSugerido.toLocaleString("es-CO")}</p>
                              )}
                            </div>
                          )}
                        </div>

                        <button type="button"
                          onClick={() => setLineasAnticipo(prev => prev.filter(x => x.id !== l.id))}
                          className="text-slate-200 hover:text-rose-500 transition-colors flex-shrink-0 p-1">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}

                  <div className="rounded-xl px-4 py-3 flex items-center justify-between" style={{ background: FONDO_OSCURO }}>
                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total anticipo</span>
                    <span className="text-lg font-black text-white tabular-nums">${totalAnticipo.toLocaleString("es-CO")}</span>
                  </div>
                </div>
              ) : (
                <div className="px-4 sm:px-5">
                  <div className="py-4 text-center border border-dashed rounded-xl" style={{ borderColor: hexToRgba(acento, 0.4), backgroundColor: hexToRgba(acento, 0.05) }}>
                    <Clock size={18} className="mx-auto mb-1.5" style={{ color: acento }} />
                    <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                      Agrega al menos un concepto arriba
                    </p>
                  </div>
                </div>
              )}

              {/* ══ BOTÓN FINAL ════════════════════════════════════════ */}
              <div className="px-4 sm:px-5 pb-5 pt-4">
                <div className="rounded-xl border px-4 py-3 mb-3 flex items-start gap-2" style={{ backgroundColor: hexToRgba(acento, 0.07), borderColor: hexToRgba(acento, 0.25) }}>
                  <Clock size={13} className="mt-0.5 flex-shrink-0" style={{ color: tintaAcento }} />
                  <p className="text-[9px] font-bold text-slate-600 leading-relaxed">
                    Los anticipos se agregarán a la lista de obligaciones de la unidad. Págalos junto con otras deudas desde el trámite de caja normal.
                  </p>
                </div>
                <button type="submit"
                  disabled={guardandoAnticipo || lineasAnticipo.length === 0}
                  className="w-full hover:brightness-105 font-black py-4 rounded-xl uppercase text-[10px] tracking-[0.15em] active:scale-[0.98] disabled:opacity-40 transition-all flex items-center justify-center gap-2"
                  style={{ backgroundColor: acento, color: "#111114", boxShadow: `0 10px 20px -8px ${hexToRgba(acento, 0.5)}` }}>
                  {guardandoAnticipo
                    ? <Loader2 className="animate-spin" size={15} />
                    : <><Clock size={13} /> Agregar a obligaciones</>
                  }
                </button>
                {lineasAnticipo.length === 0 && (
                  <p className="text-center text-[9px] text-slate-300 font-bold mt-2">Agrega al menos un concepto en el paso 1</p>
                )}
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Atajos nuevos del header: mismos componentes que ya existen en Deudores */}
      {showCuentaCobro && resSeleccionado && (
        <CuentaCobro
          residente={resSeleccionado}
          deudas={deudas}
          onClose={() => setShowCuentaCobro(false)}
        />
      )}
      {showHistorialAnual && resSeleccionado && (
        <HistorialPagosAnual
          residente={resSeleccionado}
          onClose={() => setShowHistorialAnual(false)}
        />
      )}
      {showHistorialRecibos && resSeleccionado && (
        <HistorialRecibos
          residente={resSeleccionado}
          onClose={() => setShowHistorialRecibos(false)}
        />
      )}
      {showImpresionLote && (
        <ImpresionRecibosLote onClose={() => setShowImpresionLote(false)} />
      )}
    </div>
  );
}


// ── Botón de acción del encabezado de Obligaciones ──────────────────────────
function AccionTile({ icon, label, onClick, acento, variant = "normal" }: {
  icon: React.ReactNode; label: string; onClick: () => void; acento: string;
  variant?: "normal" | "primary" | "outline";
}) {
  const tileStyle =
    variant === "primary" ? { backgroundColor: acento, color: "#111114" }
      : variant === "outline" ? { color: acento, border: `1.5px solid ${hexToRgba(acento, 0.45)}` }
        : { color: acento };
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-center gap-2 group min-w-0 sm:w-[68px]">
      <span
        className={`relative overflow-hidden w-full max-w-[64px] h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center transition-all group-active:scale-90 ${variant === "normal" ? "bg-white/[0.09] border border-white/[0.12] group-hover:bg-white/[0.16] group-hover:border-white/[0.2]" : ""}`}
        style={tileStyle}>
        <HojasMarca color={variant === "primary" ? "#14110a" : acento} className={`bottom-0 left-0 w-full ${variant === "primary" ? "opacity-40" : "opacity-60"}`} />
        <span className="relative z-10 flex items-center justify-center">{icon}</span>
      </span>
      <span className={`text-[9px] sm:text-[10px] font-bold uppercase tracking-wide text-center leading-tight whitespace-nowrap ${variant === "primary" ? "text-white" : "text-slate-200"}`}>
        {label}
      </span>
    </button>
  );
}

// ── Campo de fecha del comprobante (ícono a la izquierda + calendario a la derecha) ──
function CampoFechaRecibo({ label, value, onChange, acento }: {
  label: string; value: string; onChange: (v: string) => void; acento: string;
}) {
  return (
    <div className="rounded-xl px-3 py-2.5 bg-slate-100/80 flex items-center gap-3 min-w-0">
      <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: "#111114" }}>
        <Calendar size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[8.5px] sm:text-[9px] font-black text-slate-500 uppercase tracking-widest leading-none">{label}</p>
        <input
          type="date"
          value={value}
          onChange={e => onChange(e.target.value)}
          className="w-full mt-1.5 bg-transparent outline-none font-black text-slate-900 text-[15px] leading-none"
        />
      </div>
    </div>
  );
}


// "PARQUEADERO MOTO" -> "Parqueadero Moto" (conectores en minúscula)
function aTitulo(texto: string): string {
  const conectores = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "en", "a", "al", "por", "para", "con"]);
  return (texto || "")
    .toLocaleLowerCase("es-CO")
    .split(/(\s+)/)
    .map((parte, i) => {
      if (!parte.trim()) return parte;
      if (i > 0 && conectores.has(parte)) return parte;
      return parte.charAt(0).toLocaleUpperCase("es-CO") + parte.slice(1);
    })
    .join("");
}