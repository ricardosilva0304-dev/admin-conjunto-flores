"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, ChevronUp, ChevronDown, Check, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { hexToRgba } from "@/lib/utils";
import {
    PRESETS, TIPOS_COL, MAX_COLUMNAS, COL_NOMBRE, leerCfg, leerVals, podarVals, torresActivas, aptosDeTorre,
    totalColumna, textoTotal, hayTotales, claveApto, claveNombre, nombresPorUnidad, numeroTorre, miles, soloDigitos,
    type CfgListado, type ColListado, type TipoCol, type ValsListado, type ResidenteLista,
} from "@/lib/listadoPropietarios";

// ─────────────────────────────────────────────────────────────────────────────
// Formulario del "Listado por Torre y Apartamento": tipo rápido, título, columnas,
// opciones, torres y (si se quiere) los datos escritos de cada apartamento.
// Guarda todo en `datos.cfg` y `datos.vals` (texto JSON), igual que el resto de plantillas.
// ─────────────────────────────────────────────────────────────────────────────

type Datos = Record<string, string>;

const inputCls = "w-full h-11 bg-slate-50 border border-slate-200 rounded-xl px-3 text-sm font-bold text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal";
const inputChico = "w-full h-10 bg-slate-50 border border-slate-200 rounded-lg px-2.5 text-[13px] font-semibold text-slate-800 outline-none focus:bg-white focus:border-[var(--accent)] focus:ring-4 transition-all placeholder:text-slate-400 placeholder:font-normal";
const ringStyle = (acento: string) => ({ ["--tw-ring-color" as string]: hexToRgba(acento, 0.18) });

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
    return (
        <div className="space-y-2">
            <div>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{titulo}</p>
                {ayuda && <p className="text-[10.5px] text-slate-400 font-medium mt-0.5">{ayuda}</p>}
            </div>
            {children}
        </div>
    );
}

function Interruptor({ activo, onChange, titulo, detalle, acento, txtAcento }: {
    activo: boolean; onChange: (v: boolean) => void; titulo: string; detalle?: string; acento: string; txtAcento: string;
}) {
    return (
        <button type="button" role="switch" aria-checked={activo} onClick={() => onChange(!activo)}
            className="w-full flex items-center gap-3 text-left rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 active:scale-[0.99] transition-transform">
            <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-black text-slate-800 leading-tight">{titulo}</span>
                {detalle && <span className="block text-[10.5px] font-medium text-slate-400 mt-0.5 leading-snug">{detalle}</span>}
            </span>
            <span className="shrink-0 w-11 h-6 rounded-full relative transition-colors" style={{ backgroundColor: activo ? acento : "#cbd5e1" }}>
                <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all flex items-center justify-center"
                    style={{ left: activo ? "22px" : "2px", color: txtAcento }}>
                    {activo && <Check size={12} strokeWidth={3.5} />}
                </span>
            </span>
        </button>
    );
}

