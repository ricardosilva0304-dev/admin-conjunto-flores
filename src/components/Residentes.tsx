"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import {
   UserPlus, Search, Phone,
   Trash2, Edit, X, Loader2,
   Users, AtSign, ChevronDown
} from "lucide-react";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { CargandoInline } from "@/components/ui/PantallaCarga";

// ── ICONOS SVG ────────────────────────────────────────────────────────────────

const CarIcon = ({ className, size = 20 }: { className?: string; size?: number }) => (
   <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
      <circle cx="7.5" cy="17.5" r="2.5" />
      <circle cx="16.5" cy="17.5" r="2.5" />
      <path d="M5 12h14" />
   </svg>
);

const MotoIcon = ({ className, size = 20 }: { className?: string; size?: number }) => (
   <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="7" cy="17" r="3" />
      <circle cx="17" cy="17" r="3" />
      <path d="M10 17h4" />
      <path d="M12 17V9c0-1.5.8-2.5 2-3 1-.4 2-.2 3 .5" />
      <path d="M7 14c-1-1.5-1-3.5 1-4.5L11 8l2 3h4" />
   </svg>
);

const BikeIcon = ({ className, size = 20 }: { className?: string; size?: number }) => (
   <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="5.5" cy="17.5" r="3.5" />
      <circle cx="18.5" cy="17.5" r="3.5" />
      <path d="M5.5 17.5L10 6h4" />
      <path d="M10 6l2.5 5.5" />
      <path d="M12.5 11.5L18.5 17.5" />
      <path d="M18.5 14V6.5" />
      <path d="M16 6.5h5" />
   </svg>
);

// ── BADGE VEHÍCULO ─────────────────────────────────────────────────────────────

const VehicleBadge = ({
   icon: Icon, count, label, activeColor, activeBg
}: {
   icon: React.FC<{ className?: string; size?: number }>;
   count: number;
   label: string;
   activeColor: string;
   activeBg: string;
}) => (
   <div className={`flex flex-col items-center gap-1 px-3 py-2 rounded-lg transition-all ${count > 0
         ? `${activeBg} border border-current/10`
         : "bg-slate-50 border border-slate-100 opacity-40"
      }`}>
      <Icon size={18} className={count > 0 ? activeColor : "text-slate-400"} />
      <span className={`text-[11px] font-black tabular-nums leading-none ${count > 0 ? activeColor : "text-slate-400"}`}>
         {count}
      </span>
      <span className={`text-[8px] font-bold uppercase tracking-wide leading-none ${count > 0 ? activeColor : "text-slate-400"}`}>
         {label}
      </span>
   </div>
);

// ── COMPONENTE PRINCIPAL ───────────────────────────────────────────────────────

