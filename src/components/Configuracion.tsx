"use client";
import TarifasAnuales from "./TarifasAnuales";
import { useState, useEffect, useRef, useMemo, type ComponentType, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import {
  Plus, Edit, X, Loader2, Percent, Settings, Trash2, Upload,
  Building2, Save, CheckCircle2, Palette, LayoutGrid, ChevronDown, ChevronUp,
  Hash, Sparkles, Info, User, KeyRound, Eye, EyeOff, ShieldCheck,
  LogOut, Mail, AlertTriangle, Wallet, Download, Database, RotateCcw,
  ShieldAlert, FileCheck2, CalendarClock, AppWindow, Search, SlidersHorizontal,
  Users, Car, Zap, Bike, UserCheck,
} from "lucide-react";
import {
  LOGO_GENERICO, ESTRUCTURA_TORRES_DEFAULT, COLOR_ACENTO_DEFAULT, FormatoUnidad, ConfigGlobal,
} from "@/lib/useConfigGlobal";
import { FAVICON_ICONS, FAVICON_ICON_DEFAULT, FAVICON_LOGO_ID, colorGlifoParaFondo } from "@/lib/faviconIcons";
import { hexToRgba, formatearUnidad, mesColStr } from "@/lib/utils";
import { HeaderLeaves } from "./ui/BrandDecor";
import { CargandoInline } from "@/components/ui/PantallaCarga";
import RespaldoCompleto from "@/components/RespaldoCompleto";

// Paleta ampliada de colores para el acento de la plataforma,
// organizada por familia de tono (2 variantes por familia = mucha más variedad)
const COLORES_SUGERIDOS = [
  // Rojos / Naranjas / Ámbares
  "#ef4444", "#dc2626", "#f97316", "#ea580c", "#f59e0b", "#d97706",
  // Amarillos / Limas / Verdes
  "#eab308", "#ca8a04", "#84cc16", "#65a30d", "#22c55e", "#16a34a",
  // Esmeraldas / Teals / Cyans
  "#10b981", "#059669", "#14b8a6", "#0d9488", "#06b6d4", "#0891b2",
  // Celestes / Azules / Índigos
  "#0ea5e9", "#0284c7", "#3b82f6", "#2563eb", "#6366f1", "#4f46e5",
  // Violetas / Púrpuras / Fucsias
  "#8b5cf6", "#7c3aed", "#a855f7", "#9333ea", "#d946ef", "#c026d3",
  // Rosas / Rosados-rojos
  "#ec4899", "#db2777", "#f43f5e", "#e11d48",
  // Neutros
  "#64748b", "#475569", "#57534e", "#111114",
];

// Determina si un color hex es "claro" (para elegir un check oscuro sobre él)
function esColorClaro(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.68;
}

type TabId = "cuenta" | "general" | "apariencia" | "estructura" | "cobranza" | "respaldo";

// Identificador del formato de respaldo — permite detectar archivos ajenos
// o de una versión incompatible antes de intentar restaurarlos.
const RESPALDO_TIPO = "respaldo-configuracion-conjunto";
const RESPALDO_VERSION = 1;

// Forma esperada de un archivo de respaldo válido.
interface RespaldoConceptoPago {
  id?: number;
  nombre: string;
  cobro_por_vehiculo: boolean;
  monto_1_10: number;
  monto_11_20: number;
  monto_21_adelante: number;
  auto_cobro?: boolean;
  aplica_a?: string;
  residentes_personalizados?: number[] | null;
}
interface RespaldoConfigGlobal {
  nombre_conjunto?: string;
  nit?: string;
  direccion?: string;
  ciudad?: string;
  telefono?: string;
  email?: string;
  texto_pie_recibo?: string;
  tasa_mora?: number;
  color_acento?: string;
  formato_unidad?: string;
  estructura_torres?: Record<string, string[]>;
  logo_url?: string | null;
  [key: string]: any;
}
interface ArchivoRespaldo {
  tipo: string;
  version: number;
  generado_en: string;
  nombre_conjunto: string;
  configuracion_global: RespaldoConfigGlobal;
  conceptos_pago: RespaldoConceptoPago[];
}

interface ConfiguracionProps {
  role?: string;
  /** Nombre del usuario actualmente autenticado (mostrado en el encabezado / sidebar). */
  adminName?: string;
  /** Notifica a la app (Sidebar, encabezado, etc.) un cambio en la config global
   *  para que se refleje al instante, sin esperar a Supabase Realtime. */
  onConfigChange?: (cambios: Partial<ConfigGlobal>) => void;
  /** Notifica a la app que el nombre del usuario logueado cambió, para reflejarlo al instante. */
  onAdminNameChange?: (nombre: string) => void;
  /** Permite cerrar sesión desde la pestaña "Mi Cuenta". Opcional. */
  onLogout?: () => void;
}

// Negro puro, igual que Recaudo.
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

// Tarjeta KPI del panel oscuro. En celular se oculta el icono y el subtítulo para que quepan 3 en fila.
function KpiOscuro({ icono: Icono, color, label, valor, sub }: {
  icono: ComponentType<{ size?: number }>; color: string; label: string; valor: ReactNode; sub?: string;
}) {
  return (
    <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5 sm:p-3 min-w-0 flex items-center gap-2.5 sm:gap-3">
      <span className="hidden sm:flex w-10 h-10 rounded-full items-center justify-center shrink-0 ring-1"
        style={{ backgroundColor: hexToRgba(color, 0.18), color, ["--tw-ring-color" as any]: hexToRgba(color, 0.35) }}>
        <Icono size={16} />
      </span>
      <span className="hidden sm:block w-px h-8 bg-white/10 shrink-0" />
      <div className="min-w-0">
        <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wide leading-tight truncate">{label}</p>
        <p className="text-white font-extrabold text-xl sm:text-2xl tabular-nums leading-tight truncate">{valor}</p>
        {sub && <p className="hidden sm:block text-[10.5px] text-slate-500 font-semibold truncate">{sub}</p>}
      </div>
    </div>
  );
}

// Encabezado oscuro de cada sección: icono en cuadrado de acento, título y (opcional) acciones a la derecha.
function EncabezadoSeccion({ icono, titulo, acento, children }: {
  icono: ReactNode; titulo: string; acento: string; children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden flex items-center gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3 border-b border-white/[0.08]" style={{ background: FONDO_PANEL }}>
      <HojasMarca color={acento} className="bottom-0 right-0 h-full opacity-50" />
      <span className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: acento, color: textoSobre(acento) }}>
        {icono}
      </span>
      <h3 className="relative min-w-0 flex-1 text-white font-bold text-sm sm:text-base leading-tight truncate">{titulo}</h3>
      {children && <div className="relative flex items-center gap-2 shrink-0">{children}</div>}
    </div>
  );
}

