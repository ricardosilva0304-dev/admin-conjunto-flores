"use client";
import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { Plus, Edit, X, Loader2, Percent, Settings, Image as ImageIcon, Trash2, Upload, Building2, Save, CheckCircle2 } from "lucide-react";
import { LOGO_GENERICO } from "@/lib/useConfigGlobal";

export default function Configuracion({ role }: { role?: string }) {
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
      }
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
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
      <Loader2 className="animate-spin text-slate-300" size={28} />
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-20 font-sans px-0">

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
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold text-sm mt-1"
                value={datosConjunto.nombre_conjunto}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, nombre_conjunto: e.target.value })}
                placeholder="Agrupación Residencial El Parque de las Flores PH"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">NIT</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold text-sm mt-1"
                value={datosConjunto.nit}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, nit: e.target.value })}
                placeholder="832.011.421-3"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Ciudad</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold text-sm mt-1"
                value={datosConjunto.ciudad}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, ciudad: e.target.value })}
                placeholder="Soacha, Cundinamarca"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Dirección</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold text-sm mt-1"
                value={datosConjunto.direccion}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, direccion: e.target.value })}
                placeholder="Diagonal 9 # 4B - 90, Soacha, Cundinamarca"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Teléfono</label>
              <input
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold text-sm mt-1"
                value={datosConjunto.telefono}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, telefono: e.target.value })}
                placeholder="3XX XXX XXXX"
              />
            </div>
            <div>
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Correo de contacto</label>
              <input
                type="email"
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold text-sm mt-1"
                value={datosConjunto.email}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, email: e.target.value })}
                placeholder="administracion@conjunto.com"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-slate-400 text-[9px] font-black uppercase tracking-[0.2em] ml-1">Texto al pie de recibos (cuenta bancaria, indicaciones de pago, etc.)</label>
              <textarea
                rows={2}
                className="w-full bg-slate-50 border border-slate-100 p-3 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-medium text-sm mt-1 resize-none"
                value={datosConjunto.texto_pie_recibo}
                onChange={(e) => setDatosConjunto({ ...datosConjunto, texto_pie_recibo: e.target.value })}
                placeholder="Favor realizar el pago mediante transferencia a la cuenta..."
              />
            </div>

            <div className="sm:col-span-2 flex items-center gap-3 pt-1">
              <button
                type="submit" disabled={guardandoDatos || role === 'contador'}
                className="flex items-center gap-2 bg-emerald-600 text-white font-black py-3 px-5 rounded-xl text-xs uppercase tracking-[0.1em] hover:bg-emerald-700 active:scale-95 shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
              >
                {guardandoDatos ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Guardar Datos
              </button>
              {guardadoOk && (
                <span className="flex items-center gap-1.5 text-emerald-600 text-[10px] font-black uppercase">
                  <CheckCircle2 size={14} /> Guardado
                </span>
              )}
            </div>
          </form>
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
                    <p className="text-[7px] font-black text-emerald-600 uppercase mb-0.5">Con descuento · 1-10</p>
                    <p className="text-sm font-black text-emerald-600 tabular-nums">${Number(c.monto_1_10).toLocaleString()}</p>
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
                className="p-2 text-slate-300 hover:text-emerald-500 hover:bg-emerald-50 rounded-lg transition-colors flex-shrink-0"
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
                  <td className="px-6 py-4 text-center font-black text-emerald-600 tabular-nums">${Number(c.monto_1_10).toLocaleString()}</td>
                  <td className="px-6 py-4 text-center font-black text-rose-500 tabular-nums">${Number(c.monto_11_20).toLocaleString()}</td>
                  <td className="px-6 py-4 text-right">
                    <button onClick={() => abrirEditar(c)} className="p-2 text-slate-300 hover:text-emerald-500 transition-colors">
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
                    className="w-full bg-slate-50 border border-slate-100 p-3.5 sm:p-4 rounded-xl outline-none focus:ring-4 ring-emerald-500/5 font-bold uppercase text-sm mt-1"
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
                    { t: 'Con Descuento (Día 1 - 10)', f: 'm1', c: 'emerald' },
                    { t: 'Sin Descuento (Día 11 - 31)', f: 'm2', c: 'rose' },
                  ].map(item => (
                    <div key={item.f} className="space-y-1">
                      <label className="text-slate-400 text-[8px] font-black uppercase ml-1">{item.t}</label>
                      <input
                        type="number" inputMode="numeric"
                        className={`w-full bg-slate-50 p-3 sm:p-4 rounded-xl font-bold outline-none border border-slate-100 tabular-nums text-sm focus:border-${item.c}-500`}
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
                    className="flex-1 bg-emerald-600 text-white font-black py-3.5 sm:py-4 rounded-xl text-xs uppercase tracking-[0.1em] hover:bg-emerald-700 active:scale-95 shadow-lg shadow-emerald-600/20 transition-all"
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