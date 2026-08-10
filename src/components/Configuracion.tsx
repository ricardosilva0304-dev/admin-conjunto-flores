"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  Plus, Edit, X, Loader2, Percent, Settings, Image as ImageIcon, Trash2, Upload,
  Building2, Save, CheckCircle2, Palette, LayoutGrid, ChevronDown, ChevronUp,
  Hash, Sparkles, GripVertical, Info,
} from "lucide-react";
import { LOGO_GENERICO, ESTRUCTURA_TORRES_DEFAULT, COLOR_ACENTO_DEFAULT, FormatoUnidad, ConfigGlobal } from "@/lib/useConfigGlobal";
import { hexToRgba, formatearUnidad } from "@/lib/utils";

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
  "#64748b", "#475569", "#57534e", "#0f172a",
];

// Determina si un color hex es "claro" (para elegir un check oscuro sobre él)
function esColorClaro(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.68;
}

interface ConfiguracionProps {
  role?: string;
  /** Notifica a la app (Sidebar, encabezado, etc.) un cambio en la config global
   *  para que se refleje al instante, sin esperar a Supabase Realtime. */
  onConfigChange?: (cambios: Partial<ConfigGlobal>) => void;
}

export default function Configuracion({ role, onConfigChange }: ConfiguracionProps) {
  const [conceptos, setConceptos] = useState<any[]>([]);
  const [tasaMora, setTasaMora] = useState("");
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [nuevo, setNuevo] = useState({ nombre: "", porVehiculo: "No", m1: "", m2: "", m3: "" });

  // ── Datos del conjunto (logo, nombre, NIT, etc.) ──
  const [datosConjunto, setDatosConjunto] = useState({
    nombre_conjunto: "", nit: "", direccion: "", ciudad: "", telefono: "", email: "", texto_pie_recibo: "",
  });
  const [logoUrl, setLogoUrl] = useState<string>(LOGO_GENERICO);
  const [subiendoLogo, setSubiendoLogo] = useState(false);
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Apariencia (color de acento) ──
  const [colorAcento, setColorAcento] = useState<string>(COLOR_ACENTO_DEFAULT);
  const [guardandoColor, setGuardandoColor] = useState(false);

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

  useEffect(() => { cargarDatos(); }, []);

  async function cargarDatos() {
    setLoading(true);
    try {
      const { data: cData } = await supabase.from("conceptos_pago").select("*").order('id', { ascending: true });
      if (cData) setConceptos(cData);
      const { data: gData } = await supabase.from("configuracion_global").select("*").eq("id", 1).maybeSingle();
      if (gData) {
        setTasaMora((gData.tasa_mora ?? 0).toString());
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
        setColorAcento(gData.color_acento || COLOR_ACENTO_DEFAULT);
        setFormatoUnidad(gData.formato_unidad === "junto" ? "junto" : "guion");
        setTorres(
          gData.estructura_torres && Object.keys(gData.estructura_torres).length > 0
            ? gData.estructura_torres
            : ESTRUCTURA_TORRES_DEFAULT
        );
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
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

  async function actualizarTasaMora(valor: string) {
    if (role === 'contador') return;
    setTasaMora(valor);
    const num = parseFloat(valor);
    if (isNaN(num)) return;
    await supabase.from("configuracion_global").update({ tasa_mora: num }).eq("id", 1);
  }

  async function guardarConcepto(e: React.FormEvent) {
    e.preventDefault();
    if (role === 'contador') return alert("No tienes permiso para modificar conceptos de pago.");
    if (!nuevo.nombre || !nuevo.m1) return;
    const datos = {
      nombre: nuevo.nombre.trim().toUpperCase(),
      cobro_por_vehiculo: nuevo.porVehiculo === "Si",
      monto_1_10: parseFloat(nuevo.m1),
      monto_11_20: parseFloat(nuevo.m2 || nuevo.m1),
      monto_21_adelante: parseFloat(nuevo.m2 || nuevo.m1) // igual a m2 — un solo tramo tardío
    };
    if (editandoId) await supabase.from("conceptos_pago").update(datos).eq("id", editandoId);
    else await supabase.from("conceptos_pago").insert([datos]);
    setShowModal(false);
    cargarDatos();
  }

  const abrirEditar = (c: any) => {
    setEditandoId(c.id);
    setNuevo({ nombre: c.nombre, porVehiculo: c.cobro_por_vehiculo ? "Si" : "No", m1: c.monto_1_10.toString(), m2: c.monto_11_20.toString(), m3: c.monto_21_adelante.toString() });
    setShowModal(true);
  };

  if (loading) return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="animate-spin" size={28} style={{ color: hexToRgba(colorAcento, 0.5) }} />
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-20 font-sans px-0" style={{ ["--accent" as any]: colorAcento }}>

      {/* ── HEADER ──────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 bg-white p-4 sm:p-6 rounded-xl border border-slate-200">
        <div className="min-w-0">
          <h1 className="text-slate-800 font-bold flex items-center gap-2 text-base sm:text-xl">
            <Settings size={16} className="text-slate-400 flex-shrink-0" />
            <span className="truncate">PARÁMETROS FINANCIEROS</span>
          </h1>
          <p className="text-slate-400 text-[9px] sm:text-xs mt-0.5 uppercase tracking-widest font-medium">
            Configuración de tarifas base
          </p>
        </div>
        <button
          onClick={() => { setEditandoId(null); setNuevo({ nombre: "", porVehiculo: "No", m1: "", m2: "", m3: "" }); setShowModal(true); }}
          className="flex-shrink-0 bg-slate-900 text-white rounded-lg font-black tracking-widest hover:bg-black transition-all flex items-center gap-1.5 active:scale-95 shadow-lg shadow-slate-900/20
            px-3 py-2.5 text-[9px]
            sm:px-5 sm:py-3 sm:text-xs"
        >
          <Plus size={14} />
          <span className="hidden sm:inline">NUEVO CONCEPTO</span>
          <span className="sm:hidden">Nuevo</span>
        </button>
      </div>

      {/* ── DATOS DEL CONJUNTO (logo, nombre, NIT, etc.) ──────── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
          <Building2 size={15} className="text-slate-400" />
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Datos del Conjunto</span>
        </div>

        <div className="p-4 sm:p-6 flex flex-col sm:flex-row gap-6">
          {/* Logo */}
          <div className="flex flex-col items-center gap-3 flex-shrink-0">
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden relative">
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
                className="flex items-center gap-1.5 bg-slate-900 text-white text-[10px] font-black uppercase px-3 py-2 rounded-lg hover:bg-black transition-colors disabled:opacity-40"
              >
                <Upload size={12} /> {logoUrl === LOGO_GENERICO ? "Subir logo" : "Cambiar"}
              </button>
              {logoUrl !== LOGO_GENERICO && (
                <button
                  type="button" disabled={subiendoLogo || role === 'contador'}
                  onClick={eliminarLogo}
                  className="flex items-center gap-1.5 bg-rose-50 text-rose-500 text-[10px] font-black uppercase px-3 py-2 rounded-lg hover:bg-rose-100 transition-colors disabled:opacity-40"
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
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Nombre del Conjunto / Agrupación</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1"
                value={datosConjunto.nombre_conjunto}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, nombre_conjunto: e.target.value })}
                placeholder="Agrupación Residencial El Parque de las Flores PH"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">NIT</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1"
                value={datosConjunto.nit}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, nit: e.target.value })}
                placeholder="832.011.421-3"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Ciudad</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1"
                value={datosConjunto.ciudad}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, ciudad: e.target.value })}
                placeholder="Soacha, Cundinamarca"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Dirección</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1"
                value={datosConjunto.direccion}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, direccion: e.target.value })}
                placeholder="Diagonal 9 # 4B - 90, Soacha, Cundinamarca"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Teléfono</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1"
                value={datosConjunto.telefono}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, telefono: e.target.value })}
                placeholder="3XX XXX XXXX"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Correo de contacto</label>
              <input
                type="email"
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold text-sm mt-1"
                value={datosConjunto.email}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, email: e.target.value })}
                placeholder="administracion@conjunto.com"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Texto al pie de recibos (cuenta bancaria, indicaciones de pago, etc.)</label>
              <textarea
                rows={2}
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-medium text-sm mt-1 resize-none"
                value={datosConjunto.texto_pie_recibo}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, texto_pie_recibo: e.target.value })}
                placeholder="Favor realizar el pago mediante transferencia a la cuenta..."
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-3 pt-1">
              <button
                type="submit" disabled={guardandoDatos || role === 'contador'}
                className="flex items-center gap-2 bg-[var(--accent)] text-white font-black py-3 px-5 rounded-xl text-xs uppercase tracking-[0.1em] hover:opacity-90 active:scale-95 shadow-lg transition-all disabled:opacity-50"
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

      {/* ── APARIENCIA (color de acento) ─────────────────────── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden" style={{ ["--accent" as any]: colorAcento }}>
        <div className="p-3 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
          <Palette size={15} className="text-slate-400" />
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Apariencia</span>
          {guardandoColor && <Loader2 size={12} className="animate-spin text-slate-400" />}
        </div>
        <div className="p-4 sm:p-6 flex flex-col lg:flex-row gap-5 sm:gap-6">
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
                    className="relative aspect-square rounded-lg transition-all disabled:opacity-40 active:scale-90 hover:scale-110"
                    style={{
                      backgroundColor: c,
                      boxShadow: activo ? `0 0 0 2px #fff, 0 0 0 4px ${c}` : "0 0 0 1px rgba(0,0,0,0.05)",
                    }}
                  >
                    {activo && (
                      <CheckCircle2
                        size={13}
                        className="absolute inset-0 m-auto drop-shadow"
                        style={{ color: esColorClaro(c) ? "#0f172a" : "#ffffff" }}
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
                  className="absolute inset-0 w-8 h-8 rounded-lg cursor-pointer border-2 border-dashed border-slate-300 bg-white disabled:opacity-40"
                />
              </div>
              <input
                type="text" value={colorAcento} disabled={role === 'contador'}
                onChange={(e) => setColorAcento(e.target.value)}
                onBlur={(e) => /^#[0-9A-Fa-f]{6}$/.test(e.target.value) && actualizarColor(e.target.value)}
                className="w-24 bg-slate-50 border border-slate-100 px-2.5 py-1.5 rounded-lg font-bold text-xs uppercase tabular-nums outline-none focus:border-[var(--accent)] transition-colors"
              />
            </div>
          </div>
          {/* Vista previa */}
          <div className="w-full lg:w-56 flex-shrink-0 bg-[#09090b] rounded-xl p-3 flex flex-col gap-1.5 h-fit">
            <div className="flex items-center gap-2 px-2 py-1.5">
              <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: colorAcento }}>
                <Sparkles size={12} className="text-black" />
              </div>
              <span className="text-white text-[10px] font-black">ADMIN</span>
            </div>
            <div
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-black"
              style={{ backgroundColor: hexToRgba(colorAcento, 0.1), color: colorAcento }}
            >
              <LayoutGrid size={13} /> Resumen
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg text-[11px] font-semibold text-zinc-500">
              <Building2 size={13} /> Ingresos
            </div>
          </div>
        </div>
      </section>

      {/* ── FORMATO DE UNIDAD ────────────────────────────────── */}
      <section className="bg-white p-5 sm:p-6 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-8">
        <div className="flex-1 space-y-1">
          <h3 className="text-slate-900 font-bold flex items-center gap-2 text-sm sm:text-base">
            <Hash size={16} className="text-slate-400 flex-shrink-0" /> Formato de Unidad
          </h3>
          <p className="text-slate-400 text-[10px] sm:text-[11px] leading-relaxed uppercase tracking-wider font-medium">
            Cómo se muestra la torre + el apartamento en búsquedas, recibos y reportes.
          </p>
        </div>
        <div className="flex bg-slate-50 p-1.5 rounded-xl border border-slate-100 w-full sm:w-auto">
          {(["guion", "junto"] as FormatoUnidad[]).map(f => (
            <button
              key={f} type="button" disabled={role === 'contador'}
              onClick={() => actualizarFormatoUnidad(f)}
              className={`flex-1 sm:flex-none sm:w-40 py-3 px-3 rounded-lg transition-all text-center ${formatoUnidad === f ? "bg-white shadow-sm border border-slate-100" : "text-slate-400"
                }`}
            >
              <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                {f === "guion" ? "Con separador" : "Sin separador"}
              </p>
              <p className={`font-black text-sm tabular-nums ${formatoUnidad === f ? "text-slate-900" : "text-slate-400"}`}>
                {formatearUnidad("Torre 5", "101", f)}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* ── TORRES / BLOQUES Y APARTAMENTOS ──────────────────── */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-3 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <LayoutGrid size={15} className="text-slate-400" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Torres, Bloques y Apartamentos</span>
            {guardandoTorres && <Loader2 size={12} className="animate-spin text-slate-400" />}
          </div>
          <span className="text-[10px] font-bold text-slate-500">{Object.keys(torres).length} configuradas</span>
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {/* Agregar nueva torre/bloque */}
          <div className="flex gap-2">
            <input
              value={nuevaTorre} disabled={role === 'contador'}
              onChange={(e) => setNuevaTorre(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), agregarTorre())}
              placeholder="Ej: Torre 9, Bloque A, Casa..."
              className="flex-1 bg-slate-50 border border-slate-100 px-4 py-2.5 rounded-xl text-sm font-bold outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)]"
            />
            <button
              type="button" disabled={role === 'contador'}
              onClick={agregarTorre}
              className="flex items-center gap-1.5 bg-slate-900 text-white text-[11px] font-black uppercase px-4 py-2.5 rounded-xl hover:bg-black transition-colors disabled:opacity-40 flex-shrink-0"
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
                        className="flex-1 bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg font-black text-sm outline-none"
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
                            className="inline-flex items-center gap-1 bg-slate-100 text-slate-600 text-[11px] font-bold px-2 py-1 rounded-lg tabular-nums"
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
                          className="w-36 bg-slate-50 border border-slate-100 px-3 py-2 rounded-lg text-xs font-bold outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)]"
                        />
                        <button
                          type="button" disabled={role === 'contador'}
                          onClick={() => agregarApto(torre)}
                          className="flex items-center gap-1 bg-slate-100 text-slate-600 text-[10px] font-black uppercase px-3 py-2 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-40"
                        >
                          <Plus size={12} /> Añadir
                        </button>
                        <button
                          type="button" disabled={role === 'contador'}
                          onClick={() => setShowGenerador(showGenerador === torre ? null : torre)}
                          className="flex items-center gap-1 text-[10px] font-black uppercase px-3 py-2 rounded-lg transition-colors disabled:opacity-40" style={{ backgroundColor: hexToRgba(colorAcento, 0.1), color: colorAcento }}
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
                              className="w-24 bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-sm font-bold tabular-nums outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[9px] font-black uppercase text-slate-400 block mb-1">Aptos por piso</label>
                            <input
                              type="number" min={1} max={30} value={genPorPiso}
                              onChange={(e) => setGenPorPiso(e.target.value)}
                              className="w-24 bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-sm font-bold tabular-nums outline-none"
                            />
                          </div>
                          <p className="text-[10px] text-slate-500 font-medium flex-1 min-w-[140px]">
                            Genera códigos tipo <b className="tabular-nums">101, 102… 601, 602…</b> sin duplicar los que ya existen.
                          </p>
                          <button
                            type="button" onClick={() => generarAptosMasivo(torre)}
                            className="bg-[var(--accent)] text-white text-[10px] font-black uppercase px-4 py-2 rounded-lg hover:opacity-90 transition-colors"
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

      {/* ── CATÁLOGO ─────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="p-3 sm:p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Servicios y Cobranza</span>
          <span className="text-[10px] font-bold text-slate-500">{conceptos.length} Items configurados</span>
        </div>

        {/* ── MÓVIL: cards apiladas ── */}
        <div className="sm:hidden divide-y divide-slate-100">
          {conceptos.map(c => (
            <div key={c.id} className="p-4 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors">
              <div className="min-w-0 flex-1">
                {/* Nombre + badge */}
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <h4 className="font-black text-sm text-slate-800 uppercase leading-tight">{c.nombre}</h4>
                  <span className={`text-[8px] px-1.5 py-0.5 rounded font-black flex-shrink-0 ${c.cobro_por_vehiculo ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-400"}`}>
                    {c.cobro_por_vehiculo ? "X VEH." : "FIJO"}
                  </span>
                </div>

                {/* Tramos en fila */}
                <div className="flex gap-3">
                  <div className="text-center">
                    <p className="text-[7px] font-black uppercase mb-0.5" style={{ color: colorAcento }}>Con descuento · 1-10</p>
                    <p className="text-sm font-black tabular-nums" style={{ color: colorAcento }}>${Number(c.monto_1_10).toLocaleString()}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-[7px] font-black text-rose-500 uppercase mb-0.5">Sin descuento · 11-31</p>
                    <p className="text-sm font-black text-rose-500 tabular-nums">${Number(c.monto_11_20).toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {/* Botón editar */}
              <button
                onClick={() => abrirEditar(c)}
                className="p-2 text-slate-300 hover:text-[var(--accent)] rounded-lg transition-colors flex-shrink-0"
              >
                <Edit size={15} />
              </button>
            </div>
          ))}
        </div>

        {/* ── DESKTOP: tabla original ── */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-slate-400 text-[10px] font-bold uppercase border-b border-slate-100 bg-slate-50/20">
                <th className="px-6 py-4">Concepto</th>
                <th className="px-6 py-4">Modo Cobro</th>
                <th className="px-6 py-4 text-center">Con Descuento (1-10)</th>
                <th className="px-6 py-4 text-center">Sin Descuento (11-31)</th>
                <th className="px-6 py-4 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {conceptos.map(c => (
                <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 font-bold text-slate-700">{c.nombre}</td>
                  <td className="px-6 py-4">
                    <span className={`text-[9px] px-2 py-1 rounded font-black ${c.cobro_por_vehiculo ? "bg-blue-50 text-blue-600" : "bg-slate-100 text-slate-400"}`}>
                      {c.cobro_por_vehiculo ? "POR VEHÍCULO" : "VALOR FIJO"}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center font-black tabular-nums" style={{ color: colorAcento }}>${Number(c.monto_1_10).toLocaleString()}</td>
                  <td className="px-6 py-4 text-center font-black text-rose-500 tabular-nums">${Number(c.monto_11_20).toLocaleString()}</td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => abrirEditar(c)} className="p-2 text-slate-300 hover:text-[var(--accent)] transition-colors">
                      <Edit size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── TASA DE MORA ─────────────────────────────────────── */}
      <section className="bg-white p-5 sm:p-8 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-10">
        <div className="flex-1 space-y-1 sm:space-y-2">
          <h3 className="text-slate-900 font-bold flex items-center gap-2 text-sm sm:text-base">
            <Percent size={16} className="text-amber-500 flex-shrink-0" /> Interés por Mora
          </h3>
          <p className="text-slate-400 text-[10px] sm:text-[11px] leading-relaxed uppercase tracking-wider font-medium">
            Este porcentaje penaliza las deudas de meses anteriores sobre el saldo vencido actual.
          </p>
        </div>
        <div className="w-full sm:w-64 relative group">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 font-bold">%</span>
          <input
            type="number" step="0.1" value={tasaMora}
            onBlur={(e) => actualizarTasaMora(e.target.value)}
            onChange={(e) => setTasaMora(e.target.value)}
            className="w-full bg-slate-50 border-2 border-slate-100 p-4 rounded-xl font-black text-xl text-center outline-none focus:border-amber-400 focus:bg-white transition-all tabular-nums"
          />
        </div>
      </section>

      {/* ── MODAL ────────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 z-[110] animate-in fade-in duration-200">
          <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
            <form onSubmit={guardarConcepto} className="p-5 sm:p-8">

              <div className="flex justify-between items-center mb-6 sm:mb-10">
                <div>
                  <h3 className="text-slate-900 text-lg sm:text-xl font-bold tracking-tight">
                    {editandoId ? "Editar Configuración" : "Nuevo Servicio"}
                  </h3>
                  <p className="text-slate-400 text-[9px] mt-0.5 uppercase font-black tracking-wider">
                    Detalle de facturación mensual
                  </p>
                </div>
                <button type="button" onClick={() => setShowModal(false)} className="p-2 hover:bg-slate-50 rounded-lg text-slate-300 hover:text-rose-500 transition-colors">
                  <X size={20} />
                </button>
              </div>

              <div className="space-y-4 sm:space-y-5">
                <div>
                  <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Nombre Concepto</label>
                  <input
                    className="w-full bg-slate-50 border border-slate-100 p-3.5 sm:p-4 rounded-xl outline-none focus:ring-4 ring-[var(--accent)]/10 focus:border-[var(--accent)] font-bold uppercase text-sm mt-1"
                    value={nuevo.nombre}
                    onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })}
                    required placeholder="EJ: ADMINISTRACIÓN"
                  />
                </div>

                <div>
                  <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Modalidad de cobro</label>
                  <div className="flex bg-slate-50 p-1.5 rounded-xl border border-slate-100 mt-1">
                    {['No', 'Si'].map(opt => (
                      <button
                        key={opt} type="button"
                        onClick={() => setNuevo({ ...nuevo, porVehiculo: opt })}
                        className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${nuevo.porVehiculo === opt ? "bg-white text-slate-900 shadow-sm border border-slate-100" : "text-slate-400"}`}
                      >
                        {opt === 'No' ? 'VALOR FIJO' : 'X VEHÍCULO'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:gap-3">
                  {[
                    { t: 'Con Descuento (Día 1 - 10)', f: 'm1' },
                    { t: 'Sin Descuento (Día 11 - 31)', f: 'm2' },
                  ].map(item => (
                    <div key={item.f} className="space-y-1">
                      <label className="text-slate-400 text-[8px] font-black uppercase ml-1">{item.t}</label>
                      <input
                        type="number" inputMode="numeric"
                        className={`w-full bg-slate-50 p-3 sm:p-4 rounded-xl font-bold outline-none border border-slate-100 tabular-nums text-sm ${item.f === 'm1' ? 'focus:border-[var(--accent)]' : 'focus:border-rose-500'}`}
                        value={nuevo[item.f as keyof typeof nuevo]}
                        onChange={(e) => setNuevo({ ...nuevo, [item.f]: e.target.value })}
                        required
                      />
                    </div>
                  ))}
                </div>
                {/* Campo m3 oculto — se guarda igual a m2 para compatibilidad */}
                <input type="hidden" value={nuevo.m2} />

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
                    className="text-rose-400 text-[10px] font-black uppercase tracking-[0.2em] w-full text-center hover:text-rose-600 transition-colors py-3"
                  >
                    Eliminar Servicio definitivamente
                  </button>
                )}

                <div className="flex gap-2 sm:gap-3 pt-2">
                  <button
                    type="submit"
                    className="flex-1 bg-[var(--accent)] text-white font-black py-3.5 sm:py-4 rounded-xl text-xs uppercase tracking-[0.1em] hover:opacity-90 active:scale-95 shadow-lg transition-all"
                  >
                    Guardar Datos
                  </button>
                  <button
                    type="button" onClick={() => setShowModal(false)}
                    className="px-5 sm:px-6 bg-slate-50 text-slate-500 font-bold py-3.5 sm:py-4 rounded-xl text-xs uppercase"
                  >
                    Cerrar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}