export default function EditorListado({ datos, setDatos, estructura, acento, txtAcento }: {
    datos: Datos; setDatos: React.Dispatch<React.SetStateAction<Datos>>;
    estructura: Record<string, string[]>; acento: string; txtAcento: string;
}) {
    const cfg = useMemo(() => leerCfg(datos.cfg), [datos.cfg]);
    const [vals, setVals] = useState<ValsListado>(() => leerVals(datos.vals));
    const [residentes, setResidentes] = useState<ResidenteLista[]>([]);
    const [abierto, setAbierto] = useState(false);
    const [torreTab, setTorreTab] = useState("");

    useEffect(() => {
        let vivo = true;
        supabase.from("residentes").select("torre, apartamento, nombre").then(({ data }) => {
            if (vivo && data) setResidentes(data as ResidenteLista[]);
        });
        return () => { vivo = false; };
    }, []);

    const nombres = useMemo(() => nombresPorUnidad(residentes), [residentes]);
    const torres = useMemo(() => torresActivas(estructura, cfg), [estructura, cfg]);
    const todasLasTorres = useMemo(() => Object.keys(estructura || {}).sort((a, b) => a.localeCompare(b, "es", { numeric: true })), [estructura]);
    const torreActual = torres.includes(torreTab) ? torreTab : torres[0] || "";
    const editables = cfg.cols.filter((c) => c.tipo !== "firma");

    // ── Guardado en `datos` ──
    const guardarCfg = (next: CfgListado, valsNuevas: ValsListado = vals) => {
        const limpias = podarVals(valsNuevas, next);
        setVals(limpias);
        setDatos((p) => ({ ...p, cfg: JSON.stringify(next), vals: JSON.stringify(limpias) }));
    };
    const cambiarCfg = (parche: Partial<CfgListado>) => guardarCfg({ ...cfg, preset: "personalizado", ...parche });
    const cambiarCol = (id: string, parche: Partial<ColListado>) =>
        cambiarCfg({ cols: cfg.cols.map((c) => (c.id === id ? { ...c, ...parche } : c)) });

    const ponerValor = (clave: string, colId: string, valor: string) => {
        const next: ValsListado = { ...vals, [clave]: { ...(vals[clave] || {}), [colId]: valor } };
        setVals(next);
        setDatos((p) => ({ ...p, vals: JSON.stringify(podarVals(next, cfg)) }));
    };

    const aplicarPreset = (id: string) => {
        const preset = PRESETS.find((p) => p.id === id);
        if (!preset) return;
        if (Object.keys(podarVals(vals, cfg)).length > 0 && !window.confirm("Al cambiar el tipo de listado se borran los datos que ya escribiste en las columnas. ¿Continuar?")) return;
        const previo = PRESETS.find((p) => p.id === cfg.preset)?.titulo;
        const next = { ...preset.cfg(), torres: cfg.torres };
        setVals({});
        setDatos((p) => ({
            ...p, cfg: JSON.stringify(next), vals: "{}",
            titulo: !p.titulo || p.titulo === previo ? preset.titulo : p.titulo,
        }));
    };

    // ── Columnas ──
    const agregarColumna = () => {
        if (cfg.cols.length >= MAX_COLUMNAS) return;
        const usados = new Set(cfg.cols.map((c) => c.id));
        let n = cfg.cols.length + 1;
        while (usados.has(`c${n}`)) n++;
        cambiarCfg({ cols: [...cfg.cols, { id: `c${n}`, nombre: "", tipo: "texto", suma: false }] });
    };
    const quitarColumna = (id: string) => cambiarCfg({ cols: cfg.cols.filter((c) => c.id !== id) });
    const moverColumna = (i: number, dir: -1 | 1) => {
        const j = i + dir;
        if (j < 0 || j >= cfg.cols.length) return;
        const cols = [...cfg.cols];
        [cols[i], cols[j]] = [cols[j], cols[i]];
        cambiarCfg({ cols });
    };
    const cambiarTipo = (c: ColListado, tipo: TipoCol) =>
        cambiarCol(c.id, { tipo, suma: tipo === "numero" || tipo === "dinero" || tipo === "casilla" ? c.suma || c.tipo === "texto" || c.tipo === "firma" : false });

    // ── Torres ──
    const alternarTorre = (t: string) => {
        const actuales = torres;
        const next = actuales.includes(t) ? actuales.filter((x) => x !== t) : [...actuales, t];
        if (next.length === 0) return;
        cambiarCfg({ torres: next.sort((a, b) => a.localeCompare(b, "es", { numeric: true })) });
    };

    const chip = (activo: boolean): React.CSSProperties =>
        activo ? { backgroundColor: acento, color: txtAcento, borderColor: acento } : { backgroundColor: "#fff", color: "#475569", borderColor: "#e2e8f0" };

    const lineas: (1 | 2)[] = cfg.dosLineas ? [1, 2] : [1];
    const mostrarDatos = editables.length > 0 || (cfg.dosLineas && cfg.nombre);

    return (
        <div className="space-y-5">
            {/* Título */}
            <Seccion titulo="Título del listado">
                <input type="text" value={datos.titulo || ""} placeholder="Ej: LISTADO DE PROPIETARIOS – ASAMBLEA GENERAL 2026"
                    onChange={(e) => setDatos((p) => ({ ...p, titulo: e.target.value.toUpperCase() }))}
                    className={`${inputCls} uppercase placeholder:normal-case`} style={ringStyle(acento)} />
            </Seccion>

            {/* Tipos rápidos */}
            <Seccion titulo="Tipo de listado" ayuda="Elige uno y se arman las columnas; después puedes cambiarlas a tu gusto.">
                <div className="flex flex-wrap gap-2">
                    {PRESETS.map((p) => (
                        <button key={p.id} type="button" title={p.descripcion} onClick={() => aplicarPreset(p.id)}
                            className="h-10 px-3.5 rounded-xl text-[11.5px] font-black border transition-all active:scale-95" style={chip(cfg.preset === p.id)}>
                            {p.label}
                        </button>
                    ))}
                </div>
                {cfg.preset !== "personalizado" && (
                    <p className="text-[10.5px] text-slate-400 font-medium">{PRESETS.find((p) => p.id === cfg.preset)?.descripcion}</p>
                )}
            </Seccion>

            {/* Columnas */}
            <Seccion titulo="Columnas" ayuda="Siempre salen Torre - Apto y, si lo dejas activo, el nombre. Aquí van las demás.">
                <div className="space-y-2">
                    {cfg.cols.length === 0 && (
                        <p className="text-[11px] text-slate-400 font-medium italic rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center">
                            Sin columnas adicionales: el listado muestra solo torre, apartamento y nombre.
                        </p>
                    )}
                    {cfg.cols.map((c, i) => (
                        <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                            <div className="flex items-center gap-2">
                                <input type="text" value={c.nombre} maxLength={40} placeholder="Nombre de la columna"
                                    onChange={(e) => cambiarCol(c.id, { nombre: e.target.value })}
                                    className={inputChico} style={ringStyle(acento)} />
                                <div className="flex shrink-0">
                                    <button type="button" aria-label="Subir" disabled={i === 0} onClick={() => moverColumna(i, -1)}
                                        className="h-10 w-9 flex items-center justify-center text-slate-500 disabled:opacity-25 active:scale-90"><ChevronUp size={17} /></button>
                                    <button type="button" aria-label="Bajar" disabled={i === cfg.cols.length - 1} onClick={() => moverColumna(i, 1)}
                                        className="h-10 w-9 flex items-center justify-center text-slate-500 disabled:opacity-25 active:scale-90"><ChevronDown size={17} /></button>
                                    <button type="button" aria-label="Quitar columna" onClick={() => quitarColumna(c.id)}
                                        className="h-10 w-9 flex items-center justify-center text-rose-500 active:scale-90"><Trash2 size={16} /></button>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                                {TIPOS_COL.map((t) => (
                                    <button key={t.id} type="button" onClick={() => cambiarTipo(c, t.id)}
                                        className="h-8 px-2.5 rounded-lg text-[10.5px] font-black border transition-all active:scale-95" style={chip(c.tipo === t.id)}>
                                        {t.label}
                                    </button>
                                ))}
                                {(c.tipo === "numero" || c.tipo === "dinero" || c.tipo === "casilla") && (
                                    <button type="button" onClick={() => cambiarCol(c.id, { suma: !c.suma })}
                                        className="h-8 px-2.5 rounded-lg text-[10.5px] font-black border transition-all active:scale-95 ml-auto" style={chip(c.suma)}>
                                        {c.suma ? "✓ " : ""}{c.tipo === "casilla" ? "Contar marcadas" : "Sumar total"}
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                    {cfg.cols.length < MAX_COLUMNAS && (
                        <button type="button" onClick={agregarColumna}
                            className="w-full h-11 rounded-xl border border-dashed border-slate-300 text-slate-500 hover:bg-slate-50 text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-[0.99]">
                            <Plus size={15} /> Agregar columna
                        </button>
                    )}
                    {cfg.cols.length >= MAX_COLUMNAS && (
                        <p className="text-[10.5px] text-slate-400 font-medium text-center">Máximo {MAX_COLUMNAS} columnas para que todo se lea bien al imprimir.</p>
                    )}
                </div>
            </Seccion>

            {/* Opciones */}
            <Seccion titulo="Opciones">
                <div className="space-y-2">
                    <Interruptor activo={cfg.nombre} onChange={(v) => cambiarCfg({ nombre: v })} acento={acento} txtAcento={txtAcento}
                        titulo="Mostrar el nombre del propietario" detalle="Sale del registro de residentes" />
                    <Interruptor activo={cfg.dosLineas} onChange={(v) => cambiarCfg({ dosLineas: v })} acento={acento} txtAcento={txtAcento}
                        titulo="Dos líneas por apartamento" detalle="Una para el propietario y otra para el arrendatario (el listado ocupa más hojas)" />
                    <Interruptor activo={cfg.firmas} onChange={(v) => cambiarCfg({ firmas: v })} acento={acento} txtAcento={txtAcento}
                        titulo="Firma del administrador y del contador" detalle="Los campos aparecen al pie de cada hoja" />
                </div>
            </Seccion>

            {/* Torres */}
            <Seccion titulo="Torres a incluir" ayuda="Cada torre sale en su propia hoja.">
                <div className="flex flex-wrap gap-2">
                    {todasLasTorres.map((t) => (
                        <button key={t} type="button" onClick={() => alternarTorre(t)}
                            className="h-10 px-3.5 rounded-xl text-[11.5px] font-black border transition-all active:scale-95" style={chip(torres.includes(t))}>
                            {t}
                        </button>
                    ))}
                </div>
            </Seccion>

            {/* Datos escritos */}
            {mostrarDatos && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                    <button type="button" onClick={() => setAbierto((v) => !v)}
                        className="w-full flex items-center gap-3 px-4 py-3.5 bg-slate-50 text-left active:bg-slate-100">
                        <span className="min-w-0 flex-1">
                            <span className="block text-[12.5px] font-black text-slate-800">Escribir datos ahora <span className="text-slate-400 font-bold">(opcional)</span></span>
                            <span className="block text-[10.5px] font-medium text-slate-400 mt-0.5">Llena cantidades, nombres o casillas apartamento por apartamento, o déjalo en blanco para llenarlo a mano en papel.</span>
                        </span>
                        <ChevronRight size={18} className={`text-slate-400 shrink-0 transition-transform ${abierto ? "rotate-90" : ""}`} />
                    </button>

                    {abierto && (
                        <div className="p-3 sm:p-4 space-y-3 bg-white">
                            <div className="flex flex-wrap gap-2">
                                {torres.map((t) => (
                                    <button key={t} type="button" onClick={() => setTorreTab(t)}
                                        className="h-9 px-3.5 rounded-lg text-[11px] font-black border transition-all active:scale-95" style={chip(t === torreActual)}>
                                        {t}
                                    </button>
                                ))}
                            </div>

                            {hayTotales(cfg) && torreActual && (
                                <p className="text-[11px] font-black text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                                    Total {torreActual}:{" "}
                                    {cfg.cols.filter((c) => c.suma && c.tipo !== "texto" && c.tipo !== "firma").map((c, i) => (
                                        <span key={c.id}>{i > 0 && " · "}{c.nombre || "Columna"} {textoTotal(c, totalColumna(c, vals, torreActual, aptosDeTorre(estructura, torreActual), cfg.dosLineas))}</span>
                                    ))}
                                </p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                {aptosDeTorre(estructura, torreActual).map((apto) => {
                                    const nombreDb = nombres.get(claveNombre(torreActual, apto)) || "";
                                    return (
                                        <div key={apto} className="rounded-xl border border-slate-200 p-3 space-y-2.5">
                                            <div className="flex items-baseline justify-between gap-2">
                                                <span className="text-[13px] font-black text-slate-900 whitespace-nowrap">{numeroTorre(torreActual)} – {apto}</span>
                                                <span className="text-[10px] font-bold uppercase text-slate-400 truncate">{nombreDb || "Sin nombre registrado"}</span>
                                            </div>
                                            {lineas.map((l) => {
                                                const clave = claveApto(torreActual, apto, l);
                                                const fila = vals[clave] || {};
                                                return (
                                                    <div key={l} className={cfg.dosLineas ? "rounded-lg bg-slate-50 p-2 space-y-2" : "space-y-2"}>
                                                        {cfg.dosLineas && (
                                                            <p className="text-[9.5px] font-black uppercase tracking-widest text-slate-500">{l === 1 ? "Propietario" : "Arrendatario"}</p>
                                                        )}
                                                        <div className="grid grid-cols-2 gap-2">
                                                            {cfg.nombre && (l === 2 || !nombreDb) && (
                                                                <div className="col-span-2">
                                                                    <input type="text" value={fila[COL_NOMBRE] || ""} placeholder={l === 2 ? "Nombre del arrendatario" : "Nombre del propietario"}
                                                                        onChange={(e) => ponerValor(clave, COL_NOMBRE, e.target.value.toUpperCase())}
                                                                        className={`${inputChico} uppercase placeholder:normal-case`} style={ringStyle(acento)} />
                                                                </div>
                                                            )}
                                                            {editables.map((c) => {
                                                                const v = fila[c.id] || "";
                                                                return (
                                                                    <label key={c.id} className={c.tipo === "texto" ? "col-span-2 block" : "block"}>
                                                                        <span className="block text-[9.5px] font-black uppercase tracking-wider text-slate-400 mb-1 truncate">{c.nombre || "Columna"}</span>
                                                                        {c.tipo === "casilla" ? (
                                                                            <button type="button" aria-pressed={v === "1"} onClick={() => ponerValor(clave, c.id, v === "1" ? "" : "1")}
                                                                                className="h-10 w-full rounded-lg border flex items-center justify-center transition-all active:scale-95" style={chip(v === "1")}>
                                                                                {v === "1" ? <Check size={17} strokeWidth={3.5} /> : <span className="text-[10px] font-bold text-slate-300">—</span>}
                                                                            </button>
                                                                        ) : c.tipo === "dinero" ? (
                                                                            <input type="text" inputMode="numeric" value={v ? `$${miles(Number(soloDigitos(v)))}` : ""} placeholder="$"
                                                                                onChange={(e) => ponerValor(clave, c.id, soloDigitos(e.target.value))}
                                                                                className={`${inputChico} tabular-nums`} style={ringStyle(acento)} />
                                                                        ) : c.tipo === "numero" ? (
                                                                            <input type="text" inputMode="numeric" value={v} placeholder="0"
                                                                                onChange={(e) => ponerValor(clave, c.id, soloDigitos(e.target.value))}
                                                                                className={`${inputChico} tabular-nums`} style={ringStyle(acento)} />
                                                                        ) : (
                                                                            <input type="text" value={v}
                                                                                onChange={(e) => ponerValor(clave, c.id, e.target.value)}
                                                                                className={inputChico} style={ringStyle(acento)} />
                                                                        )}
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}