export default function Residentes({ role }: { role?: string }) {
   const { config } = useConfigGlobal();
   const ESTRUCTURA_TORRES = config.estructuraTorres;
   const ORDEN_TORRES = Object.keys(ESTRUCTURA_TORRES);
   const [residentes, setResidentes] = useState<any[]>([]);
   const [loading, setLoading] = useState(true);
   const [guardando, setGuardando] = useState(false);
   const [busqueda, setBusqueda] = useState("");
   const [filtroTorre, setFiltroTorre] = useState("TODAS");
   const [showModal, setShowModal] = useState(false);
   const [editandoId, setEditandoId] = useState<number | null>(null);

   const [form, setForm] = useState({
      nombre: "", celular: "", email: "", torre: "", apto: "",
      carros: 0, motos: 0, bicis: 0
   });

   useEffect(() => {
      cargarResidentes();
      const canal = supabase.channel("residentes-rt")
         .on("postgres_changes", { event: "*", schema: "public", table: "residentes" }, cargarResidentes)
         .subscribe();
      return () => { supabase.removeChannel(canal); };
   }, []);

   async function cargarResidentes() {
      setLoading(true);
      const { data } = await supabase.from("residentes").select("*")
         .order("torre", { ascending: true }).order("apartamento", { ascending: true });
      if (data) setResidentes(data);
      setLoading(false);
   }

   async function manejarGuardar(e: React.FormEvent) {
      e.preventDefault();
      if (role === "contador") return alert("No tienes permiso para modificar residentes.");
      if (!form.nombre || !form.torre || !form.apto) return alert("Llena los datos obligatorios");
      if (!editandoId) {
         const existe = residentes.find(r => r.torre === form.torre && r.apartamento === form.apto);
         if (existe) return alert(`⚠️ La unidad ${form.torre} - ${form.apto} ya está registrada a nombre de ${existe.nombre}.`);
      }
      setGuardando(true);
      const payload = {
         nombre: form.nombre.trim().toUpperCase(), celular: form.celular,
         email: form.email.trim().toLowerCase(), torre: form.torre,
         apartamento: form.apto, carros: Number(form.carros) || 0,
         motos: Number(form.motos) || 0, bicis: Number(form.bicis) || 0
      };
      const action = editandoId
         ? supabase.from("residentes").update(payload).eq("id", editandoId)
         : supabase.from("residentes").insert([payload]);
      const { error } = await action;
      if (!error) {
         setShowModal(false);
         cargarResidentes();
         setForm({ nombre: "", celular: "", email: "", torre: "", apto: "", carros: 0, motos: 0, bicis: 0 });
      } else alert("Error al guardar: " + error.message);
      setGuardando(false);
   }

   const residentesFiltrados = residentes.filter(r => {
      const term = busqueda.toLowerCase().trim();
      if (filtroTorre !== "TODAS" && r.torre !== filtroTorre) return false;
      if (!term) return true;
      if (term.includes("-") || /^\d{4,}$/.test(term)) {
         const [tPart, aPart] = term.includes("-") ? term.split("-") : [term[0], term.slice(1)];
         return r.torre.includes(tPart) && r.apartamento.startsWith(aPart);
      }
      return r.nombre.toLowerCase().includes(term) || r.apartamento.includes(term);
   });

   // Torres en el orden correcto: 5,6,7,8,1 — solo las que tienen resultados
   const torresPresentes = ORDEN_TORRES.filter(t =>
      residentesFiltrados.some(r => r.torre === t)
   );

   const totalCarros = residentes.reduce((a, r) => a + (r.carros || 0), 0);
   const totalMotos = residentes.reduce((a, r) => a + (r.motos || 0), 0);
   const totalBicis = residentes.reduce((a, r) => a + (r.bicis || 0), 0);

   if (loading) return (
      <div className="flex h-64 items-center justify-center">
         <CargandoInline acento={config.colorAcento} mensaje="Cargando residentes" />
      </div>
   );

   return (
      <div className="max-w-6xl mx-auto space-y-4 pb-24 font-sans px-0" style={{ ["--accent" as any]: config.colorAcento }}>

         {/* ── CABECERA ──────────────────────────────────────────────────────────── */}
         <div className="bg-white rounded-lg border border-slate-200 shadow-sm px-4 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
               <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm" style={{ backgroundColor: config.colorAcento, boxShadow: `0 2px 8px -2px ${config.colorAcento}66` }}>
                     <Users size={17} className="text-white" />
                  </div>
                  <h1 className="font-black text-slate-900 text-lg sm:text-xl tracking-tight uppercase leading-none">
                     Directorio de Residentes
                  </h1>
               </div>
               {/* Stats */}
               <div className="mt-3 flex flex-wrap items-center gap-2 sm:gap-3">
                  <span className="text-[11px] font-semibold text-slate-500">
                     {residentes.length} residentes
                  </span>
                  <div className="h-3.5 w-px bg-slate-200" />
                  <div className="flex items-center gap-2">
                     <span className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                        <CarIcon size={13} className="text-emerald-500" /> {totalCarros} carros
                     </span>
                     <span className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                        <MotoIcon size={13} className="text-amber-500" /> {totalMotos} motos
                     </span>
                     <span className="flex items-center gap-1 text-[11px] font-bold text-slate-600">
                        <BikeIcon size={13} className="text-blue-500" /> {totalBicis} bicicletas
                     </span>
                  </div>
               </div>
            </div>

            <button
               onClick={() => {
                  setEditandoId(null);
                  setForm({ nombre: "", celular: "", email: "", torre: "", apto: "", carros: 0, motos: 0, bicis: 0 });
                  setShowModal(true);
               }}
               className="flex-shrink-0 flex items-center gap-2 hover:opacity-90 active:scale-95 text-white rounded-lg font-bold transition-all shadow-md px-3 py-2.5 text-[10px] sm:px-5 sm:py-3 sm:text-xs"
               style={{ backgroundColor: config.colorAcento, boxShadow: `0 4px 12px -3px ${config.colorAcento}66` }}
            >
               <UserPlus size={15} />
               <span className="hidden sm:inline tracking-wide uppercase">Registrar Nuevo</span>
               <span className="sm:hidden font-black">+</span>
            </button>
         </div>

         {/* ── FILTROS ───────────────────────────────────────────────────────────── */}
         <div className="bg-white rounded-lg border border-slate-200 shadow-sm p-3 sm:p-4 space-y-3">
            <div className="relative">
               <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={15} />
               <input
                  placeholder="Buscar por nombre o apartamento (ej: 5-101)…"
                  value={busqueda}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-10 pr-4 py-2.5 sm:py-3
              text-sm font-medium text-slate-800 placeholder:text-slate-400
              focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                  onChange={(e) => setBusqueda(e.target.value)}
               />
            </div>

            {/* Tabs de torres */}
            <div className="flex gap-1 bg-slate-100 rounded-lg p-1">
               {[
                  { key: "TODAS", label: "Todas" },
                  { key: "Torre 5", label: "T-5" },
                  { key: "Torre 6", label: "T-6" },
                  { key: "Torre 7", label: "T-7" },
                  { key: "Torre 8", label: "T-8" },
                  { key: "Torre 1", label: "T-1" },
               ].map(({ key, label }) => (
                  <button
                     key={key}
                     onClick={() => setFiltroTorre(key)}
                     className={`flex-1 py-2 rounded-lg text-[10px] sm:text-[11px] font-black tracking-wide transition-all ${filtroTorre === key
                           ? "text-white shadow-sm"
                           : "text-slate-500 hover:text-slate-800 hover:bg-white"
                        }`}
                     style={filtroTorre === key ? { backgroundColor: config.colorAcento } : undefined}
                  >
                     {label}
                  </button>
               ))}
            </div>

            {(busqueda || filtroTorre !== "TODAS") && (
               <p className="text-[11px] text-slate-500 font-semibold px-1">
                  {residentesFiltrados.length} resultado{residentesFiltrados.length !== 1 ? "s" : ""}
               </p>
            )}
         </div>

         {/* ── LISTADO POR TORRE ─────────────────────────────────────────────────── */}
         <div className="space-y-8">
            {torresPresentes.map(torre => {
               const residsTorre = residentesFiltrados.filter(r => r.torre === torre);
               const esTorre1 = torre === "Torre 1";
               const torreLabel = torre.replace("Torre ", "Torre ");
               const torreShort = torre.replace("Torre ", "T-");

               return (
                  <div key={torre}>
                     {/* Header de torre */}
                     <div className="flex items-center gap-3 mb-3 sm:mb-4">
                        <div className="flex items-center gap-2">
                           <div className="w-1.5 h-5 rounded-full" style={{ backgroundColor: config.colorAcento }} />
                           <span className="text-[11px] font-black text-slate-700 uppercase tracking-widest">
                              {torreLabel}
                           </span>
                        </div>
                        <div className="h-px flex-1 bg-slate-100" />
                        <span className="text-[10px] text-slate-500 font-bold bg-slate-100 px-2.5 py-1 rounded-lg flex-shrink-0">
                           {residsTorre.length} {residsTorre.length === 1 ? "apto" : "aptos"}
                        </span>
                     </div>

                     {/* Grid de tarjetas */}
                     <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                        {residsTorre.map(res => (
                           <div
                              key={res.id}
                              className="group bg-white border border-slate-200 rounded-lg overflow-hidden
                      hover:border-[var(--accent)]/30 hover:shadow-md
                      transition-all duration-200"
                           >
                              {/* Franja top con número de apto */}
                              <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-100 group-hover:bg-[var(--accent)]/[0.06] group-hover:border-[var(--accent)]/20 transition-colors">
                                 <div className="flex items-center gap-2.5">
                                    <span className="bg-white border border-slate-200 group-hover:border-[var(--accent)]/30 group-hover:bg-[var(--accent)]/10 text-slate-700 group-hover:text-[var(--accent)] font-black text-xs px-2.5 py-1 rounded-lg transition-colors shadow-sm">
                                       {res.apartamento}
                                    </span>
                                    <p className="font-black text-slate-800 text-sm leading-snug uppercase tracking-tight">
                                       {res.nombre}
                                    </p>
                                 </div>
                                 {/* Acciones */}
                                 <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2">
                                    <button
                                       title="Editar"
                                       onClick={() => {
                                          setEditandoId(res.id);
                                          setForm({
                                             nombre: res.nombre, celular: res.celular || "",
                                             email: res.email || "", torre: res.torre,
                                             apto: res.apartamento, carros: res.carros || 0,
                                             motos: res.motos || 0, bicis: res.bicis || 0
                                          });
                                          setShowModal(true);
                                       }}
                                       className="p-1.5 rounded-lg text-slate-400 hover:text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors"
                                    >
                                       <Edit size={13} />
                                    </button>
                                    <button
                                       title="Eliminar"
                                       onClick={async () => {
                                          if (role === "contador") return alert("No tienes permiso para eliminar residentes.");
                                          if (confirm("¿Eliminar este residente?")) {
                                             await supabase.from("residentes").delete().eq("id", res.id);
                                             cargarResidentes();
                                          }
                                       }}
                                       className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                                    >
                                       <Trash2 size={13} />
                                    </button>
                                 </div>
                              </div>

                              {/* Cuerpo de la tarjeta */}
                              <div className="px-4 py-3 space-y-2">
                                 {/* Contacto */}
                                 <div className="flex flex-wrap gap-x-4 gap-y-1">
                                    {res.celular && (
                                       <span className="flex items-center gap-1.5 text-[11px] text-slate-600 font-semibold">
                                          <Phone size={10} className="text-slate-400 flex-shrink-0" />
                                          {res.celular}
                                       </span>
                                    )}
                                    {res.email && (
                                       <span className="flex items-center gap-1.5 text-[11px] text-slate-600 font-medium break-all">
                                          <AtSign size={10} className="text-slate-400 flex-shrink-0" />
                                          {res.email}
                                       </span>
                                    )}
                                 </div>

                                 {/* Vehículos — solo torres distintas de Torre 1 */}
                                 {!esTorre1 && (
                                    <div className="flex items-center gap-2 pt-1">
                                       <VehicleBadge
                                          icon={CarIcon} count={res.carros || 0}
                                          label="Carros" activeColor="text-emerald-600" activeBg="bg-emerald-50"
                                       />
                                       <VehicleBadge
                                          icon={MotoIcon} count={res.motos || 0}
                                          label="Motos" activeColor="text-amber-600" activeBg="bg-amber-50"
                                       />
                                       <VehicleBadge
                                          icon={BikeIcon} count={res.bicis || 0}
                                          label="Bicis" activeColor="text-blue-600" activeBg="bg-blue-50"
                                       />
                                    </div>
                                 )}
                              </div>
                           </div>
                        ))}
                     </div>
                  </div>
               );
            })}
         </div>

         {/* Estado vacío */}
         {residentesFiltrados.length === 0 && !loading && (
            <div className="text-center py-20 border-2 border-dashed border-slate-200 rounded-lg bg-slate-50">
               <Users size={36} className="mx-auto mb-3 text-slate-300" />
               <p className="text-sm font-bold text-slate-500">No se encontraron residentes</p>
            </div>
         )}

         {/* ── MODAL ─────────────────────────────────────────────────────────────── */}
         {showModal && (
            <div
               className="fixed inset-0 bg-[#111114]/50 backdrop-blur-sm z-[150] flex flex-col items-center justify-end sm:justify-center p-0 sm:p-6"
               onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}
            >
               <div className="bg-white w-full sm:max-w-lg rounded-t-lg sm:rounded-lg shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
                  <form onSubmit={manejarGuardar}>

                     {/* Header modal */}
                     <div className="px-5 pt-5 pb-4 sm:px-6 sm:pt-6 flex justify-between items-center border-b border-slate-100">
                        <div>
                           <h3 className="font-black text-slate-900 text-base uppercase tracking-tight">
                              {editandoId ? "Editar Residente" : "Nuevo Residente"}
                           </h3>
                           <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                              {editandoId ? "Actualiza los datos del residente" : "Completa los datos para registrar"}
                           </p>
                        </div>
                        <button type="button" onClick={() => setShowModal(false)}
                           className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
                           <X size={18} />
                        </button>
                     </div>

                     {/* Cuerpo modal */}
                     <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-4 overflow-y-auto max-h-[70vh] sm:max-h-none">

                        {/* Nombre */}
                        <div className="space-y-1.5">
                           <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Nombre Completo *</label>
                           <input
                              className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-semibold uppercase text-slate-800 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                              value={form.nombre}
                              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                              placeholder="Nombre completo" required
                           />
                        </div>

                        {/* Celular + Email */}
                        <div className="grid grid-cols-2 gap-3">
                           {[
                              { label: "Celular", key: "celular", type: "tel", placeholder: "312 000 0000" },
                              { label: "Email", key: "email", type: "email", placeholder: "correo@ejemplo.com" },
                           ].map(({ label, key, type, placeholder }) => (
                              <div key={key} className="space-y-1.5">
                                 <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">{label}</label>
                                 <input
                                    type={type}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                                    value={form[key as keyof typeof form] as string}
                                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                                    placeholder={placeholder}
                                 />
                              </div>
                           ))}
                        </div>

                        {/* Torre + Apto */}
                        <div className="grid grid-cols-2 gap-3">
                           <div className="space-y-1.5">
                              <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Torre *</label>
                              <div className="relative">
                                 <select
                                    className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                                    value={form.torre}
                                    onChange={(e) => setForm({ ...form, torre: e.target.value, apto: "" })}
                                    required
                                 >
                                    <option value="">Seleccionar…</option>
                                    {Object.keys(ESTRUCTURA_TORRES).map(t => <option key={t} value={t}>{t}</option>)}
                                 </select>
                                 <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                              </div>
                           </div>
                           <div className="space-y-1.5">
                              <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Apartamento *</label>
                              <div className="relative">
                                 <select
                                    className="w-full appearance-none bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-sm font-semibold text-slate-800 disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent transition-all"
                                    value={form.apto}
                                    onChange={(e) => setForm({ ...form, apto: e.target.value })}
                                    disabled={!form.torre} required
                                 >
                                    <option value="">Elegir apto…</option>
                                    {form.torre && (ESTRUCTURA_TORRES[form.torre] || []).map((a: any) => (
                                       <option key={a} value={a}>{a}</option>
                                    ))}
                                 </select>
                                 <ChevronDown size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                              </div>
                           </div>
                        </div>

                        {/* Vehículos — solo si no es Torre 1 */}
                        {form.torre !== "Torre 1" && (
                           <div className="space-y-2">
                              <label className="text-[10px] font-black text-slate-600 uppercase tracking-wider">Vehículos</label>
                              <div className="grid grid-cols-3 gap-2">
                                 {[
                                    { key: "carros", label: "Carros", Icon: CarIcon, color: "text-emerald-500" },
                                    { key: "motos", label: "Motos", Icon: MotoIcon, color: "text-amber-500" },
                                    { key: "bicis", label: "Bicis", Icon: BikeIcon, color: "text-blue-500" },
                                 ].map(({ key, label, Icon, color }) => (
                                    <div key={key} className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-col items-center gap-2">
                                       <Icon size={18} className={color} />
                                       <p className="text-[9px] font-black text-slate-500 uppercase">{label}</p>
                                       <input
                                          type="number" inputMode="numeric" min={0} max={9}
                                          className="w-14 text-center bg-white border border-slate-200 rounded-lg py-1.5 font-black text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:border-transparent"
                                          value={form[key as keyof typeof form]}
                                          onChange={(e) => setForm({ ...form, [key]: parseInt(e.target.value) || 0 })}
                                       />
                                    </div>
                                 ))}
                              </div>
                           </div>
                        )}
                     </div>

                     {/* Footer modal */}
                     <div className="px-5 pb-5 pt-3 sm:px-6 sm:pb-6 flex gap-2.5 border-t border-slate-100">
                        <button
                           type="submit" disabled={guardando}
                           className="flex-1 flex items-center justify-center gap-2 hover:opacity-90 text-white font-bold py-3 rounded-lg text-xs uppercase tracking-wide transition-all shadow-md active:scale-95 disabled:opacity-60"
                           style={{ backgroundColor: config.colorAcento }}
                        >
                           {guardando
                              ? <Loader2 className="animate-spin" size={16} />
                              : editandoId ? "Actualizar" : "Guardar Residente"
                           }
                        </button>
                        <button
                           type="button" onClick={() => setShowModal(false)}
                           className="px-5 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold py-3 rounded-lg text-xs uppercase tracking-wide transition-colors"
                        >
                           Cancelar
                        </button>
                     </div>
                  </form>
               </div>
            </div>
         )}
      </div>
   );
}