export default function Configuracion({ role, adminName, onConfigChange, onAdminNameChange, onLogout }: ConfiguracionProps) {
  const [tab, setTab] = useState<TabId>("cuenta");

  const [conceptos, setConceptos] = useState<any[]>([]);

  // ── INTERÉS DE MORA — activación e historial de tasas mensuales ──────────
  const [cobroInteresesActivo, setCobroInteresesActivo] = useState(false);
  const [guardandoToggleIntereses, setGuardandoToggleIntereses] = useState(false);
  const [tasasHistorico, setTasasHistorico] = useState<any[]>([]);
  const [nuevaTasaMes, setNuevaTasaMes] = useState(mesColStr());
  const [nuevaTasaValor, setNuevaTasaValor] = useState("");
  const [busquedaTasa, setBusquedaTasa] = useState("");
  const [filtroAnioTasa, setFiltroAnioTasa] = useState("todos");
  const [ordenTasa, setOrdenTasa] = useState<"recientes" | "antiguas">("recientes");
  const [guardandoTasa, setGuardandoTasa] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [nuevo, setNuevo] = useState({ nombre: "", porVehiculo: "No", m1: "", m2: "", m3: "" });

  // ── Cobro automático por concepto (el 1 de cada mes) ──
  const [autoCobro, setAutoCobro] = useState(false);
  const [aplicaA, setAplicaA] = useState<"TODOS" | "PERSONALIZADO">("TODOS");
  const [residentesAuto, setResidentesAuto] = useState<Set<number>>(new Set());
  const [busquedaResidenteAuto, setBusquedaResidenteAuto] = useState("");
  const [residentesLista, setResidentesLista] = useState<any[]>([]);

  // ── Datos del conjunto (logo, nombre, NIT, etc.) ──
  const [datosConjunto, setDatosConjunto] = useState({
    nombre_conjunto: "", nit: "", direccion: "", ciudad: "", telefono: "", email: "", texto_pie_recibo: "",
  });
  const [logoUrl, setLogoUrl] = useState<string>(LOGO_GENERICO);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const formTasaRef = useRef<HTMLFormElement>(null);

  // ── Firmas del Recibo de Caja (administración y contador) ──
  const [firmaAdminUrl, setFirmaAdminUrl] = useState<string | null>(null);
  const [firmaContadorUrl, setFirmaContadorUrl] = useState<string | null>(null);
  // ── Firma de los Documentos (paz y salvo, cartas, certificados, multas…) — independiente de las del recibo ──
  const [firmaDocumentosUrl, setFirmaDocumentosUrl] = useState<string | null>(null);
  const [subiendoFirma, setSubiendoFirma] = useState<{ admin: boolean; contador: boolean; documentos: boolean }>({ admin: false, contador: false, documentos: false });
  const firmaAdminInputRef = useRef<HTMLInputElement>(null);
  const firmaContadorInputRef = useRef<HTMLInputElement>(null);
  const firmaDocumentosInputRef = useRef<HTMLInputElement>(null);

  // ── Apariencia (color de acento) ──
  const [colorAcento, setColorAcento] = useState<string>(COLOR_ACENTO_DEFAULT);
  const [guardandoColor, setGuardandoColor] = useState(false);

  // ── Apariencia (ícono del panel / favicon) ──
  const [iconoFavicon, setIconoFavicon] = useState<string>(FAVICON_ICON_DEFAULT);
  const [guardandoIcono, setGuardandoIcono] = useState(false);

  // ── Formato de unidad (Torre - Apto  vs  TorreApto) ──
  const [formatoUnidad, setFormatoUnidad] = useState<FormatoUnidad>("guion");

  // ── Torres / Bloques y apartamentos ──
  const [torres, setTorres] = useState<Record<string, string[]>>(ESTRUCTURA_TORRES_DEFAULT);
  const [guardandoTorres, setGuardandoTorres] = useState(false);
  const [nuevaTorre, setNuevaTorre] = useState("");
  const [torreExpandida, setTorreExpandida] = useState<string | null>(null);
  const [nuevoApto, setNuevoApto] = useState<Record<string, string>>({});
  const [editandoNombreTorre, setEditandoNombreTorre] = useState<string | null>(null);
  const [nombreTorreTmp, setNombreTorreTmp] = useState("");
  const [showGenerador, setShowGenerador] = useState<string | null>(null);
  const [genPisos, setGenPisos] = useState("6");
  const [genPorPiso, setGenPorPiso] = useState("4");

  // ── Copias de Seguridad (exportar / importar) ──
  const [exportando, setExportando] = useState(false);
  const [ultimaExportacion, setUltimaExportacion] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement>(null);
  const [respaldoPreview, setRespaldoPreview] = useState<ArchivoRespaldo | null>(null);
  const [errorRespaldo, setErrorRespaldo] = useState<string | null>(null);
  const [restaurarLogo, setRestaurarLogo] = useState(false);
  const [reemplazarConceptos, setReemplazarConceptos] = useState(false);
  const [confirmoRiesgoRestaurar, setConfirmoRiesgoRestaurar] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [restauroOk, setRestauroOk] = useState(false);

  // ── Mi Cuenta (perfil + seguridad) ──
  const [correoUsuario, setCorreoUsuario] = useState("");
  const [nombrePerfil, setNombrePerfil] = useState("");
  const [cargandoPerfil, setCargandoPerfil] = useState(true);
  const [guardandoNombre, setGuardandoNombre] = useState(false);
  const [nombreGuardadoOk, setNombreGuardadoOk] = useState(false);
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [confirmarPassword, setConfirmarPassword] = useState("");
  const [showPass1, setShowPass1] = useState(false);
  const [showPass2, setShowPass2] = useState(false);
  const [guardandoPassword, setGuardandoPassword] = useState(false);
  const [passwordOk, setPasswordOk] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    cargarDatos();
    cargarPerfil();
    try {
      const guardada = window.localStorage.getItem("ultima_exportacion_config");
      if (guardada) setUltimaExportacion(guardada);
    } catch {
      // localStorage puede no estar disponible (modo privado, SSR, etc.) — no es crítico.
    }
  }, []);

  async function cargarDatos() {
    setLoading(true);
    try {
      const { data: cData } = await supabase.from("conceptos_pago").select("*").order('id', { ascending: true });
      if (cData) setConceptos(cData);
      const { data: rData } = await supabase.from("residentes").select("id, nombre, torre, apartamento, carros, motos, bicis").order("torre", { ascending: true });
      if (rData) setResidentesLista(rData);
      const { data: gData } = await supabase.from("configuracion_global").select("*").eq("id", 1).maybeSingle();
      if (gData) {
        setCobroInteresesActivo(!!gData.cobro_intereses_activo);
        setDatosConjunto({
          nombre_conjunto: gData.nombre_conjunto || "",
          nit: gData.nit || "",
          direccion: gData.direccion || "",
          ciudad: gData.ciudad || "",
          telefono: gData.telefono || "",
          email: gData.email || "",
          texto_pie_recibo: gData.texto_pie_recibo || "",
        });
        setLogoUrl(gData.logo_url || LOGO_GENERICO);
        setFirmaAdminUrl(gData.firma_administracion_url || null);
        setFirmaContadorUrl(gData.firma_contador_url || null);
        setFirmaDocumentosUrl(gData.firma_documentos_url || null);
        setColorAcento(gData.color_acento || COLOR_ACENTO_DEFAULT);
        setIconoFavicon(gData.icono_favicon || FAVICON_ICON_DEFAULT);
        setFormatoUnidad(gData.formato_unidad === "junto" ? "junto" : "guion");
        setTorres(
          gData.estructura_torres && Object.keys(gData.estructura_torres).length > 0
            ? gData.estructura_torres
            : ESTRUCTURA_TORRES_DEFAULT
        );
      }
      await cargarTasasHistorico();
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }

  async function cargarTasasHistorico() {
    const { data } = await supabase
      .from("tasas_mora_historico")
      .select("*")
      .order("mes", { ascending: false });
    if (data) setTasasHistorico(data);
  }

  // ══════════════════════════════════════════════════════════════════
  // MI CUENTA — nombre y contraseña del usuario autenticado
  // ══════════════════════════════════════════════════════════════════
  async function cargarPerfil() {
    setCargandoPerfil(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setCorreoUsuario(user.email || "");
        const { data } = await supabase
          .from("perfiles_admin")
          .select("nombre")
          .eq("auth_user_id", user.id)
          .maybeSingle();
        setNombrePerfil(data?.nombre || adminName || "");
      } else if (adminName) {
        setNombrePerfil(adminName);
      }
    } catch (e) {
      console.error(e);
      if (adminName) setNombrePerfil(adminName);
    } finally {
      setCargandoPerfil(false);
    }
  }

  async function actualizarNombrePerfil(e: React.FormEvent) {
    e.preventDefault();
    const nombre = nombrePerfil.trim();
    if (!nombre) return;
    setGuardandoNombre(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("No se encontró la sesión activa.");
      const { error } = await supabase.from("perfiles_admin").update({ nombre }).eq("auth_user_id", user.id);
      if (error) throw error;
      onAdminNameChange?.(nombre);
      setNombreGuardadoOk(true);
      setTimeout(() => setNombreGuardadoOk(false), 2500);
    } catch (e: any) {
      alert("No se pudo actualizar el nombre: " + e.message);
    } finally {
      setGuardandoNombre(false);
    }
  }

  async function actualizarPassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError("");
    if (nuevaPassword.length < 6) {
      setPasswordError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (nuevaPassword !== confirmarPassword) {
      setPasswordError("Las dos contraseñas no coinciden.");
      return;
    }
    setGuardandoPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: nuevaPassword });
      if (error) throw error;
      setPasswordOk(true);
      setNuevaPassword("");
      setConfirmarPassword("");
      setTimeout(() => setPasswordOk(false), 3000);
    } catch (e: any) {
      setPasswordError(e.message || "No se pudo actualizar la contraseña.");
    } finally {
      setGuardandoPassword(false);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // APARIENCIA — color de acento
  // ══════════════════════════════════════════════════════════════════
  async function actualizarColor(hex: string) {
    setColorAcento(hex);
    // Refleja el color al instante en el resto de la app (sidebar, encabezado, etc.)
    onConfigChange?.({ colorAcento: hex });
    if (role === 'contador') return;
    setGuardandoColor(true);
    try {
      const { error } = await supabase.from("configuracion_global").update({ color_acento: hex }).eq("id", 1);
      if (error) throw error;
    } catch (e: any) {
      alert("No se pudo guardar el color: " + e.message);
    } finally {
      setGuardandoColor(false);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // APARIENCIA — ícono del panel (favicon)
  // ══════════════════════════════════════════════════════════════════
  async function actualizarIconoFavicon(id: string) {
    setIconoFavicon(id);
    // Refleja el cambio al instante en esta misma pestaña (FaviconManager
    // escucha este mismo config); las demás pestañas/usuarios lo reciben
    // vía Supabase Realtime en cuanto se guarda abajo.
    onConfigChange?.({ iconoFavicon: id });
    if (role === 'contador') return;
    setGuardandoIcono(true);
    try {
      const { error } = await supabase.from("configuracion_global").update({ icono_favicon: id }).eq("id", 1);
      if (error) throw error;
    } catch (e: any) {
      alert("No se pudo guardar el ícono del panel: " + e.message);
    } finally {
      setGuardandoIcono(false);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // FORMATO DE UNIDAD — "Torre - Apto"  vs  "TorreApto"
  // ══════════════════════════════════════════════════════════════════
  async function actualizarFormatoUnidad(formato: FormatoUnidad) {
    setFormatoUnidad(formato);
    if (role === 'contador') return;
    try {
      await supabase.from("configuracion_global").update({ formato_unidad: formato }).eq("id", 1);
    } catch (e: any) {
      alert("No se pudo guardar el formato: " + e.message);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // TORRES / BLOQUES Y APARTAMENTOS
  // ══════════════════════════════════════════════════════════════════
  async function guardarTorres(nuevaEstructura: Record<string, string[]>) {
    if (role === 'contador') return alert("No tienes permiso para modificar torres/bloques.");
    setTorres(nuevaEstructura);
    setGuardandoTorres(true);
    try {
      const { error } = await supabase
        .from("configuracion_global")
        .update({ estructura_torres: nuevaEstructura })
        .eq("id", 1);
      if (error) throw error;
    } catch (e: any) {
      alert("No se pudo guardar la estructura de torres: " + e.message);
    } finally {
      setGuardandoTorres(false);
    }
  }

  function agregarTorre() {
    const nombre = nuevaTorre.trim();
    if (!nombre) return;
    if (torres[nombre]) return alert("Ya existe una torre/bloque con ese nombre.");
    guardarTorres({ ...torres, [nombre]: [] });
    setNuevaTorre("");
    setTorreExpandida(nombre);
  }

  function eliminarTorre(nombre: string) {
    if (!confirm(`¿Eliminar "${nombre}" y todos sus apartamentos de la configuración? Los residentes ya registrados en esta torre NO se borran, pero dejará de aparecer para registrar nuevos.`)) return;
    const copia = { ...torres };
    delete copia[nombre];
    guardarTorres(copia);
  }

  function confirmarRenombrarTorre(nombreViejo: string) {
    const nombreNuevo = nombreTorreTmp.trim();
    setEditandoNombreTorre(null);
    if (!nombreNuevo || nombreNuevo === nombreViejo) return;
    if (torres[nombreNuevo]) return alert("Ya existe una torre/bloque con ese nombre.");
    const copia: Record<string, string[]> = {};
    for (const key of Object.keys(torres)) {
      copia[key === nombreViejo ? nombreNuevo : key] = torres[key];
    }
    guardarTorres(copia);
    if (torreExpandida === nombreViejo) setTorreExpandida(nombreNuevo);
  }

  function agregarApto(torre: string) {
    const apto = (nuevoApto[torre] || "").trim();
    if (!apto) return;
    if (torres[torre]?.includes(apto)) return alert("Ese apartamento ya existe en esta torre/bloque.");
    guardarTorres({ ...torres, [torre]: [...(torres[torre] || []), apto] });
    setNuevoApto({ ...nuevoApto, [torre]: "" });
  }

  function eliminarApto(torre: string, apto: string) {
    guardarTorres({ ...torres, [torre]: (torres[torre] || []).filter(a => a !== apto) });
  }

  function generarAptosMasivo(torre: string) {
    const pisos = parseInt(genPisos) || 0;
    const porPiso = parseInt(genPorPiso) || 0;
    if (pisos <= 0 || porPiso <= 0 || pisos > 60 || porPiso > 30) {
      return alert("Ingresa valores razonables de pisos y apartamentos por piso.");
    }
    const existentes = new Set(torres[torre] || []);
    const nuevos: string[] = [...(torres[torre] || [])];
    for (let piso = 1; piso <= pisos; piso++) {
      for (let a = 1; a <= porPiso; a++) {
        const codigo = `${piso}${a.toString().padStart(2, "0")}`;
        if (!existentes.has(codigo)) { nuevos.push(codigo); existentes.add(codigo); }
      }
    }
    guardarTorres({ ...torres, [torre]: nuevos });
    setShowGenerador(null);
  }

  async function subirLogo(file: File) {
    if (role === 'contador') return alert("No tienes permiso para modificar el logo.");
    if (!file.type.startsWith("image/")) return alert("Selecciona un archivo de imagen (PNG, JPG o SVG).");
    if (file.size > 2 * 1024 * 1024) return alert("La imagen no debe superar 2MB.");
    setSubiendoLogo(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `logo-conjunto.${ext}`;
      const { error: upErr } = await supabase.storage.from("logos").upload(path, file, { upsert: true, cacheControl: "0" });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("logos").getPublicUrl(path);
      const urlConCache = `${pub.publicUrl}?t=${Date.now()}`; // evita cache del navegador al reemplazar
      const { error: dbErr } = await supabase.from("configuracion_global").update({ logo_url: urlConCache }).eq("id", 1);
      if (dbErr) throw dbErr;
      setLogoUrl(urlConCache);
    } catch (e: any) {
      alert("No se pudo subir el logo: " + (e.message || "revisa que el bucket 'logos' exista en Supabase Storage."));
    } finally {
      setSubiendoLogo(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function eliminarLogo() {
    if (role === 'contador') return alert("No tienes permiso para modificar el logo.");
    if (!confirm("¿Quitar el logo actual? Se mostrará el logo genérico mientras no subas uno nuevo.")) return;
    setSubiendoLogo(true);
    try {
      await supabase.from("configuracion_global").update({ logo_url: null }).eq("id", 1);
      setLogoUrl(LOGO_GENERICO);
    } catch (e: any) {
      alert("No se pudo quitar el logo: " + e.message);
    } finally {
      setSubiendoLogo(false);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // FIRMAS DEL RECIBO DE CAJA — administración y contador
  // Igual que el logo: imagen en el bucket "logos" + URL en configuracion_global
  // (columnas firma_administracion_url / firma_contador_url). Si no hay imagen,
  // el recibo deja ese espacio en blanco.
  // ══════════════════════════════════════════════════════════════════
  const FIRMA_CONFIG = {
    admin: { columna: "firma_administracion_url", nombreArchivo: "firma-administracion", etiqueta: "la firma de la administración", campoConfig: "firmaAdministracionUrl" },
    contador: { columna: "firma_contador_url", nombreArchivo: "firma-contador", etiqueta: "la firma del contador", campoConfig: "firmaContadorUrl" },
    documentos: { columna: "firma_documentos_url", nombreArchivo: "firma-documentos", etiqueta: "la firma de los documentos", campoConfig: "firmaDocumentosUrl" },
  } as const;

  type TipoFirma = keyof typeof FIRMA_CONFIG;
  const FIRMA_SETTERS: Record<TipoFirma, (url: string | null) => void> = {
    admin: setFirmaAdminUrl,
    contador: setFirmaContadorUrl,
    documentos: setFirmaDocumentosUrl,
  };
  const FIRMA_INPUT_REFS: Record<TipoFirma, React.RefObject<HTMLInputElement | null>> = {
    admin: firmaAdminInputRef,
    contador: firmaContadorInputRef,
    documentos: firmaDocumentosInputRef,
  };

  async function subirFirma(tipo: TipoFirma, file: File) {
    if (role === 'contador') return alert("No tienes permiso para modificar las firmas.");
    if (!file.type.startsWith("image/")) return alert("Selecciona un archivo de imagen (PNG recomendado, o JPG).");
    if (file.size > 2 * 1024 * 1024) return alert("La imagen no debe superar 2MB.");
    const cfg = FIRMA_CONFIG[tipo];
    setSubiendoFirma(s => ({ ...s, [tipo]: true }));
    try {
      const ext = file.name.split(".").pop();
      const path = `${cfg.nombreArchivo}.${ext}`;
      const { error: upErr } = await supabase.storage.from("logos").upload(path, file, { upsert: true, cacheControl: "0" });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("logos").getPublicUrl(path);
      const urlConCache = `${pub.publicUrl}?t=${Date.now()}`;
      const { error: dbErr } = await supabase.from("configuracion_global").update({ [cfg.columna]: urlConCache }).eq("id", 1);
      if (dbErr) throw dbErr;
      FIRMA_SETTERS[tipo](urlConCache);
      onConfigChange?.({ [cfg.campoConfig]: urlConCache } as Partial<ConfigGlobal>);
    } catch (e: any) {
      alert(`No se pudo subir ${cfg.etiqueta}: ` + (e.message || "revisa que el bucket 'logos' exista y que se haya ejecutado la migración de firmas."));
    } finally {
      setSubiendoFirma(s => ({ ...s, [tipo]: false }));
      const inputRef = FIRMA_INPUT_REFS[tipo];
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function eliminarFirma(tipo: TipoFirma) {
    if (role === 'contador') return alert("No tienes permiso para modificar las firmas.");
    const cfg = FIRMA_CONFIG[tipo];
    const destino = tipo === "documentos" ? "los documentos" : "los recibos";
    if (!confirm(`¿Quitar ${cfg.etiqueta}? El espacio quedará en blanco en ${destino} hasta que subas una nueva.`)) return;
    setSubiendoFirma(s => ({ ...s, [tipo]: true }));
    try {
      const { error } = await supabase.from("configuracion_global").update({ [cfg.columna]: null }).eq("id", 1);
      if (error) throw error;
      FIRMA_SETTERS[tipo](null);
      onConfigChange?.({ [cfg.campoConfig]: null } as Partial<ConfigGlobal>);
    } catch (e: any) {
      alert("No se pudo quitar la firma: " + e.message);
    } finally {
      setSubiendoFirma(s => ({ ...s, [tipo]: false }));
    }
  }

  // Tarjeta de una firma: vista previa + botones Subir/Cambiar/Quitar (se reutiliza para las 3 firmas).
  function tarjetaFirma(tipo: TipoFirma, titulo: string, url: string | null) {
    const subiendo = subiendoFirma[tipo];
    const inputRef = FIRMA_INPUT_REFS[tipo];
    return (
      <div key={tipo} className="flex flex-col gap-3 min-w-0">
        <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">{titulo}</p>

        <div
          className="w-full h-44 sm:h-52 rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden"
          style={{ borderColor: hexToRgba(colorAcento, 0.3), backgroundColor: hexToRgba(colorAcento, 0.04) }}
        >
          {subiendo ? (
            <Loader2 className="animate-spin text-slate-300" size={24} />
          ) : url ? (
            <img src={url} alt={titulo} className="w-full h-full object-contain p-4" />
          ) : (
            <span className="text-slate-300 text-[10px] font-black uppercase tracking-widest">Sin firma</span>
          )}
        </div>

        <input
          ref={inputRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const file = e.target.files?.[0]; if (file) subirFirma(tipo, file); }}
        />
        <div className="flex gap-2">
          <button
            type="button" disabled={subiendo || role === 'contador'}
            onClick={() => inputRef.current?.click()}
            className="flex items-center gap-1.5 text-[10px] font-black uppercase px-4 h-10 rounded-xl hover:opacity-90 transition-colors disabled:opacity-40"
            style={{ backgroundColor: colorAcento, color: txtAcento }}
          >
            <Upload size={12} /> {url ? "Cambiar" : "Subir firma"}
          </button>
          {url && (
            <button
              type="button" disabled={subiendo || role === 'contador'}
              onClick={() => eliminarFirma(tipo)}
              className="flex items-center gap-1.5 bg-rose-50 text-rose-500 text-[10px] font-black uppercase px-4 h-10 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-40"
            >
              <Trash2 size={12} /> Quitar
            </button>
          )}
        </div>
      </div>
    );
  }

  async function guardarDatosConjunto(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert("No tienes permiso para modificar estos datos.");
    setGuardandoDatos(true);
    try {
      const { error } = await supabase.from("configuracion_global").update({
        nombre_conjunto: datosConjunto.nombre_conjunto.trim(),
        nit: datosConjunto.nit.trim(),
        direccion: datosConjunto.direccion.trim(),
        ciudad: datosConjunto.ciudad.trim(),
        telefono: datosConjunto.telefono.trim(),
        email: datosConjunto.email.trim(),
        texto_pie_recibo: datosConjunto.texto_pie_recibo.trim(),
      }).eq("id", 1);
      if (error) throw error;
      setGuardadoOk(true);
      setTimeout(() => setGuardadoOk(false), 2500);
    } catch (e: any) {
      alert("No se pudo guardar: " + e.message);
    } finally {
      setGuardandoDatos(false);
    }
  }

  async function actualizarCobroInteresesActivo(activo: boolean) {
    if (role === 'contador') return;
    setGuardandoToggleIntereses(true);
    setCobroInteresesActivo(activo); // optimista, se revierte si falla
    const { error } = await supabase
      .from("configuracion_global")
      .update({ cobro_intereses_activo: activo })
      .eq("id", 1);
    if (error) {
      setCobroInteresesActivo(!activo);
      alert("No se pudo guardar: " + error.message);
    } else {
      onConfigChange?.({ cobroInteresesActivo: activo });
    }
    setGuardandoToggleIntereses(false);
  }

  async function guardarTasaMes(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return;
    if (!nuevaTasaMes || nuevaTasaValor === "") return;
    const tasa = parseFloat(nuevaTasaValor);
    if (isNaN(tasa) || tasa < 0) return alert("Ingresa una tasa E.A. válida.");
    setGuardandoTasa(true);
    try {
      // upsert manual por "mes" (único): si ya existe la fila la actualiza,
      // si no existe la crea — así se puede corregir una tasa mal digitada.
      const { error } = await supabase
        .from("tasas_mora_historico")
        .upsert([{ mes: nuevaTasaMes, tasa_ea: tasa }], { onConflict: "mes" });
      if (error) throw error;
      setNuevaTasaValor("");
      await cargarTasasHistorico();
    } catch (err: any) {
      alert("Error al guardar la tasa: " + err.message);
    } finally {
      setGuardandoTasa(false);
    }
  }

  async function eliminarTasaMes(t: any) {
    if (role === 'contador') return;
    if (!confirm(`¿Eliminar la tasa registrada para ${mesLabelLargo(t.mes)}?`)) return;
    const { error } = await supabase.from("tasas_mora_historico").delete().eq("id", t.id);
    if (error) alert("Error al eliminar: " + error.message);
    else await cargarTasasHistorico();
  }

  function mesLabelLargo(mes: string) {
    const meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio",
      "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
    const [y, m] = (mes || "").split("-").map(Number);
    return meses[m - 1] ? `${meses[m - 1]} ${y}` : mes;
  }

  // ── Filtros del histórico de tasas de mora ──
  const aniosTasasDisponibles = useMemo(() => {
    const set = new Set(tasasHistorico.map((t) => (t.mes || "").split("-")[0]).filter(Boolean));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [tasasHistorico]);

  const tasasFiltradas = useMemo(() => {
    const q = busquedaTasa.trim().toLowerCase();
    let lista = tasasHistorico.filter((t) => {
      if (filtroAnioTasa !== "todos" && !(t.mes || "").startsWith(filtroAnioTasa)) return false;
      if (!q) return true;
      const label = mesLabelLargo(t.mes).toLowerCase();
      const tasaTxt = Number(t.tasa_ea).toLocaleString("es-CO", { maximumFractionDigits: 2 });
      return label.includes(q) || (t.mes || "").includes(q) || tasaTxt.includes(q);
    });
    lista = [...lista].sort((a, b) => ordenTasa === "recientes" ? b.mes.localeCompare(a.mes) : a.mes.localeCompare(b.mes));
    return lista;
  }, [tasasHistorico, busquedaTasa, filtroAnioTasa, ordenTasa]);

  // ══════════════════════════════════════════════════════════════════
  // COPIAS DE SEGURIDAD — Exportar / Importar
  //
  // El respaldo se genera SIEMPRE con datos frescos de Supabase (no con lo
  // que haya en pantalla), para evitar exportar cambios sin guardar o
  // información desactualizada. Se descarga como un .json legible y
  // versionado, para poder detectar archivos incompatibles al restaurar.
  // ══════════════════════════════════════════════════════════════════
  async function exportarConfiguracion() {
    setExportando(true);
    try {
      const [{ data: gData, error: gErr }, { data: cData, error: cErr }] = await Promise.all([
        supabase.from("configuracion_global").select("*").eq("id", 1).maybeSingle(),
        supabase.from("conceptos_pago").select("*").order("id", { ascending: true }),
      ]);
      if (gErr) throw gErr;
      if (cErr) throw cErr;
      if (!gData) throw new Error("No se encontró la configuración global para respaldar.");

      const respaldo: ArchivoRespaldo = {
        tipo: RESPALDO_TIPO,
        version: RESPALDO_VERSION,
        generado_en: new Date().toISOString(),
        nombre_conjunto: gData.nombre_conjunto || "conjunto",
        configuracion_global: {
          nombre_conjunto: gData.nombre_conjunto ?? "",
          nit: gData.nit ?? "",
          direccion: gData.direccion ?? "",
          ciudad: gData.ciudad ?? "",
          telefono: gData.telefono ?? "",
          email: gData.email ?? "",
          texto_pie_recibo: gData.texto_pie_recibo ?? "",
          tasa_mora: Number(gData.tasa_mora) || 0,
          color_acento: gData.color_acento ?? COLOR_ACENTO_DEFAULT,
          formato_unidad: gData.formato_unidad === "junto" ? "junto" : "guion",
          estructura_torres: gData.estructura_torres ?? ESTRUCTURA_TORRES_DEFAULT,
          logo_url: gData.logo_url ?? null,
        },
        conceptos_pago: (cData || []).map((c: any) => ({
          id: c.id,
          nombre: c.nombre,
          cobro_por_vehiculo: !!c.cobro_por_vehiculo,
          monto_1_10: Number(c.monto_1_10) || 0,
          monto_11_20: Number(c.monto_11_20) || 0,
          monto_21_adelante: Number(c.monto_21_adelante) || 0,
          auto_cobro: !!c.auto_cobro,
          aplica_a: c.aplica_a === "PERSONALIZADO" ? "PERSONALIZADO" : "TODOS",
          residentes_personalizados: Array.isArray(c.residentes_personalizados) ? c.residentes_personalizados : null,
        })),
      };

      const nombreSanitizado = (gData.nombre_conjunto || "conjunto")
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // quita tildes
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const fechaArchivo = new Date().toISOString().slice(0, 10);
      const nombreArchivo = `respaldo-config-${nombreSanitizado || "conjunto"}-${fechaArchivo}.json`;

      const blob = new Blob([JSON.stringify(respaldo, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombreArchivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const marca = new Date().toISOString();
      setUltimaExportacion(marca);
      try { window.localStorage.setItem("ultima_exportacion_config", marca); } catch { /* no crítico */ }
    } catch (e: any) {
      alert("No se pudo generar la copia de seguridad: " + e.message);
    } finally {
      setExportando(false);
    }
  }

  // Lee y valida el archivo .json elegido por el usuario. Solo lo deja
  // listo como "preview" — no toca la base de datos hasta que el usuario
  // confirme explícitamente la restauración.
  function seleccionarArchivoRespaldo(file: File) {
    setErrorRespaldo(null);
    setRespaldoPreview(null);
    setConfirmoRiesgoRestaurar(false);
    setRestauroOk(false);

    if (!file.name.toLowerCase().endsWith(".json")) {
      setErrorRespaldo("El archivo debe ser un .json exportado desde esta misma sección.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const contenido = JSON.parse(String(reader.result));
        if (contenido?.tipo !== RESPALDO_TIPO) {
          setErrorRespaldo("Este archivo no es una copia de seguridad reconocida de esta aplicación.");
          return;
        }
        if (typeof contenido.version !== "number" || contenido.version > RESPALDO_VERSION) {
          setErrorRespaldo("Este respaldo fue creado con una versión más nueva y no se puede restaurar aquí.");
          return;
        }
        if (!contenido.configuracion_global || !Array.isArray(contenido.conceptos_pago)) {
          setErrorRespaldo("El archivo está incompleto o dañado.");
          return;
        }
        setRespaldoPreview(contenido as ArchivoRespaldo);
      } catch {
        setErrorRespaldo("No se pudo leer el archivo. Verifica que sea un .json válido y no esté dañado.");
      }
    };
    reader.onerror = () => setErrorRespaldo("No se pudo leer el archivo seleccionado.");
    reader.readAsText(file);
  }

  function cancelarRestauracion() {
    setRespaldoPreview(null);
    setErrorRespaldo(null);
    setConfirmoRiesgoRestaurar(false);
    setRestaurarLogo(false);
    setReemplazarConceptos(false);
    if (backupFileInputRef.current) backupFileInputRef.current.value = "";
  }

  // Aplica el respaldo elegido: actualiza configuracion_global y sincroniza
  // conceptos_pago. Por defecto los conceptos se "combinan" (se actualizan
  // los que coinciden por id y se crean los que faltan) sin borrar nada;
  // solo si el usuario marca "reemplazar por completo" se eliminan los
  // conceptos actuales que no vengan en el respaldo.
  async function confirmarRestauracion() {
    if (role === 'contador') return;
    if (!respaldoPreview || !confirmoRiesgoRestaurar) return;
    setRestaurando(true);
    try {
      const cg = respaldoPreview.configuracion_global;
      const actualizacionGlobal: Record<string, any> = {
        nombre_conjunto: cg.nombre_conjunto ?? "",
        nit: cg.nit ?? "",
        direccion: cg.direccion ?? "",
        ciudad: cg.ciudad ?? "",
        telefono: cg.telefono ?? "",
        email: cg.email ?? "",
        texto_pie_recibo: cg.texto_pie_recibo ?? "",
        tasa_mora: Number(cg.tasa_mora) || 0,
        color_acento: cg.color_acento ?? COLOR_ACENTO_DEFAULT,
        formato_unidad: cg.formato_unidad === "junto" ? "junto" : "guion",
        estructura_torres: cg.estructura_torres ?? ESTRUCTURA_TORRES_DEFAULT,
      };
      if (restaurarLogo) actualizacionGlobal.logo_url = cg.logo_url ?? null;

      const { error: errGlobal } = await supabase.from("configuracion_global").update(actualizacionGlobal).eq("id", 1);
      if (errGlobal) throw errGlobal;

      // Sincronizar conceptos de pago
      const { data: actuales, error: errActuales } = await supabase.from("conceptos_pago").select("id");
      if (errActuales) throw errActuales;
      const idsActuales = new Set((actuales || []).map((c: any) => c.id));
      const idsEnRespaldo = new Set(respaldoPreview.conceptos_pago.filter(c => c.id != null).map(c => c.id));

      for (const c of respaldoPreview.conceptos_pago) {
        const datos = {
          nombre: c.nombre,
          cobro_por_vehiculo: !!c.cobro_por_vehiculo,
          monto_1_10: Number(c.monto_1_10) || 0,
          monto_11_20: Number(c.monto_11_20) || 0,
          monto_21_adelante: Number(c.monto_21_adelante) || 0,
          auto_cobro: !!c.auto_cobro,
          aplica_a: c.aplica_a === "PERSONALIZADO" ? "PERSONALIZADO" : "TODOS",
          residentes_personalizados: Array.isArray(c.residentes_personalizados) ? c.residentes_personalizados : null,
        };
        if (c.id != null && idsActuales.has(c.id)) {
          const { error } = await supabase.from("conceptos_pago").update(datos).eq("id", c.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("conceptos_pago").insert([datos]);
          if (error) throw error;
        }
      }

      if (reemplazarConceptos) {
        const idsAEliminar = [...idsActuales].filter(id => !idsEnRespaldo.has(id));
        if (idsAEliminar.length > 0) {
          const { error } = await supabase.from("conceptos_pago").delete().in("id", idsAEliminar);
          if (error) throw error;
        }
      }

      // Refrescar todo lo que se muestra en esta pantalla y notificar al resto de la app
      await cargarDatos();
      onConfigChange?.({
        nombreConjunto: actualizacionGlobal.nombre_conjunto,
        nit: actualizacionGlobal.nit,
        direccion: actualizacionGlobal.direccion,
        ciudad: actualizacionGlobal.ciudad,
        telefono: actualizacionGlobal.telefono,
        email: actualizacionGlobal.email,
        textoPieRecibo: actualizacionGlobal.texto_pie_recibo,
        tasaMora: actualizacionGlobal.tasa_mora,
        colorAcento: actualizacionGlobal.color_acento,
        formatoUnidad: actualizacionGlobal.formato_unidad,
        estructuraTorres: actualizacionGlobal.estructura_torres,
        ...(restaurarLogo ? { logoUrl: actualizacionGlobal.logo_url || LOGO_GENERICO } : {}),
      });

      setRestauroOk(true);
      setRespaldoPreview(null);
      setConfirmoRiesgoRestaurar(false);
      if (backupFileInputRef.current) backupFileInputRef.current.value = "";
    } catch (e: any) {
      alert("No se pudo restaurar la copia de seguridad: " + e.message);
    } finally {
      setRestaurando(false);
    }
  }

  const residentesFiltradosAuto = useMemo(() => {
    const q = busquedaResidenteAuto.toLowerCase().replace(/[-\s]/g, "");
    return residentesLista.filter(r => {
      if (!q) return true;
      const torreNum = r.torre?.replace(/\D/g, "") || "";
      const codigoUnido = `${torreNum}${r.apartamento || ""}`;
      return codigoUnido.includes(q) || r.nombre?.toLowerCase().includes(q) || r.torre?.toLowerCase().includes(q);
    });
  }, [residentesLista, busquedaResidenteAuto]);

  function toggleResidenteAuto(id: number) {
    setResidentesAuto(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  // Candidatos que recibirían el cobro en modo "General" (todos menos Torre 1,
  // y si es por vehículo, solo quienes tengan ese vehículo — igual que el backend)
  const candidatosGeneral = useMemo(() => {
    const nombreC = nuevo.nombre.trim().toUpperCase();
    return residentesLista.filter(r => {
      if (r.torre === "Torre 1") return false;
      if (nuevo.porVehiculo === "Si") {
        if (nombreC.includes("CARRO")) return (r.carros || 0) > 0;
        if (nombreC.includes("MOTO")) return (r.motos || 0) > 0;
        if (nombreC.includes("BICI")) return (r.bicis || 0) > 0;
      }
      return true;
    });
  }, [residentesLista, nuevo.nombre, nuevo.porVehiculo]);

  const iconoAplicaA = useMemo(() => {
    const nombreC = nuevo.nombre.trim().toUpperCase();
    if (nuevo.porVehiculo === "Si") {
      if (nombreC.includes("CARRO")) return <Car size={14} />;
      if (nombreC.includes("MOTO")) return <Zap size={14} />;
      if (nombreC.includes("BICI")) return <Bike size={14} />;
    }
    return <Users size={14} />;
  }, [nuevo.nombre, nuevo.porVehiculo]);

  async function guardarConcepto(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert("No tienes permiso para modificar conceptos de pago.");
    if (!nuevo.nombre || !nuevo.m1) return;
    const datos = {
      nombre: nuevo.nombre.trim().toUpperCase(),
      cobro_por_vehiculo: nuevo.porVehiculo === "Si",
      monto_1_10: parseFloat(nuevo.m1),
      monto_11_20: parseFloat(nuevo.m2 || nuevo.m1),
      monto_21_adelante: parseFloat(nuevo.m2 || nuevo.m1), // igual a m2 — un solo tramo tardío
      auto_cobro: autoCobro,
      aplica_a: aplicaA,
      residentes_personalizados: aplicaA === "PERSONALIZADO" ? Array.from(residentesAuto) : null,
    };
    if (editandoId) await supabase.from("conceptos_pago").update(datos).eq("id", editandoId);
    else await supabase.from("conceptos_pago").insert([datos]);
    setShowModal(false);
    cargarDatos();
  }

  const abrirEditar = (c: any) => {
    setEditandoId(c.id);
    setNuevo({ nombre: c.nombre, porVehiculo: c.cobro_por_vehiculo ? "Si" : "No", m1: c.monto_1_10.toString(), m2: c.monto_11_20.toString(), m3: c.monto_21_adelante.toString() });
    setAutoCobro(!!c.auto_cobro);
    setAplicaA(c.aplica_a === "PERSONALIZADO" ? "PERSONALIZADO" : "TODOS");
    setResidentesAuto(new Set(Array.isArray(c.residentes_personalizados) ? c.residentes_personalizados : []));
    setBusquedaResidenteAuto("");
    setShowModal(true);
  };

  const TABS: { id: TabId; label: string; labelCorto: string; icon: React.ReactNode }[] = [
    { id: "cuenta", label: "Mi Cuenta", labelCorto: "Cuenta", icon: <User size={16} /> },
    { id: "general", label: "Datos del Conjunto", labelCorto: "Conjunto", icon: <Building2 size={16} /> },
    { id: "apariencia", label: "Apariencia", labelCorto: "Apariencia", icon: <Palette size={16} /> },
    { id: "estructura", label: "Torres y Unidades", labelCorto: "Torres", icon: <LayoutGrid size={16} /> },
    { id: "cobranza", label: "Servicios y Cobranza", labelCorto: "Cobranza", icon: <Percent size={16} /> },
    { id: "respaldo", label: "Copias de Seguridad", labelCorto: "Respaldo", icon: <Database size={16} /> },
  ];

  const txtAcento = textoSobre(colorAcento);

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <CargandoInline acento={colorAcento} mensaje="Cargando configuración" />
    </div>
  );

  return (
    <div className="w-full max-w-none space-y-3 sm:space-y-4 pb-24 font-sans" style={{ ["--accent" as any]: colorAcento }}>

      {/* ── PANEL PRINCIPAL: cabecera, pestañas y KPIs ─────────── */}
      <section className={`relative rounded-2xl ${SOMBRA_OSCURA}`} style={{ background: FONDO_PANEL }}>
        <div className="relative overflow-hidden rounded-t-2xl flex items-center gap-3 sm:gap-3.5 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08]">
          <HojasMarca color={colorAcento} className="bottom-0 right-0 h-[80%] sm:h-full opacity-60" />
          <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: colorAcento, color: txtAcento }}>
            <Settings size={19} style={{ color: txtAcento }} />
          </div>
          <span className="relative w-px h-8 bg-white/10 shrink-0 hidden sm:block" />
          <div className="relative min-w-0 flex-1">
            <h1 className="text-white font-bold text-[15px] sm:text-lg tracking-normal leading-tight">Configuración</h1>
            <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 truncate">Cuenta, apariencia, unidades y parámetros financieros</p>
          </div>
          {role === 'contador' && (
            <span className="relative shrink-0 flex items-center gap-1.5 bg-amber-500/10 text-amber-300 border border-amber-400/25 rounded-xl px-3 py-2 text-[9px] sm:text-[10px] font-black uppercase tracking-wide">
              <AlertTriangle size={12} /> <span className="hidden sm:inline">Acceso de solo lectura</span><span className="sm:hidden">Solo lectura</span>
            </span>
          )}
        </div>

        <div className="relative p-2.5 sm:p-3 space-y-2">
          {/* Pestañas */}
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-1 bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl">
            {TABS.map(t => {
              const activo = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="h-10 lg:h-9 flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-2 px-1.5 rounded-lg text-[9.5px] sm:text-[10.5px] lg:text-[11px] font-black uppercase tracking-wide transition-all active:scale-[0.97]"
                  style={activo ? { backgroundColor: colorAcento, color: txtAcento } : { color: "#94a3b8" }}
                >
                  <span className="shrink-0">{t.icon}</span>
                  <span className="hidden lg:inline truncate">{t.label}</span>
                  <span className="lg:hidden truncate max-w-full">{t.labelCorto}</span>
                </button>
              );
            })}
          </div>

          {/* KPIs de la configuración */}
          <div className="grid grid-cols-3 gap-2">
            <KpiOscuro icono={LayoutGrid} color={colorAcento} label="Torres" valor={Object.keys(torres).length} sub="Torres y bloques" />
            <KpiOscuro icono={Building2} color="#38bdf8" label="Unidades" valor={Object.values(torres).reduce((a, l) => a + l.length, 0)} sub="Apartamentos configurados" />
            <KpiOscuro icono={Wallet} color="#34d399" label="Conceptos" valor={conceptos.length} sub="Servicios de cobro" />
          </div>
        </div>
      </section>

      {/* ── CONTENIDO ───────────────────────────────────────── */}
      <div className="space-y-3 sm:space-y-4">

        {/* ══════════════════════════════════════════════════ MI CUENTA ══ */}
        {tab === "cuenta" && (
          <>
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <EncabezadoSeccion icono={<User size={19} />} titulo="Información de la cuenta" acento={colorAcento}>
                {cargandoPerfil && <Loader2 size={12} className="animate-spin text-slate-400" />}
              </EncabezadoSeccion>

              <div className="p-3 sm:p-4 space-y-3.5">
                <div className="flex items-center gap-4">
                  <div
                    className="w-14 h-14 rounded-xl flex items-center justify-center font-black text-lg text-white flex-shrink-0 shadow-lg"
                    style={{ backgroundColor: colorAcento, color: txtAcento, boxShadow: `0 10px 20px -8px ${hexToRgba(colorAcento, 0.5)}` }}
                  >
                    {(nombrePerfil || "?").trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-black text-slate-800 text-sm sm:text-base truncate">{nombrePerfil || "Sin nombre"}</p>
                    <p className="text-slate-400 text-[11px] font-medium truncate flex items-center gap-1 mt-0.5">
                      <Mail size={11} className="flex-shrink-0" /> {correoUsuario || "—"}
                    </p>
                    <span
                      className="inline-block mt-1.5 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-xl"
                      style={{ backgroundColor: hexToRgba(colorAcento, 0.1), color: colorAcento }}
                    >
                      {role === 'contador' ? 'Contador' : 'Administrador'}
                    </span>
                  </div>
                </div>

                <form onSubmit={actualizarNombrePerfil} className="pt-4 border-t border-slate-100 space-y-3">
                  <div>
                    <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Nombre para mostrar</label>
                    <input
                      className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                      value={nombrePerfil}
                      onChange={(e) => setNombrePerfil(e.target.value)}
                      placeholder="Tu nombre completo"
                      required
                    />
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="submit" disabled={guardandoNombre || !nombrePerfil.trim()}
                      className="flex items-center gap-2 font-black h-10 px-6 rounded-xl text-[11px] uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                      style={{ backgroundColor: colorAcento, color: txtAcento }}
                    >
                      {guardandoNombre ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                      Guardar nombre
                    </button>
                    {nombreGuardadoOk && (
                      <span className="flex items-center gap-1.5 text-[var(--accent)] text-[10px] font-black uppercase">
                        <CheckCircle2 size={14} /> Nombre actualizado
                      </span>
                    )}
                  </div>
                </form>

                <p className="text-slate-300 text-[9px] uppercase tracking-wide font-bold flex items-center gap-1.5">
                  <Info size={11} className="flex-shrink-0" /> El correo de acceso no se puede modificar desde aquí.
                </p>
              </div>
            </section>

            {/* ── SEGURIDAD: CAMBIAR CONTRASEÑA ── */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <EncabezadoSeccion icono={<KeyRound size={19} />} titulo="Seguridad · Cambiar contraseña" acento={colorAcento} />

              <form onSubmit={actualizarPassword} className="p-3 sm:p-4 space-y-4 max-w-md">
                <div>
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Nueva contraseña</label>
                  <div className="relative mt-1">
                    <input
                      type={showPass1 ? "text" : "password"}
                      className="w-full h-10 bg-slate-50 border border-slate-200 pl-3.5 pr-11 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm placeholder:text-slate-400 placeholder:font-normal"
                      value={nuevaPassword}
                      onChange={(e) => setNuevaPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Mínimo 6 caracteres"
                      required
                      minLength={6}
                    />
                    <button
                      type="button" tabIndex={-1}
                      onClick={() => setShowPass1(v => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors"
                      aria-label={showPass1 ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPass1 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Confirmar nueva contraseña</label>
                  <div className="relative mt-1">
                    <input
                      type={showPass2 ? "text" : "password"}
                      className="w-full h-10 bg-slate-50 border border-slate-200 pl-3.5 pr-11 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm placeholder:text-slate-400 placeholder:font-normal"
                      value={confirmarPassword}
                      onChange={(e) => setConfirmarPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Repite la contraseña"
                      required
                      minLength={6}
                    />
                    <button
                      type="button" tabIndex={-1}
                      onClick={() => setShowPass2(v => !v)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors"
                      aria-label={showPass2 ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPass2 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {passwordError && (
                  <p className="text-rose-500 text-[11px] font-bold bg-rose-50 py-2.5 px-3.5 rounded-xl border border-rose-100 leading-relaxed">
                    {passwordError}
                  </p>
                )}

                <div className="flex items-center gap-3 flex-wrap pt-1">
                  <button
                    type="submit" disabled={guardandoPassword || !nuevaPassword || !confirmarPassword}
                    className="flex items-center gap-2 font-black h-10 px-5 rounded-xl text-xs uppercase tracking-[0.1em] hover:bg-black active:scale-95 shadow-lg transition-all disabled:opacity-40"
                    style={{ backgroundColor: colorAcento, color: txtAcento }}
                  >
                    {guardandoPassword ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
                    Actualizar contraseña
                  </button>
                  {passwordOk && (
                    <span className="flex items-center gap-1.5 text-emerald-500 text-[10px] font-black uppercase">
                      <CheckCircle2 size={14} /> Contraseña actualizada
                    </span>
                  )}
                </div>
              </form>
            </section>

            {/* ── CERRAR SESIÓN ── */}
            {onLogout && (
              <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-slate-900 font-bold text-sm flex items-center gap-2">
                      <LogOut size={15} className="text-rose-400" /> Cerrar sesión
                    </h3>
                    <p className="text-slate-400 text-[11px] mt-0.5">Cierra tu sesión actual en este dispositivo.</p>
                  </div>
                  <button
                    onClick={onLogout}
                    className="flex items-center gap-2 bg-rose-50 text-rose-500 font-black py-2.5 px-4 rounded-xl text-[11px] uppercase tracking-wide hover:bg-rose-100 active:scale-95 transition-all flex-shrink-0"
                  >
                    <LogOut size={13} /> Cerrar Sesión
                  </button>
                </div>
              </section>
            )}
          </>
        )}

        {/* ══════════════════════════════════════════════ DATOS DEL CONJUNTO ══ */}
        {tab === "general" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <EncabezadoSeccion icono={<Building2 size={19} />} titulo="Datos del Conjunto" acento={colorAcento} />

            <div className="p-3 sm:p-4 flex flex-col sm:flex-row gap-6">
              {/* Logo */}
              <div className="flex flex-col items-center gap-3 flex-shrink-0">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl border-2 border-dashed flex items-center justify-center overflow-hidden relative" style={{ borderColor: hexToRgba(colorAcento, 0.3), backgroundColor: hexToRgba(colorAcento, 0.04) }}>
                  {subiendoLogo ? (
                    <Loader2 className="animate-spin text-slate-300" size={24} />
                  ) : (
                    <img src={logoUrl} alt="Logo del conjunto" className="w-full h-full object-contain p-2" />
                  )}
                </div>
                <input
                  ref={fileInputRef} type="file" accept="image/*" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) subirLogo(f); }}
                />
                <div className="flex gap-2">
                  <button
                    type="button" disabled={subiendoLogo || role === 'contador'}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 text-[10px] font-black uppercase px-4 h-10 rounded-xl hover:opacity-90 transition-colors disabled:opacity-40"
                    style={{ backgroundColor: colorAcento, color: txtAcento }}
                  >
                    <Upload size={12} /> {logoUrl === LOGO_GENERICO ? "Subir logo" : "Cambiar"}
                  </button>
                  {logoUrl !== LOGO_GENERICO && (
                    <button
                      type="button" disabled={subiendoLogo || role === 'contador'}
                      onClick={eliminarLogo}
                      className="flex items-center gap-1.5 bg-rose-50 text-rose-500 text-[10px] font-black uppercase px-4 h-10 rounded-xl hover:bg-rose-100 transition-colors disabled:opacity-40"
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
                <p className="text-slate-300 text-[8px] text-center uppercase tracking-wide font-bold max-w-[130px]">PNG, JPG o SVG · máx 2MB</p>
              </div>

              {/* Formulario de datos */}
              <form onSubmit={guardarDatosConjunto} className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="sm:col-span-2">
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Nombre del Conjunto / Agrupación</label>
                  <input
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                    value={datosConjunto.nombre_conjunto}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, nombre_conjunto: e.target.value })}
                    placeholder="Agrupación Residencial El Parque de las Flores PH"
                  />
                </div>
                <div>
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">NIT</label>
                  <input
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                    value={datosConjunto.nit}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, nit: e.target.value })}
                    placeholder="832.011.421-3"
                  />
                </div>
                <div>
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Ciudad</label>
                  <input
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                    value={datosConjunto.ciudad}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, ciudad: e.target.value })}
                    placeholder="Soacha, Cundinamarca"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Dirección</label>
                  <input
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                    value={datosConjunto.direccion}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, direccion: e.target.value })}
                    placeholder="Diagonal 9 # 4B - 90, Soacha, Cundinamarca"
                  />
                </div>
                <div>
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Teléfono</label>
                  <input
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                    value={datosConjunto.telefono}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, telefono: e.target.value })}
                    placeholder="3XX XXX XXXX"
                  />
                </div>
                <div>
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Correo de contacto</label>
                  <input
                    type="email"
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1.5 placeholder:text-slate-400 placeholder:font-normal"
                    value={datosConjunto.email}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, email: e.target.value })}
                    placeholder="administracion@conjunto.com"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest ml-0.5">Texto al pie de recibos (cuenta bancaria, indicaciones de pago, etc.)</label>
                  <textarea
                    rows={2}
                    className="w-full bg-slate-50 border border-slate-200 p-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-medium text-sm mt-1.5 resize-none placeholder:text-slate-400"
                    value={datosConjunto.texto_pie_recibo}
                    onChange={(e) => setDatosConjunto({ ...datosConjunto, texto_pie_recibo: e.target.value })}
                    placeholder="Favor realizar el pago mediante transferencia a la cuenta..."
                  />
                </div>

                <div className="sm:col-span-2 flex items-center gap-3 pt-1">
                  <button
                    type="submit" disabled={guardandoDatos || role === 'contador'}
                    className="flex items-center gap-2 font-black h-10 px-6 rounded-xl text-[11px] uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                    style={{ backgroundColor: colorAcento, color: txtAcento }}
                  >
                    {guardandoDatos ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    Guardar Datos
                  </button>
                  {guardadoOk && (
                    <span className="flex items-center gap-1.5 text-[var(--accent)] text-[10px] font-black uppercase">
                      <CheckCircle2 size={14} /> Guardado
                    </span>
                  )}
                </div>
              </form>
            </div>
          </section>
        )}

        {/* ══════════════════════════════════════ FIRMAS DEL RECIBO DE CAJA ══ */}
        {tab === "general" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <EncabezadoSeccion icono={<FileCheck2 size={19} />} titulo="Firmas del Recibo de Caja" acento={colorAcento} />

            <div className="p-3 sm:p-4 space-y-3.5">
              <p className="text-slate-500 text-xs leading-relaxed">
                Sube la imagen de la firma escaneada o fotografiada (PNG con fondo transparente se ve mejor). Si no subes ninguna, el espacio de la firma queda en blanco en el recibo.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {tarjetaFirma("admin", "Firma de la administración", firmaAdminUrl)}
                {tarjetaFirma("contador", "Firma del contador", firmaContadorUrl)}
              </div>

              <p className="text-slate-300 text-[8px] uppercase tracking-wide font-bold">PNG, JPG o SVG · máx 2MB · se usa en el recibo de caja, en pantalla, impresión y PDF</p>
            </div>
          </section>
        )}

        {/* ═══════════════════════════════════════ FIRMA DE LOS DOCUMENTOS ══ */}
        {tab === "general" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <EncabezadoSeccion icono={<FileCheck2 size={19} />} titulo="Firma de los Documentos" acento={colorAcento} />

            <div className="p-3 sm:p-4 space-y-3.5">
              <p className="text-slate-500 text-xs leading-relaxed">
                Firma independiente de la de los recibos. Se coloca en los documentos oficiales: paz y salvo, certificado de residencia, cartas de cobro, acuerdos de pago, circulares, citaciones y multas. Si no subes ninguna, el espacio de la firma queda en blanco.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {tarjetaFirma("documentos", "Firma de los documentos", firmaDocumentosUrl)}
              </div>

              <p className="text-slate-300 text-[8px] uppercase tracking-wide font-bold">PNG, JPG o SVG · máx 2MB · se usa en los documentos, en pantalla, impresión y PDF</p>
            </div>
          </section>
        )}

        {/* ══════════════════════════════════════════════════ APARIENCIA ══ */}
        {tab === "apariencia" && (
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden" style={{ ["--accent" as any]: colorAcento }}>
            <EncabezadoSeccion icono={<Palette size={19} />} titulo="Apariencia" acento={colorAcento}>
              {guardandoColor && <Loader2 size={12} className="animate-spin text-slate-400" />}
            </EncabezadoSeccion>
            <div className="p-3 sm:p-4 flex flex-col lg:flex-row gap-3 sm:gap-4">
              <div className="flex-1 space-y-4 min-w-0">
                <p className="text-slate-500 text-xs leading-relaxed">
                  Elige el color que se usa en el logo del panel, los botones principales y para resaltar la sección activa en el menú lateral.
                </p>

                {/* Paleta ampliada — grid responsivo */}
                <div className="grid grid-cols-8 min-[420px]:grid-cols-9 sm:grid-cols-11 md:grid-cols-12 gap-1.5 sm:gap-2">
                  {COLORES_SUGERIDOS.map(c => {
                    const activo = colorAcento.toLowerCase() === c.toLowerCase();
                    return (
                      <button
                        key={c} type="button" disabled={role === 'contador'}
                        onClick={() => actualizarColor(c)}
                        title={c}
                        className="relative aspect-square rounded-xl transition-all disabled:opacity-40 active:scale-90 hover:scale-110"
                        style={{
                          backgroundColor: c,
                          boxShadow: activo ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : "0 0 0 1px rgba(0,0,0,0.05)",
                        }}
                      >
                        {activo && (
                          <CheckCircle2
                            size={13}
                            className="absolute inset-0 m-auto drop-shadow"
                            style={{ color: esColorClaro(c) ? "#111114" : "#ffffff" }}
                            strokeWidth={3}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Color personalizado */}
                <div className="flex items-center gap-2 pt-1">
                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mr-1">Personalizado</p>
                  <div className="relative w-8 h-8 flex-shrink-0">
                    <input
                      type="color" value={colorAcento} disabled={role === 'contador'}
                      onChange={(e) => actualizarColor(e.target.value)}
                      className="absolute inset-0 w-8 h-8 rounded-xl cursor-pointer border-2 border-dashed border-slate-300 bg-white disabled:opacity-40"
                    />
                  </div>
                  <input
                    type="text" value={colorAcento} disabled={role === 'contador'}
                    onChange={(e) => setColorAcento(e.target.value)}
                    onBlur={(e) => /^#[0-9A-Fa-f]{6}$/.test(e.target.value) && actualizarColor(e.target.value)}
                    className="w-24 bg-slate-50 border border-slate-100 px-2.5 py-1.5 rounded-xl font-bold text-xs uppercase tabular-nums outline-none focus:border-[var(--accent)] transition-colors"
                  />
                </div>
              </div>
              {/* Vista previa */}
              <div className="w-full lg:w-56 flex-shrink-0 bg-[#09090b] rounded-xl p-3 flex flex-col gap-1.5 h-fit">
                <div className="flex items-center gap-2 px-2 py-1.5">
                  <div className="w-6 h-6 rounded-xl flex items-center justify-center" style={{ backgroundColor: colorAcento, color: txtAcento }}>
                    <Sparkles size={12} className="text-black" />
                  </div>
                  <span className="text-white text-[10px] font-black">ADMIN</span>
                </div>
                <div
                  className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-black"
                  style={{ backgroundColor: hexToRgba(colorAcento, 0.1), color: colorAcento }}
                >
                  <LayoutGrid size={13} /> Resumen
                </div>
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold text-zinc-500">
                  <Building2 size={13} /> Ingresos
                </div>
              </div>
            </div>

            {/* ── Ícono del panel (favicon) ───────────────────────── */}
            <div className="border-t border-slate-100">
              <EncabezadoSeccion icono={<AppWindow size={19} />} titulo="Ícono del panel (favicon)" acento={colorAcento}>
                {guardandoIcono && <Loader2 size={12} className="animate-spin text-slate-400" />}
              </EncabezadoSeccion>
              <div className="p-3 sm:p-4 space-y-3">
                <p className="text-slate-500 text-xs leading-relaxed">
                  Es el ícono que se ve en la pestaña del navegador (y en el acceso directo si alguien lo agrega
                  a la pantalla de inicio del celular). El fondo se colorea con tu color de acento y el símbolo
                  siempre se mantiene en un tono oscuro, sin importar qué acento elijas. El cambio se aplica de
                  inmediato a todos los que tengan el panel abierto.
                </p>

                <div className="grid grid-cols-4 min-[380px]:grid-cols-5 sm:grid-cols-8 md:grid-cols-11 gap-2 sm:gap-2.5">
                  {FAVICON_ICONS.map((def) => {
                    const activo = iconoFavicon === def.id;
                    const glifo = colorGlifoParaFondo(colorAcento);
                    return (
                      <button
                        key={def.id} type="button" disabled={role === 'contador'}
                        onClick={() => actualizarIconoFavicon(def.id)}
                        title={def.label}
                        className="relative aspect-square rounded-xl transition-all disabled:opacity-40 active:scale-90 hover:scale-105 flex items-center justify-center"
                        style={{
                          backgroundColor: colorAcento,
                          boxShadow: activo ? `0 0 0 2px #fff, 0 0 0 4px ${colorAcento}` : "0 0 0 1px rgba(0,0,0,0.06)",
                        }}
                      >
                        <svg viewBox="0 0 24 24" width="58%" height="58%" fill="none" stroke={glifo} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
                          {def.paths.map((d, i) => <path key={i} d={d} />)}
                          {(def.circles || []).map((c, i) => <circle key={i} cx={c.cx} cy={c.cy} r={c.r} />)}
                        </svg>
                        {activo && (
                          <span className="absolute -top-1.5 -right-1.5 bg-white rounded-full p-[1px] shadow">
                            <CheckCircle2 size={13} style={{ color: colorAcento }} />
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {/* Opción especial: usar el logo del conjunto tal cual */}
                  <button
                    type="button" disabled={role === 'contador'}
                    onClick={() => actualizarIconoFavicon(FAVICON_LOGO_ID)}
                    title="Usar el logo del conjunto"
                    className="relative aspect-square rounded-xl transition-all disabled:opacity-40 active:scale-90 hover:scale-105 flex items-center justify-center bg-slate-100 overflow-hidden"
                    style={{
                      boxShadow: iconoFavicon === FAVICON_LOGO_ID ? `0 0 0 2px #fff, 0 0 0 4px ${colorAcento}` : "0 0 0 1px rgba(0,0,0,0.06)",
                    }}
                  >
                    <img src={logoUrl} alt="Logo del conjunto" className="w-full h-full object-contain p-1.5" />
                    {iconoFavicon === FAVICON_LOGO_ID && (
                      <span className="absolute -top-1.5 -right-1.5 bg-white rounded-full p-[1px] shadow">
                        <CheckCircle2 size={13} style={{ color: colorAcento }} />
                      </span>
                    )}
                  </button>
                </div>
                <p className="text-[10px] text-slate-400">
                  La última opción (con el logo) usa tal cual la imagen que subiste arriba en "Datos del Conjunto" — sin recolorear.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* ══════════════════════════════════════════════ TORRES Y UNIDADES ══ */}
        {tab === "estructura" && (
          <>
            {/* ── FORMATO DE UNIDAD ────────────────────────────────── */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <EncabezadoSeccion icono={<Hash size={19} />} titulo="Formato de unidad" acento={colorAcento} />
              <div className="p-3 sm:p-4 space-y-4">
                <p className="text-slate-500 text-xs leading-relaxed">
                  Cómo se muestra la torre + el apartamento en búsquedas, recibos y reportes.
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 max-w-xl">
                  {(["guion", "junto"] as FormatoUnidad[]).map(f => {
                    const activo = formatoUnidad === f;
                    return (
                      <button
                        key={f} type="button" disabled={role === 'contador'}
                        onClick={() => actualizarFormatoUnidad(f)}
                        className="rounded-2xl border p-4 text-center transition-all active:scale-[0.98] disabled:opacity-60"
                        style={activo
                          ? { backgroundColor: colorAcento, borderColor: colorAcento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(colorAcento, 0.6)}` }
                          : { backgroundColor: "#f8fafc", borderColor: "#e2e8f0", color: "#64748b" }}
                      >
                        <p className="text-[9px] font-black uppercase tracking-widest opacity-80">
                          {f === "guion" ? "Con separador" : "Sin separador"}
                        </p>
                        <p className="font-black text-lg tabular-nums mt-1">
                          {formatearUnidad("Torre 5", "101", f)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ── TORRES / BLOQUES Y APARTAMENTOS ──────────────────── */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <EncabezadoSeccion icono={<LayoutGrid size={19} />} titulo="Torres, bloques y apartamentos" acento={colorAcento}>
                {guardandoTorres && <Loader2 size={12} className="animate-spin text-slate-400" />}
                <span className="text-[10px] font-bold text-slate-300 bg-white/10 px-2.5 py-1 rounded-full">{Object.keys(torres).length} configuradas</span>
              </EncabezadoSeccion>

              <div className="p-3 sm:p-4 space-y-3">
                {/* Agregar nueva torre/bloque */}
                <div className="flex gap-2">
                  <input
                    value={nuevaTorre} disabled={role === 'contador'}
                    onChange={(e) => setNuevaTorre(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), agregarTorre())}
                    placeholder="Ej: Torre 9, Bloque A, Casa..."
                    className="flex-1 h-10 bg-slate-50 border border-slate-200 px-4 rounded-xl text-sm font-bold outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] placeholder:text-slate-400 placeholder:font-normal"
                  />
                  <button
                    type="button" disabled={role === 'contador'}
                    onClick={agregarTorre}
                    className="flex items-center gap-1.5 text-[11px] font-black uppercase px-4 h-10 rounded-xl hover:opacity-90 transition-colors disabled:opacity-40 flex-shrink-0"
                    style={{ backgroundColor: colorAcento, color: txtAcento }}
                  >
                    <Plus size={14} /> <span className="hidden sm:inline">Agregar</span>
                  </button>
                </div>

                {/* Lista de torres */}
                <div className="space-y-2">
                  {Object.keys(torres).map(torre => {
                    const expandida = torreExpandida === torre;
                    return (
                      <div key={torre} className="border border-slate-100 rounded-xl overflow-hidden">
                        <div className="flex items-center gap-2 p-3 bg-slate-50/60">
                          <button
                            type="button"
                            onClick={() => setTorreExpandida(expandida ? null : torre)}
                            className="p-1 text-slate-400 hover:text-slate-700"
                          >
                            {expandida ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                          </button>

                          {editandoNombreTorre === torre ? (
                            <input
                              autoFocus
                              value={nombreTorreTmp}
                              onChange={(e) => setNombreTorreTmp(e.target.value)}
                              onBlur={() => confirmarRenombrarTorre(torre)}
                              onKeyDown={(e) => e.key === "Enter" && confirmarRenombrarTorre(torre)}
                              className="flex-1 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl font-black text-sm outline-none"
                            />
                          ) : (
                            <button
                              type="button"
                              disabled={role === 'contador'}
                              onClick={() => { setEditandoNombreTorre(torre); setNombreTorreTmp(torre); }}
                              className="flex-1 text-left font-black text-sm text-slate-800 hover:text-[var(--accent)] transition-colors flex items-center gap-1.5"
                            >
                              {torre} <Edit size={11} className="text-slate-300" />
                            </button>
                          )}

                          <span className="text-[10px] font-bold text-slate-400 tabular-nums flex-shrink-0">
                            {(torres[torre] || []).length} aptos
                          </span>

                          <button
                            type="button" disabled={role === 'contador'}
                            onClick={() => eliminarTorre(torre)}
                            className="p-1.5 text-slate-300 hover:text-rose-500 transition-colors disabled:opacity-40 flex-shrink-0"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>

                        {expandida && (
                          <div className="p-3 sm:p-4 space-y-3 border-t border-slate-100">
                            {/* Chips de apartamentos */}
                            <div className="flex flex-wrap gap-1.5">
                              {(torres[torre] || []).length === 0 && (
                                <p className="text-slate-300 text-[11px] font-bold uppercase italic">Sin apartamentos aún</p>
                              )}
                              {(torres[torre] || []).map(apto => (
                                <span
                                  key={apto}
                                  className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 text-[11px] font-bold px-2 py-1 rounded-xl tabular-nums"
                                >
                                  {apto}
                                  <button
                                    type="button" disabled={role === 'contador'}
                                    onClick={() => eliminarApto(torre, apto)}
                                    className="text-slate-400 hover:text-rose-500 disabled:opacity-40"
                                  >
                                    <X size={11} />
                                  </button>
                                </span>
                              ))}
                            </div>

                            {/* Agregar apto manual + generador masivo */}
                            <div className="flex flex-wrap gap-2 items-center">
                              <input
                                value={nuevoApto[torre] || ""} disabled={role === 'contador'}
                                onChange={(e) => setNuevoApto({ ...nuevoApto, [torre]: e.target.value })}
                                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), agregarApto(torre))}
                                placeholder="N° apto (ej: 101)"
                                className="w-36 bg-slate-50 border border-slate-100 px-3 py-2 rounded-xl text-xs font-bold outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)]"
                              />
                              <button
                                type="button" disabled={role === 'contador'}
                                onClick={() => agregarApto(torre)}
                                className="flex items-center gap-1 bg-slate-100 text-slate-600 text-[10px] font-black uppercase px-4 h-10 rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-40"
                              >
                                <Plus size={12} /> Añadir
                              </button>
                              <button
                                type="button" disabled={role === 'contador'}
                                onClick={() => setShowGenerador(showGenerador === torre ? null : torre)}
                                className="flex items-center gap-1 text-[10px] font-black uppercase px-4 h-10 rounded-xl transition-colors disabled:opacity-40" style={{ backgroundColor: hexToRgba(colorAcento, 0.1), color: colorAcento }}
                              >
                                <Sparkles size={12} /> Generar en bloque
                              </button>
                            </div>

                            {showGenerador === torre && (
                              <div className="flex flex-wrap items-end gap-3 rounded-xl p-3" style={{ backgroundColor: hexToRgba(colorAcento, 0.06), border: `1px solid ${hexToRgba(colorAcento, 0.15)}` }}>
                                <div>
                                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-1">N° de pisos</label>
                                  <input
                                    type="number" min={1} max={60} value={genPisos}
                                    onChange={(e) => setGenPisos(e.target.value)}
                                    className="w-24 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-sm font-bold tabular-nums outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="text-[9px] font-black uppercase text-slate-400 block mb-1">Aptos por piso</label>
                                  <input
                                    type="number" min={1} max={30} value={genPorPiso}
                                    onChange={(e) => setGenPorPiso(e.target.value)}
                                    className="w-24 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl text-sm font-bold tabular-nums outline-none"
                                  />
                                </div>
                                <p className="text-[10px] text-slate-500 font-medium flex-1 min-w-[140px]">
                                  Genera códigos tipo <b className="tabular-nums">101, 102… 601, 602…</b> sin duplicar los que ya existen.
                                </p>
                                <button
                                  type="button" onClick={() => generarAptosMasivo(torre)}
                                  className="text-[10px] font-black uppercase px-5 h-10 rounded-xl hover:opacity-90 transition-colors"
                                  style={{ backgroundColor: colorAcento, color: txtAcento }}
                                >
                                  Generar
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-start gap-2 bg-slate-50 rounded-xl p-3 text-slate-400">
                  <Info size={13} className="flex-shrink-0 mt-0.5" />
                  <p className="text-[10px] leading-relaxed">
                    Estos son los mismos nombres y apartamentos que aparecen en los formularios de Residentes, Documentos y
                    Recibos. Al eliminar un apartamento aquí no se elimina el residente que ya vive ahí; solo deja de
                    ofrecerse al registrar residentes nuevos.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {/* ══════════════════════════════════════════════ SERVICIOS Y COBRANZA ══ */}
        {tab === "cobranza" && <TarifasAnuales soloLectura={role !== "admin"} />}

        {tab === "cobranza" && (
          <>
            {/* ── CATÁLOGO ─────────────────────────────────────────── */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <EncabezadoSeccion icono={<Wallet size={19} />} titulo="Servicios y Cobranza" acento={colorAcento}>
                <span className="hidden sm:inline text-[10px] font-bold text-slate-300 bg-white/10 px-2.5 py-1 rounded-full">
                  {conceptos.length} {conceptos.length === 1 ? "concepto" : "conceptos"}
                </span>
                <button
                  onClick={() => { setEditandoId(null); setNuevo({ nombre: "", porVehiculo: "No", m1: "", m2: "", m3: "" }); setAutoCobro(false); setAplicaA("TODOS"); setResidentesAuto(new Set()); setBusquedaResidenteAuto(""); setShowModal(true); }}
                  disabled={role === 'contador'}
                  className="h-10 px-3.5 sm:px-4 rounded-xl font-black tracking-widest text-[10px] hover:opacity-90 transition-all flex items-center gap-1.5 active:scale-95 disabled:opacity-40"
                  style={{ backgroundColor: colorAcento, color: txtAcento }}
                >
                  <Plus size={14} />
                  <span className="hidden sm:inline">NUEVO CONCEPTO</span>
                  <span className="sm:hidden">NUEVO</span>
                </button>
              </EncabezadoSeccion>

              {conceptos.length === 0 ? (
                <div className="py-14 text-center">
                  <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <Wallet size={24} className="text-slate-300" />
                  </div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Aún no hay conceptos de cobro</p>
                </div>
              ) : (
                <>
                  {/* ── MÓVIL: tarjetas apiladas ── */}
                  <div className="sm:hidden divide-y divide-slate-100">
                    {conceptos.map(c => (
                      <div key={c.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-2.5 flex-wrap">
                            <h4 className="font-black text-sm text-slate-900 uppercase leading-tight">{c.nombre}</h4>
                            <span className={`text-[8.5px] px-1.5 py-0.5 rounded-md font-black flex-shrink-0 ${c.cobro_por_vehiculo ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-500"}`}>
                              {c.cobro_por_vehiculo ? "X VEH." : "FIJO"}
                            </span>
                            {c.auto_cobro && (
                              <span className="text-[8.5px] px-1.5 py-0.5 rounded-md font-black flex-shrink-0 bg-emerald-50 text-emerald-600">AUTO</span>
                            )}
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="rounded-xl px-3 py-2" style={{ backgroundColor: hexToRgba(colorAcento, 0.08) }}>
                              <p className="text-[8px] font-black uppercase tracking-wide mb-0.5" style={{ color: colorAcento }}>Con descuento</p>
                              <p className="text-sm font-black tabular-nums" style={{ color: colorAcento }}>${Number(c.monto_1_10).toLocaleString()}</p>
                            </div>
                            <div className="rounded-xl px-3 py-2 bg-rose-50">
                              <p className="text-[8px] font-black text-rose-500 uppercase tracking-wide mb-0.5">Sin descuento · 11-31</p>
                              <p className="text-sm font-black text-rose-500 tabular-nums">${Number(c.monto_11_20).toLocaleString()}</p>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => abrirEditar(c)} aria-label="Editar concepto"
                          className="w-10 h-10 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 hover:text-[var(--accent)] hover:border-[var(--accent)] transition-all active:scale-95 flex-shrink-0"
                        >
                          <Edit size={15} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* ── ESCRITORIO: tabla ── */}
                  <div className="hidden sm:block overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-slate-400 text-[9.5px] font-black uppercase tracking-wider border-b border-slate-100 bg-slate-50/80">
                          <th className="px-6 py-3.5">Concepto</th>
                          <th className="px-6 py-3.5">Modo cobro</th>
                          <th className="px-6 py-3.5 text-center">Con descuento</th>
                          <th className="px-6 py-3.5 text-center">Sin descuento (11-31)</th>
                          <th className="px-6 py-3.5 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {conceptos.map(c => (
                          <tr key={c.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="px-6 py-3.5 font-black text-slate-800 uppercase text-[13px]">
                              <div className="flex items-center gap-2">
                                <span>{c.nombre}</span>
                                {c.auto_cobro && (
                                  <span className="text-[8.5px] px-1.5 py-0.5 rounded-md font-black bg-emerald-50 text-emerald-600">AUTO</span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-3.5">
                              <span className={`text-[9px] px-2 py-1 rounded-md font-black ${c.cobro_por_vehiculo ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-500"}`}>
                                {c.cobro_por_vehiculo ? "POR VEHÍCULO" : "VALOR FIJO"}
                              </span>
                            </td>
                            <td className="px-6 py-3.5 text-center font-black tabular-nums" style={{ color: colorAcento }}>${Number(c.monto_1_10).toLocaleString()}</td>
                            <td className="px-6 py-3.5 text-center font-black text-rose-500 tabular-nums">${Number(c.monto_11_20).toLocaleString()}</td>
                            <td className="px-6 py-3.5">
                              <div className="flex justify-end">
                                <button
                                  onClick={() => abrirEditar(c)} aria-label="Editar concepto" title="Editar"
                                  className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 hover:text-[var(--accent)] hover:border-[var(--accent)] transition-all active:scale-95"
                                >
                                  <Edit size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>

            {/* ── COBRO DE INTERESES DE MORA — activación + tasas por mes ── */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {/* Encabezado tipo barra oscura: icono, descripción legal y el switch de activación */}
              <div className="relative overflow-hidden p-3 sm:p-4" style={{ background: FONDO_PANEL }}>
                <HojasMarca color={colorAcento} className="bottom-0 right-0 h-full opacity-40" />
                <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: colorAcento, color: txtAcento }}>
                      <Percent size={19} />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-white font-bold text-[15px] sm:text-[17px] leading-tight">
                        Cobro de intereses de mora
                      </h3>
                      <p className="text-slate-400 text-[11px] sm:text-xs leading-relaxed font-medium max-w-xl">
                        Interés simple por mes de atraso, según la tasa E.A. vigente cada mes (Art. 30, Ley 675 de 2001).
                        Con esto activo, el botón <span className="font-bold" style={{ color: colorAcento }}>&quot;Intereses&quot;</span> aparece
                        en Ingresos para liquidar la mora de cada residente.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={role === 'contador' || guardandoToggleIntereses}
                    onClick={() => actualizarCobroInteresesActivo(!cobroInteresesActivo)}
                    className="relative shrink-0 self-start sm:self-center w-16 h-9 rounded-full transition-colors duration-200 disabled:opacity-50"
                    style={{ backgroundColor: cobroInteresesActivo ? colorAcento : "#334155" }}
                    aria-pressed={cobroInteresesActivo}
                  >
                    <span
                      className="absolute top-1 left-1 w-7 h-7 bg-white rounded-full shadow-md transition-transform duration-200 flex items-center justify-center text-[8px] font-black"
                      style={{ transform: cobroInteresesActivo ? "translateX(28px)" : "translateX(0)", color: cobroInteresesActivo ? colorAcento : "#94a3b8" }}
                    >
                      {guardandoToggleIntereses ? <Loader2 size={11} className="animate-spin" /> : (cobroInteresesActivo ? "SI" : "NO")}
                    </span>
                  </button>
                </div>

                {/* Mini-resumen: cuántas tasas hay y cuál es la más reciente */}
                {cobroInteresesActivo && tasasHistorico.length > 0 && (
                  <div className="relative flex flex-wrap items-center gap-2 mt-4">
                    <span className="inline-flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-[10px] font-black text-slate-300 uppercase tracking-wide">
                      <CalendarClock size={12} className="text-slate-500" /> {tasasHistorico.length} tasa{tasasHistorico.length !== 1 ? "s" : ""} registrada{tasasHistorico.length !== 1 ? "s" : ""}
                    </span>
                    <span className="inline-flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-[10px] font-black text-slate-300 uppercase tracking-wide">
                      Última: {mesLabelLargo(tasasHistorico[0].mes)} · {Number(tasasHistorico[0].tasa_ea).toLocaleString("es-CO", { maximumFractionDigits: 2 })}% E.A.
                    </span>
                  </div>
                )}
              </div>

              {!cobroInteresesActivo ? (
                <div className="p-6 sm:p-8 flex flex-col items-center text-center gap-2">
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center">
                    <Percent size={18} className="text-slate-300" />
                  </div>
                  <p className="text-slate-400 text-[11px] font-bold uppercase tracking-widest max-w-xs">
                    El cobro de intereses está desactivado. Actívalo arriba para empezar a registrar tasas mensuales.
                  </p>
                </div>
              ) : (
                <>
                  {/* Banner: avisa si falta registrar la tasa del mes en curso */}
                  {!tasasHistorico.some(t => t.mes === mesColStr()) && (
                    <div className="mx-4 sm:mx-6 mt-4 sm:mt-5 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-3 sm:px-4 sm:py-3.5">
                      <AlertTriangle size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-amber-800 text-[11px] sm:text-xs font-black uppercase tracking-tight leading-snug">
                          Falta registrar la tasa de {mesLabelLargo(mesColStr())}
                        </p>
                        <p className="text-amber-700/80 text-[10px] sm:text-[11px] font-medium leading-relaxed mt-0.5">
                          Sin la tasa de este mes, el interés de los residentes con mora en curso no se calculará hasta que la agregues abajo.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Formulario: agregar/editar tasa de un mes */}
                  <form onSubmit={guardarTasaMes} ref={formTasaRef} className="p-3 sm:p-4">
                    <div className="bg-slate-50/70 border border-slate-100 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-4">
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Mes</label>
                        <div className="relative">
                          <CalendarClock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300" size={14} />
                          <input
                            type="month" value={nuevaTasaMes} disabled={role === 'contador'}
                            onChange={e => setNuevaTasaMes(e.target.value)}
                            className="w-full bg-white border border-slate-200 h-10 pl-9 pr-3 rounded-xl outline-none font-bold text-slate-800 text-sm focus:border-[var(--accent)] transition-all"
                          />
                        </div>
                      </div>
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] font-black text-slate-600 uppercase tracking-widest block">Tasa E.A. (%)</label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-300 font-bold text-sm">%</span>
                          <input
                            type="number" step="0.01" min={0} disabled={role === 'contador'}
                            placeholder="Ej: 28.79"
                            value={nuevaTasaValor}
                            onChange={e => setNuevaTasaValor(e.target.value)}
                            className="w-full bg-white border border-slate-200 h-10 pl-8 pr-3 rounded-xl outline-none font-black text-slate-800 text-sm focus:border-[var(--accent)] transition-all tabular-nums"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={role === 'contador' || guardandoTasa || !nuevaTasaMes || nuevaTasaValor === ""}
                        className="w-full sm:w-auto h-10 px-6 rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-40 hover:opacity-90"
                        style={{ backgroundColor: colorAcento, color: txtAcento }}
                      >
                        {guardandoTasa ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Guardar
                      </button>
                    </div>
                    {tasasHistorico.some(t => t.mes === nuevaTasaMes) && (
                      <p className="flex items-center gap-1.5 mt-2 text-amber-600 text-[10px] font-black uppercase tracking-wide">
                        <Edit size={11} /> Editando la tasa ya registrada de {mesLabelLargo(nuevaTasaMes)} — al guardar se reemplaza.
                      </p>
                    )}
                  </form>

                  {/* Histórico de tasas registradas — con filtros */}
                  <div className="border-t border-slate-100">
                    <div className="px-4 sm:px-6 pt-4 pb-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                          <SlidersHorizontal size={11} /> Histórico de tasas
                        </span>
                        <span className="text-[10px] font-bold text-slate-300">
                          {tasasFiltradas.length} de {tasasHistorico.length}
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        {/* Buscador */}
                        <div className="relative flex-1">
                          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300" />
                          <input
                            value={busquedaTasa}
                            onChange={(e) => setBusquedaTasa(e.target.value)}
                            placeholder="Buscar por mes, año o tasa..."
                            className="w-full bg-slate-50 border border-slate-100 pl-8 pr-7 py-2 rounded-xl text-[11px] font-semibold text-slate-700 outline-none focus:border-[var(--accent)] transition-all"
                          />
                          {busquedaTasa && (
                            <button type="button" onClick={() => setBusquedaTasa("")}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-500 transition-colors">
                              <X size={12} />
                            </button>
                          )}
                        </div>

                        {/* Filtro por año */}
                        <select
                          value={filtroAnioTasa}
                          onChange={(e) => setFiltroAnioTasa(e.target.value)}
                          className="bg-slate-50 border border-slate-100 px-2.5 py-2 rounded-xl text-[11px] font-black text-slate-600 outline-none focus:border-[var(--accent)] transition-all"
                        >
                          <option value="todos">Todos los años</option>
                          {aniosTasasDisponibles.map((a) => (
                            <option key={a} value={a}>{a}</option>
                          ))}
                        </select>

                        {/* Orden */}
                        <button
                          type="button"
                          onClick={() => setOrdenTasa(o => o === "recientes" ? "antiguas" : "recientes")}
                          className="flex items-center justify-center gap-1.5 bg-slate-50 border border-slate-100 px-3 py-2 rounded-xl text-[10px] font-black text-slate-600 uppercase tracking-wide hover:bg-slate-100 transition-colors flex-shrink-0"
                          title="Cambiar orden"
                        >
                          {ordenTasa === "recientes" ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
                          {ordenTasa === "recientes" ? "Recientes" : "Antiguas"}
                        </button>
                      </div>
                    </div>

                    {tasasHistorico.length === 0 ? (
                      <p className="text-center text-slate-400 text-[10px] font-bold uppercase tracking-widest py-6">
                        Aún no hay tasas registradas.
                      </p>
                    ) : tasasFiltradas.length === 0 ? (
                      <div className="text-center py-8 px-4">
                        <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                          Sin resultados para tu búsqueda.
                        </p>
                        <button
                          type="button"
                          onClick={() => { setBusquedaTasa(""); setFiltroAnioTasa("todos"); }}
                          className="mt-2 text-[10px] font-black uppercase tracking-wide" style={{ color: colorAcento }}
                        >
                          Limpiar filtros
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto px-4 sm:px-6 pb-2">
                        {tasasFiltradas.map(t => (
                          <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className={`w-2 h-2 rounded-full shrink-0 ${t.mes === mesColStr() ? "bg-rose-500" : "bg-slate-200"}`} />
                              <div className="min-w-0">
                                <p className="text-slate-800 font-black text-xs uppercase tracking-tight truncate">{mesLabelLargo(t.mes)}</p>
                                {t.mes === mesColStr() && (
                                  <p className="text-rose-500 text-[9px] font-black uppercase tracking-wide">Mes en curso</p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="font-black tabular-nums text-sm text-slate-900 mr-1">{Number(t.tasa_ea).toLocaleString("es-CO", { maximumFractionDigits: 2 })}% E.A.</span>
                              {role !== 'contador' && (
                                <>
                                  <button
                                    onClick={() => {
                                      setNuevaTasaMes(t.mes);
                                      setNuevaTasaValor(String(t.tasa_ea));
                                      formTasaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                                    }}
                                    className="p-1.5 text-slate-300 hover:text-[var(--accent)] transition-colors"
                                    title="Editar esta tasa"
                                  >
                                    <Edit size={14} />
                                  </button>
                                  <button onClick={() => eliminarTasaMes(t)} className="p-1.5 text-slate-300 hover:text-rose-500 transition-colors" title="Eliminar">
                                    <Trash2 size={14} />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {/* ══════════════════════════════════════════ COPIAS DE SEGURIDAD ══ */}
        {tab === "respaldo" && (
          <>
            <RespaldoCompleto role={role} colorAcento={colorAcento} txtAcento={txtAcento} />

            {/* Formato antiguo: respaldo solo de configuración (se mantiene para poder abrir archivos viejos) */}
            <details className="group rounded-2xl border border-slate-200 bg-white/60">
              <summary className="cursor-pointer select-none px-4 sm:px-6 py-3.5 text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600">
                Formato antiguo · respaldo solo de configuración
              </summary>
              <div className="space-y-6 p-3 sm:p-4">
                {/* ── EXPORTAR ─────────────────────────────────────────── */}
                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <EncabezadoSeccion icono={<Download size={19} />} titulo="Exportar Configuración" acento={colorAcento} />
                  <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-5">
                    <div className="flex-1 space-y-2">
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Descarga un archivo <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-600 font-bold">.json</code> con
                        los datos del conjunto, el texto de pie de recibo, la tasa de mora, el color de acento, el
                        formato de unidad, la estructura de torres/apartamentos y el catálogo completo de conceptos
                        de cobro. Guárdalo en un lugar seguro (correo, Drive, etc.) antes de hacer cambios grandes.
                      </p>
                      {ultimaExportacion && (
                        <p className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-wide">
                          <CalendarClock size={12} />
                          Última exportación desde este dispositivo: {new Date(ultimaExportacion).toLocaleString("es-CO", {
                            dateStyle: "medium", timeStyle: "short",
                          })}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={exportarConfiguracion}
                      disabled={exportando}
                      className="flex-shrink-0 flex items-center justify-center gap-2 font-black h-10 px-6 rounded-xl text-[11px] uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all disabled:opacity-50"
                      style={{ backgroundColor: colorAcento, color: txtAcento }}
                    >
                      {exportando ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                      {exportando ? "Generando…" : "Descargar copia"}
                    </button>
                  </div>
                </section>

                {/* ── IMPORTAR / RESTAURAR ────────────────────────────────── */}
                <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <EncabezadoSeccion icono={<RotateCcw size={19} />} titulo="Restaurar desde una Copia" acento={colorAcento} />

                  <div className="p-3 sm:p-4 space-y-3.5">
                    {role === 'contador' ? (
                      <p className="flex items-center gap-2 text-amber-600 bg-amber-50 border border-amber-100 rounded-xl p-3 text-xs font-semibold">
                        <ShieldAlert size={16} className="flex-shrink-0" />
                        Solo un administrador puede restaurar una copia de seguridad. Puedes exportar, pero no importar.
                      </p>
                    ) : (
                      <p className="text-slate-500 text-xs leading-relaxed">
                        Selecciona un archivo <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-600 font-bold">.json</code> generado
                        con el botón &quot;Descargar copia&quot; (de este conjunto o de un respaldo anterior). Antes de aplicar
                        cualquier cambio, podrás revisar exactamente qué contiene.
                      </p>
                    )}

                    {!respaldoPreview && (
                      <div>
                        <input
                          ref={backupFileInputRef}
                          type="file"
                          accept="application/json,.json"
                          className="hidden"
                          disabled={role === 'contador'}
                          onChange={(e) => { const f = e.target.files?.[0]; if (f) seleccionarArchivoRespaldo(f); }}
                        />
                        <button
                          type="button"
                          disabled={role === 'contador'}
                          onClick={() => backupFileInputRef.current?.click()}
                          className="flex items-center gap-2 bg-slate-50 border-2 border-dashed border-slate-200 text-slate-500 font-bold text-xs px-4 py-3 rounded-xl hover:border-slate-300 hover:bg-slate-100 transition-colors disabled:opacity-40"
                        >
                          <Upload size={14} /> Elegir archivo de respaldo (.json)
                        </button>
                      </div>
                    )}

                    {errorRespaldo && (
                      <p className="flex items-center gap-2 text-rose-600 bg-rose-50 border border-rose-100 rounded-xl p-3 text-xs font-semibold">
                        <AlertTriangle size={15} className="flex-shrink-0" /> {errorRespaldo}
                      </p>
                    )}

                    {restauroOk && !respaldoPreview && (
                      <p className="flex items-center gap-2 text-emerald-600 bg-emerald-50 border border-emerald-100 rounded-xl p-3 text-xs font-semibold">
                        <CheckCircle2 size={15} className="flex-shrink-0" /> Configuración restaurada correctamente.
                      </p>
                    )}

                    {/* ── VISTA PREVIA DEL RESPALDO ── */}
                    {respaldoPreview && (
                      <div className="border border-slate-200 rounded-xl overflow-hidden">
                        <div className="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
                          <FileCheck2 size={15} className="text-emerald-500 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-slate-800 text-xs font-black truncate">{respaldoPreview.nombre_conjunto}</p>
                            <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wide">
                              Generado el {new Date(respaldoPreview.generado_en).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" })}
                            </p>
                          </div>
                        </div>

                        <div className="p-3 sm:p-4 space-y-4">
                          {/* Resumen de lo que trae el archivo */}
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { label: "NIT", valor: respaldoPreview.configuracion_global.nit || "—" },
                              { label: "Ciudad", valor: respaldoPreview.configuracion_global.ciudad || "—" },
                              { label: "Tasa de mora", valor: `${respaldoPreview.configuracion_global.tasa_mora ?? 0}%` },
                              { label: "Conceptos de cobro", valor: `${respaldoPreview.conceptos_pago.length} items` },
                            ].map((item) => (
                              <div key={item.label} className="bg-slate-50 rounded-xl p-2.5">
                                <p className="text-slate-400 text-[8px] font-black uppercase tracking-widest">{item.label}</p>
                                <p className="text-slate-700 text-xs font-bold truncate mt-0.5">{item.valor}</p>
                              </div>
                            ))}
                          </div>

                          {respaldoPreview.nombre_conjunto !== datosConjunto.nombre_conjunto && (
                            <p className="flex items-center gap-2 text-amber-600 bg-amber-50 border border-amber-100 rounded-xl p-2.5 text-[11px] font-semibold">
                              <AlertTriangle size={13} className="flex-shrink-0" />
                              El nombre del conjunto en este archivo (&quot;{respaldoPreview.nombre_conjunto}&quot;) no coincide
                              con el actual (&quot;{datosConjunto.nombre_conjunto}&quot;). Verifica que sea el respaldo correcto.
                            </p>
                          )}

                          {/* Opciones de restauración */}
                          <div className="space-y-2 pt-1">
                            <label className="flex items-start gap-2.5 cursor-pointer group">
                              <input
                                type="checkbox" checked={restaurarLogo}
                                onChange={(e) => setRestaurarLogo(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded accent-[var(--accent)] flex-shrink-0"
                              />
                              <span className="text-slate-600 text-xs leading-snug">
                                Restaurar también el <strong>logo</strong> guardado en el respaldo.
                                <span className="block text-slate-400 text-[10px]">Déjalo sin marcar si prefieres conservar el logo actual.</span>
                              </span>
                            </label>
                            <label className="flex items-start gap-2.5 cursor-pointer group">
                              <input
                                type="checkbox" checked={reemplazarConceptos}
                                onChange={(e) => setReemplazarConceptos(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded accent-[var(--accent)] flex-shrink-0"
                              />
                              <span className="text-slate-600 text-xs leading-snug">
                                Reemplazar por completo los <strong>conceptos de cobro</strong>, eliminando los que
                                existan hoy y no estén en el respaldo.
                                <span className="block text-slate-400 text-[10px]">Si lo dejas sin marcar, los conceptos del respaldo se combinan con los actuales sin borrar nada.</span>
                              </span>
                            </label>
                          </div>

                          <div className="border-t border-slate-100 pt-3 space-y-3">
                            <label className="flex items-start gap-2.5 cursor-pointer">
                              <input
                                type="checkbox" checked={confirmoRiesgoRestaurar}
                                onChange={(e) => setConfirmoRiesgoRestaurar(e.target.checked)}
                                className="mt-0.5 w-4 h-4 rounded accent-rose-600 flex-shrink-0"
                              />
                              <span className="text-rose-600 text-xs font-semibold leading-snug">
                                Entiendo que esto sobrescribirá la configuración actual del conjunto y no se puede deshacer.
                              </span>
                            </label>

                            <div className="flex flex-col sm:flex-row gap-2">
                              <button
                                type="button"
                                onClick={confirmarRestauracion}
                                disabled={!confirmoRiesgoRestaurar || restaurando}
                                className="flex-1 flex items-center justify-center gap-2 bg-rose-600 text-white font-black h-10 px-5 rounded-xl text-xs uppercase tracking-[0.1em] hover:bg-rose-700 active:scale-95 shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                {restaurando ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                                {restaurando ? "Restaurando…" : "Restaurar esta copia"}
                              </button>
                              <button
                                type="button"
                                onClick={cancelarRestauracion}
                                disabled={restaurando}
                                className="flex items-center justify-center gap-2 bg-slate-100 text-slate-600 font-black h-10 px-5 rounded-xl text-xs uppercase tracking-[0.1em] hover:bg-slate-200 active:scale-95 transition-all disabled:opacity-40"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            </details>
          </>
        )}

      </div>

      {/* ── MODAL ────────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 z-[110] animate-in fade-in duration-200">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[94dvh] sm:max-h-[90vh] overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">
            <form onSubmit={guardarConcepto} className="flex flex-col min-h-0 flex-1">

              {/* Cabecera oscura */}
              <div className="relative overflow-hidden flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3 sm:py-3.5 border-b border-white/[0.08] shrink-0" style={{ background: FONDO_PANEL }}>
                <HojasMarca color={colorAcento} className="bottom-0 right-0 h-[72%] sm:h-full opacity-60" />
                <div className="relative flex items-center gap-3 sm:gap-4 min-w-0">
                  <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: colorAcento, color: txtAcento }}>
                    {editandoId ? <Edit size={19} /> : <Wallet size={20} />}
                  </div>
                  <span className="w-px h-9 bg-white/10 shrink-0 hidden sm:block" />
                  <div className="min-w-0">
                    <h3 className="text-white font-bold text-[16px] sm:text-xl leading-tight truncate">
                      {editandoId ? "Editar concepto" : "Nuevo servicio"}
                    </h3>
                    <p className="text-slate-400 text-[10.5px] sm:text-xs font-medium mt-1 sm:mt-1.5">Detalle de facturación mensual</p>
                  </div>
                </div>
                <button type="button" onClick={() => setShowModal(false)} aria-label="Cerrar"
                  className="relative h-10 w-10 shrink-0 flex items-center justify-center bg-white/10 hover:bg-white/15 rounded-xl text-slate-300 hover:text-white transition-colors">
                  <X size={18} />
                </button>
              </div>

              {/* Cuerpo */}
              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5 space-y-4 sm:space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest">Nombre del concepto</label>
                  <input
                    className="w-full h-10 bg-slate-50 border border-slate-200 px-3.5 rounded-xl outline-none focus:bg-white focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold uppercase text-sm placeholder:normal-case placeholder:font-normal placeholder:text-slate-400"
                    value={nuevo.nombre}
                    onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
                    required placeholder="EJ: ADMINISTRACIÓN"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest">Modalidad de cobro</label>
                  <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
                    {['No', 'Si'].map(opt => {
                      const activo = nuevo.porVehiculo === opt;
                      return (
                        <button
                          key={opt} type="button"
                          onClick={() => setNuevo({ ...nuevo, porVehiculo: opt })}
                          className="h-10 text-[10.5px] font-black uppercase tracking-wide rounded-xl transition-all active:scale-[0.97]"
                          style={activo ? { backgroundColor: colorAcento, color: txtAcento } : { color: "#64748b" }}
                        >
                          {opt === 'No' ? 'Valor fijo' : 'Por vehículo'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                  {[
                    { t: 'Con descuento', f: 'm1' },
                    { t: 'Sin descuento', f: 'm2' },
                  ].map(item => (
                    <div key={item.f} className="space-y-1.5">
                      <label className={`text-[10px] font-black uppercase tracking-widest ${item.f === 'm1' ? '' : 'text-rose-500'}`} style={item.f === 'm1' ? { color: colorAcento } : undefined}>{item.t}</label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-black text-sm text-slate-400 pointer-events-none">$</span>
                        <input
                          type="number" inputMode="numeric"
                          className={`w-full h-10 bg-slate-50 pl-8 pr-3 rounded-xl font-black outline-none border border-slate-200 tabular-nums text-sm focus:bg-white ${item.f === 'm1' ? 'focus:border-[var(--accent)]' : 'focus:border-rose-400'}`}
                          value={nuevo[item.f as keyof typeof nuevo]}
                          onChange={(e) => setNuevo({ ...nuevo, [item.f]: e.target.value })}
                          required
                        />
                      </div>
                    </div>
                  ))}
                </div>
                {/* Campo m3 oculto — se guarda igual a m2 para compatibilidad */}
                <input type="hidden" value={nuevo.m2} />

                {/* ── COBRO AUTOMÁTICO ─────────────────────────────────── */}
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 sm:p-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => setAutoCobro(!autoCobro)}
                    className="w-full flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 text-left min-w-0">
                      <span className="w-10 h-10 rounded-full flex items-center justify-center shrink-0" style={{ backgroundColor: hexToRgba(colorAcento, 0.14), color: colorAcento }}>
                        <Zap size={17} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-black text-slate-800">Cobro automático</p>
                        <p className="text-[10.5px] text-slate-500 font-medium mt-0.5">Se causa solo, el día 1 de cada mes.</p>
                      </div>
                    </div>
                    <span
                      className="relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors"
                      style={{ backgroundColor: autoCobro ? colorAcento : "#cbd5e1" }}
                    >
                      <span
                        className="inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform"
                        style={{ transform: autoCobro ? "translateX(22px)" : "translateX(2px)" }}
                      />
                    </span>
                  </button>

                  {autoCobro && (
                    <div className="space-y-3 pt-1">
                      <div>
                        <label className="text-slate-500 text-[10px] font-black uppercase tracking-widest">Aplicar a</label>
                        <div className="grid grid-cols-2 gap-2 mt-1.5">
                          {([
                            { v: "TODOS" as const, label: "General", icon: iconoAplicaA, count: candidatosGeneral.length },
                            { v: "PERSONALIZADO" as const, label: "Específicos", icon: <UserCheck size={14} />, count: residentesAuto.size },
                          ]).map(o => {
                            const activo = aplicaA === o.v;
                            return (
                              <button
                                key={o.v} type="button" onClick={() => setAplicaA(o.v)}
                                className="h-10 flex items-center justify-between gap-2 px-3 rounded-xl font-black text-[11px] border transition-all active:scale-[0.97]"
                                style={activo
                                  ? { backgroundColor: hexToRgba(colorAcento, 0.14), borderColor: colorAcento, color: "#0f172a" }
                                  : { backgroundColor: "#fff", borderColor: "#e2e8f0", color: "#475569" }}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span className="shrink-0" style={activo ? { color: colorAcento } : undefined}>{o.icon}</span>
                                  <span className="uppercase tracking-wide truncate">{o.label}</span>
                                </span>
                                <span className="text-[10px] font-black tabular-nums px-1.5 py-0.5 rounded-md leading-none shrink-0"
                                  style={activo ? { backgroundColor: colorAcento, color: txtAcento } : { backgroundColor: "#f1f5f9", color: "#64748b" }}>
                                  {o.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                        {aplicaA === "TODOS" && nuevo.porVehiculo === "Si" && (
                          <p className="text-[10.5px] text-slate-500 font-medium mt-2 ml-0.5 leading-relaxed">
                            Al ser cobro por vehículo, solo se le cobrará automáticamente a quien tenga
                            registrado ese vehículo — el resto se salta solo.
                          </p>
                        )}
                      </div>

                      {aplicaA === "PERSONALIZADO" && (
                        <div className="border rounded-2xl overflow-hidden bg-white" style={{ borderColor: hexToRgba(colorAcento, 0.3) }}>
                          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b" style={{ backgroundColor: hexToRgba(colorAcento, 0.07), borderColor: hexToRgba(colorAcento, 0.2) }}>
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-700">
                              {residentesAuto.size === 0 ? "Ninguno seleccionado" : `${residentesAuto.size} seleccionado${residentesAuto.size !== 1 ? "s" : ""}`}
                            </p>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setResidentesAuto(new Set(residentesFiltradosAuto.map(r => r.id)))}
                                className="h-8 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest active:scale-95 transition"
                                style={{ backgroundColor: hexToRgba(colorAcento, 0.18), color: "#0f172a" }}
                              >
                                Todos
                              </button>
                              <button
                                type="button"
                                onClick={() => setResidentesAuto(new Set())}
                                className="h-8 px-3 rounded-xl text-[9px] font-black uppercase tracking-widest bg-slate-100 text-slate-500 hover:bg-slate-200 active:scale-95 transition"
                              >
                                Limpiar
                              </button>
                            </div>
                          </div>
                          <div className="px-3 py-2.5 border-b border-slate-100">
                            <div className="relative">
                              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                value={busquedaResidenteAuto}
                                onChange={(e) => setBusquedaResidenteAuto(e.target.value)}
                                placeholder="Buscar por nombre, torre o apto…"
                                className="w-full h-10 bg-slate-50 border border-slate-200 pl-9 pr-3 rounded-xl outline-none text-xs font-semibold focus:bg-white focus:border-[var(--accent)] transition placeholder:text-slate-400 placeholder:font-normal"
                              />
                            </div>
                          </div>
                          <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                            {residentesFiltradosAuto.length === 0 && (
                              <p className="text-[10px] text-slate-400 text-center py-5">Sin resultados.</p>
                            )}
                            {residentesFiltradosAuto.map(r => {
                              const sel = residentesAuto.has(r.id);
                              return (
                                <button
                                  key={r.id} type="button" onClick={() => toggleResidenteAuto(r.id)}
                                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
                                  style={sel ? { backgroundColor: hexToRgba(colorAcento, 0.1) } : undefined}
                                >
                                  <span className="w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 border transition-all"
                                    style={sel ? { backgroundColor: colorAcento, borderColor: colorAcento } : { backgroundColor: "#fff", borderColor: "#cbd5e1" }}>
                                    {sel && <CheckCircle2 size={12} style={{ color: txtAcento }} strokeWidth={3} />}
                                  </span>
                                  <span className="text-[10px] font-black px-2 py-1 rounded-xl flex-shrink-0 bg-[#151c27] text-white">
                                    {r.torre} - {r.apartamento}
                                  </span>
                                  <span className="text-[11px] font-bold text-slate-600 truncate">{r.nombre}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {editandoId && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (role === 'contador') return alert("No tienes permiso para eliminar conceptos.");
                      if (confirm("¿Eliminar para siempre?")) {
                        await supabase.from("conceptos_pago").delete().eq("id", editandoId);
                        setShowModal(false); cargarDatos();
                      }
                    }}
                    className="w-full h-10 flex items-center justify-center gap-2 rounded-xl border border-rose-100 bg-rose-50 text-rose-500 text-[10px] font-black uppercase tracking-widest hover:bg-rose-100 transition-colors active:scale-[0.98]"
                  >
                    <Trash2 size={13} /> Eliminar servicio definitivamente
                  </button>
                )}
              </div>

              {/* Pie */}
              <div className="px-4 py-3.5 sm:px-6 sm:py-4 flex gap-2.5 border-t border-slate-100 bg-white shrink-0">
                <button
                  type="button" onClick={() => setShowModal(false)}
                  className="h-10 px-5 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 font-black text-[11px] uppercase tracking-widest transition-colors active:scale-95"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  className="flex-1 h-10 rounded-xl font-black text-[11px] uppercase tracking-widest hover:opacity-90 active:scale-95 transition-all"
                  style={{ backgroundColor: colorAcento, color: txtAcento, boxShadow: `0 12px 24px -12px ${hexToRgba(colorAcento, 0.6)}` }}
                >
                  Guardar datos
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}