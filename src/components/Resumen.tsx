"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, hoyCol, fechaColStr, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
    TrendingUp, TrendingDown, Wallet, AlertTriangle,
    LayoutGrid, Calendar, ChevronRight, Loader2,
    CheckCircle2, Trophy, Medal, Landmark, Banknote,
    Receipt, Users, ArrowUpRight, ArrowDownRight, ShieldCheck,
    Sparkles, Minus, Wallet2, FolderOpen, BarChart3,
} from "lucide-react";
import PageHeader from "./ui/PageHeader";

interface ResumenProps {
    adminName: string;
    goToDeudores: () => void;
    goTo?: (tab: string) => void;
}

export default function Resumen({ adminName, goToDeudores, goTo }: ResumenProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const [stats, setStats] = useState({
        ingresosMes: 0, egresosMes: 0, balanceMes: 0,
        carteraPendiente: 0, banco: 0, efectivo: 0,
        numPagos: 0, numEgresos: 0, totalResidentes: 0, deudoresUnicos: 0,
    });
    // NUEVO: comparativo contra el mes anterior, para mostrar tendencias (↑/↓) en los KPI.
    const [statsAnterior, setStatsAnterior] = useState({ ingresosMes: 0, egresosMes: 0 });
    const [morosos, setMorosos] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        cargarDatosDashboard();
        const canal = supabase.channel("resumen-rt")
            .on("postgres_changes", { event: "*", schema: "public", table: "pagos" }, cargarDatosDashboard)
            .on("postgres_changes", { event: "*", schema: "public", table: "egresos" }, cargarDatosDashboard)
            .on("postgres_changes", { event: "*", schema: "public", table: "deudas_residentes" }, cargarDatosDashboard)
            .subscribe();
        return () => { supabase.removeChannel(canal); };
    }, []);

    async function cargarDatosDashboard() {
        setLoading(true);
        const hoy = hoyCol();
        const primerDiaMes = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-01`;
        // Rango del mes anterior, para el comparativo de tendencia (nueva funcionalidad).
        const mesAnteriorDate = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
        const primerDiaMesAnterior = `${mesAnteriorDate.getFullYear()}-${String(mesAnteriorDate.getMonth() + 1).padStart(2, "0")}-01`;

        try {
            const [pagosRes, egresosRes, deudasRes, residentesRes, pagosAntRes, egresosAntRes] = await Promise.all([
                supabase.from("pagos").select("monto_total, metodo_pago").gte("fecha_pago", primerDiaMes),
                supabase.from("egresos").select("monto").gte("fecha", primerDiaMes),
                supabase.from("deudas_residentes")
                    .select(`*, residentes(id, nombre, torre, apartamento), causaciones_globales(mes_causado, tipo_cobro)`)
                    .gt("saldo_pendiente", 0),
                supabase.from("residentes").select("id", { count: "exact", head: true }),
                supabase.from("pagos").select("monto_total").gte("fecha_pago", primerDiaMesAnterior).lt("fecha_pago", primerDiaMes),
                supabase.from("egresos").select("monto").gte("fecha", primerDiaMesAnterior).lt("fecha", primerDiaMes),
            ]);

            setStatsAnterior({
                ingresosMes: pagosAntRes.data?.reduce((acc, p) => acc + Number(p.monto_total), 0) || 0,
                egresosMes: egresosAntRes.data?.reduce((acc, e) => acc + Number(e.monto), 0) || 0,
            });

            const ingTotal = pagosRes.data?.reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;
            const egrTotal = egresosRes.data?.reduce((acc, e) => acc + Number(e.monto), 0) || 0;
            const porBanco = pagosRes.data?.filter(p => p.metodo_pago === 'Transferencia').reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;
            const porEfectivo = pagosRes.data?.filter(p => p.metodo_pago === 'Efectivo').reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;

            let sumaCarteraReal = 0;
            const deudaPorResidente: Record<string, any> = {};

            (deudasRes.data || []).forEach(d => {
                const valorHoy = calcularValorDeudaHoy(d);
                sumaCarteraReal += valorHoy;
                const rId = d.residentes?.id;
                if (rId) {
                    if (!deudaPorResidente[rId]) {
                        deudaPorResidente[rId] = {
                            nombre: d.residentes.nombre,
                            unidad: `T${d.residentes.torre.slice(-1)}-${d.residentes.apartamento}`,
                            totalDeuda: 0, cantidadRecibos: 0
                        };
                    }
                    deudaPorResidente[rId].totalDeuda += valorHoy;
                    deudaPorResidente[rId].cantidadRecibos += 1;
                }
            });

            const topMorosos = Object.values(deudaPorResidente)
                .sort((a: any, b: any) => b.totalDeuda - a.totalDeuda)
                .slice(0, 5);

            setStats({
                ingresosMes: ingTotal, egresosMes: egrTotal, balanceMes: ingTotal - egrTotal,
                carteraPendiente: sumaCarteraReal, banco: porBanco, efectivo: porEfectivo,
                numPagos: pagosRes.data?.length || 0, numEgresos: egresosRes.data?.length || 0,
                totalResidentes: residentesRes.count || 0, deudoresUnicos: Object.keys(deudaPorResidente).length,
            });
            setMorosos(topMorosos);
        } catch (e) {
            console.error("Error dashboard:", e);
        } finally {
            setLoading(false);
        }
    }

    const getSaludo = () => {
        const h = hoyCol().getHours();
        if (h < 12) return "Buenos días";
        if (h < 18) return "Buenas tardes";
        return "Buenas noches";
    };

    // NUEVO: cálculo de variación porcentual vs. el mes anterior para las tarjetas KPI.
    const calcularTendencia = (actual: number, anterior: number) => {
        if (!anterior) return null;
        const delta = Math.round(((actual - anterior) / anterior) * 100);
        return delta;
    };

    const renderRankIcon = (index: number) => {
        if (index === 0) return <Trophy size={14} className="text-amber-500 fill-amber-500" />;
        if (index === 1) return <Medal size={14} className="text-slate-400 fill-slate-400" />;
        if (index === 2) return <Medal size={14} className="text-orange-400 fill-orange-400" />;
        return <span className="text-[10px] font-black text-slate-300">#{index + 1}</span>;
    };

    if (loading) return (
        <div className="flex flex-col h-64 items-center justify-center gap-4">
            <Loader2 className="animate-spin" size={28} style={{ color: hexToRgba(acento, 0.5) }} />
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Sincronizando...</p>
        </div>
    );

    const eficiencia = stats.ingresosMes + stats.carteraPendiente > 0
        ? Math.round((stats.ingresosMes / (stats.ingresosMes + stats.carteraPendiente)) * 100)
        : 0;
    const eficienciaClamp = Math.max(0, Math.min(100, eficiencia));
    const ticketPromedio = stats.numPagos > 0 ? Math.round(stats.ingresosMes / stats.numPagos) : 0;
    const alDia = Math.max(0, stats.totalResidentes - stats.deudoresUnicos);
    const pctAlDia = stats.totalResidentes > 0 ? Math.round((alDia / stats.totalResidentes) * 100) : 0;
    const maxFlujo = Math.max(stats.ingresosMes, stats.egresosMes, 1);
    const pctBanco = (stats.banco + stats.efectivo) > 0 ? Math.round((stats.banco / (stats.banco + stats.efectivo)) * 100) : 0;

    return (
        <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5 pb-24 font-sans animate-in fade-in duration-700" style={{ ["--accent" as any]: acento }}>

            {/* HERO — saludo, fecha y accesos rápidos, banda oscura consistente con el Sidebar */}
            <PageHeader
                icon={<Sparkles size={22} strokeWidth={2.5} />}
                title={`${getSaludo()}, ${adminName.split(' ')[0] || 'Admin'}`}
                subtitle="Panel de control administrativo · Vista general del conjunto"
                colorAcento={acento}
                actions={
                    <div className="bg-white/10 text-white px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl flex items-center gap-2 shrink-0 border border-white/10">
                        <Calendar size={13} className="flex-shrink-0" style={{ color: acento }} />
                        <p className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest whitespace-nowrap">
                            <span className="sm:hidden">
                                {new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric' }).format(new Date())}
                            </span>
                            <span className="hidden sm:inline">
                                {new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(new Date())}
                            </span>
                        </p>
                    </div>
                }
            >
                {/* NUEVO: accesos rápidos a las secciones más usadas */}
                <div className="flex flex-wrap gap-2">
                    {[
                        { label: "Registrar ingreso", tab: "ingresos", icon: <Wallet2 size={13} /> },
                        { label: "Gestionar cartera", tab: "deudores", icon: <Users size={13} /> },
                        { label: "Ver documentos", tab: "documentos", icon: <FolderOpen size={13} /> },
                        { label: "Reporte mensual", tab: "reportes", icon: <BarChart3 size={13} /> },
                    ].map((acc) => (
                        <button
                            key={acc.tab}
                            onClick={() => goTo?.(acc.tab)}
                            disabled={!goTo}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white text-[10px] font-bold uppercase tracking-wide transition-all active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none"
                        >
                            <span style={{ color: acento }}>{acc.icon}</span>
                            {acc.label}
                        </button>
                    ))}
                </div>
            </PageHeader>

            {/* KPI PRINCIPALES */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: 'Ingresos Mes', labelShort: 'Ingresos', val: stats.ingresosMes, prev: statsAnterior.ingresosMes, icon: <TrendingUp size={16} />, mode: 'acento' as const, invertTrend: false },
                    { label: 'Gastos Mes', labelShort: 'Gastos', val: stats.egresosMes, prev: statsAnterior.egresosMes, icon: <TrendingDown size={16} />, mode: 'rose' as const, invertTrend: true },
                    { label: 'Balance Caja', labelShort: 'Balance', val: stats.balanceMes, prev: null, icon: <Wallet size={16} />, mode: 'blue' as const, invertTrend: false },
                    { label: 'Cartera Total', labelShort: 'Cartera', val: stats.carteraPendiente, prev: null, icon: <AlertTriangle size={16} />, mode: 'rose' as const, invertTrend: false },
                ].map((item, i) => {
                    const isRose = item.mode === 'rose';
                    const isBlue = item.mode === 'blue';
                    const iconBg = isRose ? '#fff1f2' : isBlue ? '#eff6ff' : hexToRgba(acento, 0.12);
                    const iconColor = isRose ? '#e11d48' : isBlue ? '#2563eb' : acento;
                    const isCartera = item.label === 'Cartera Total';
                    const tendencia = item.prev !== null ? calcularTendencia(item.val, item.prev) : null;
                    const tendenciaEsBuena = tendencia !== null && (item.invertTrend ? tendencia <= 0 : tendencia >= 0);
                    return (
                        <div key={i} className="@container relative bg-white p-3.5 sm:p-5 rounded-xl border border-slate-100 shadow-sm min-w-0 overflow-hidden">
                            <div className="absolute top-0 left-0 right-0 h-[3px]" style={{ backgroundColor: iconColor, opacity: 0.6 }} />
                            <div className="flex items-start justify-between mb-2.5 sm:mb-3">
                                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center"
                                    style={{ backgroundColor: iconBg, color: iconColor }}>
                                    {item.icon}
                                </div>
                                {tendencia !== null && (
                                    <span
                                        className="flex items-center gap-0.5 text-[9px] font-black tabular-nums px-1.5 py-0.5 rounded-md"
                                        style={{
                                            color: tendenciaEsBuena ? '#059669' : '#e11d48',
                                            backgroundColor: tendenciaEsBuena ? '#ecfdf5' : '#fff1f2',
                                        }}
                                    >
                                        {tendencia === 0 ? <Minus size={10} /> : tendencia > 0 ? <ArrowUpRight size={10} /> : <ArrowDownRight size={10} />}
                                        {Math.abs(tendencia)}%
                                    </span>
                                )}
                            </div>
                            <p className="text-slate-400 text-[8px] sm:text-[9px] font-black uppercase tracking-widest mb-1 leading-tight">
                                <span className="sm:hidden">{item.labelShort}</span>
                                <span className="hidden sm:inline">{item.label}</span>
                            </p>
                            <h3 className={`font-black tabular-nums leading-tight truncate
                                text-[clamp(0.8rem,7.5cqw,1.4rem)]
                                ${isCartera ? 'text-rose-600' : 'text-slate-800'}`}>
                                ${item.val.toLocaleString('es-CO')}
                            </h3>
                            {item.prev !== null && (
                                <p className="text-[8px] font-bold text-slate-300 uppercase tracking-wide mt-1 truncate">
                                    vs. ${item.prev.toLocaleString('es-CO')} mes anterior
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* MINI-INDICADORES SECUNDARIOS */}
            <div className="grid grid-cols-3 gap-3">
                <div className="bg-white border border-slate-100 rounded-xl p-3 sm:p-3.5 shadow-sm flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12), color: acento }}>
                        <Receipt size={14} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Recibos</p>
                        <p className="text-sm sm:text-base font-black text-slate-800 tabular-nums truncate">{stats.numPagos}</p>
                    </div>
                </div>
                <div className="bg-white border border-slate-100 rounded-xl p-3 sm:p-3.5 shadow-sm flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center flex-shrink-0">
                        <Banknote size={14} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Ticket prom.</p>
                        <p className="text-sm sm:text-base font-black text-slate-800 tabular-nums truncate">${ticketPromedio.toLocaleString('es-CO')}</p>
                    </div>
                </div>
                <div className="bg-white border border-slate-100 rounded-xl p-3 sm:p-3.5 shadow-sm flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center flex-shrink-0">
                        <Users size={14} />
                    </div>
                    <div className="min-w-0">
                        <p className="text-[8px] sm:text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Deudores</p>
                        <p className="text-sm sm:text-base font-black text-slate-800 tabular-nums truncate">{stats.deudoresUnicos}<span className="text-slate-300"> / {stats.totalResidentes}</span></p>
                    </div>
                </div>
            </div>

            {/* FILA MEDIA — Arqueo + Flujo + Salud de cartera */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">

                {/* Arqueo de Caja */}
                <div className="@container lg:col-span-4 bg-white border border-slate-100 rounded-xl p-4 sm:p-6 flex flex-col gap-4 shadow-sm min-w-0">
                    <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                        <LayoutGrid size={13} className="text-slate-400" /> Arqueo de Caja
                    </h3>

                    <div className="flex flex-col items-center py-1">
                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0">
                            <div
                                className="absolute inset-0 rounded-full transition-all duration-700"
                                style={{ background: `conic-gradient(${acento} ${eficienciaClamp * 3.6}deg, #eef2f6 0deg)` }}
                            />
                            <div className="absolute inset-[6px] sm:inset-2 bg-white rounded-full flex flex-col items-center justify-center">
                                <span className="text-xl sm:text-2xl font-black tabular-nums leading-none" style={{ color: acento }}>
                                    {eficienciaClamp}%
                                </span>
                                <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest mt-1">
                                    Recaudo
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Barra proporcional banco / efectivo */}
                    <div className="space-y-1.5">
                        <div className="flex h-2 w-full rounded-full overflow-hidden bg-slate-100">
                            <div className="h-full" style={{ width: `${pctBanco}%`, backgroundColor: acento }} />
                            <div className="h-full bg-slate-300" style={{ width: `${100 - pctBanco}%` }} />
                        </div>
                        <div className="flex justify-between text-[8px] font-black text-slate-400 uppercase tracking-wide">
                            <span>Transferencias {pctBanco}%</span>
                            <span>Efectivo {100 - pctBanco}%</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        <div className="bg-slate-50 p-2.5 rounded-xl min-w-0">
                            <span className="flex items-center gap-1.5 text-[8px] sm:text-[10px] font-bold text-slate-500 uppercase mb-1">
                                <Landmark size={11} className="text-slate-400 flex-shrink-0" /> Transf.
                            </span>
                            <span className="font-black text-slate-900 tabular-nums text-xs sm:text-sm truncate block">${stats.banco.toLocaleString('es-CO')}</span>
                        </div>
                        <div className="bg-slate-50 p-2.5 rounded-xl min-w-0">
                            <span className="flex items-center gap-1.5 text-[8px] sm:text-[10px] font-bold text-slate-500 uppercase mb-1">
                                <Banknote size={11} className="text-slate-400 flex-shrink-0" /> Efectivo
                            </span>
                            <span className="font-black text-slate-900 tabular-nums text-xs sm:text-sm truncate block">${stats.efectivo.toLocaleString('es-CO')}</span>
                        </div>
                    </div>
                </div>

                {/* Ingresos vs Egresos + Salud de cartera */}
                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">

                    {/* Flujo del mes */}
                    <div className="bg-white border border-slate-100 rounded-xl p-4 sm:p-6 shadow-sm flex flex-col gap-4 min-w-0">
                        <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                            <TrendingUp size={13} className="text-slate-400" /> Flujo del Mes
                        </h3>
                        <div className="space-y-3 flex-1">
                            <div>
                                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wide mb-1">
                                    <span className="flex items-center gap-1 text-slate-500"><ArrowUpRight size={11} style={{ color: acento }} /> Ingresos</span>
                                    <span className="tabular-nums" style={{ color: acento }}>${stats.ingresosMes.toLocaleString('es-CO')}</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                    <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(stats.ingresosMes / maxFlujo) * 100}%`, backgroundColor: acento }} />
                                </div>
                            </div>
                            <div>
                                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wide mb-1">
                                    <span className="flex items-center gap-1 text-slate-500"><ArrowDownRight size={11} className="text-rose-500" /> Gastos</span>
                                    <span className="tabular-nums text-rose-600">${stats.egresosMes.toLocaleString('es-CO')}</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                    <div className="h-full rounded-full bg-rose-500 transition-all duration-700" style={{ width: `${(stats.egresosMes / maxFlujo) * 100}%` }} />
                                </div>
                            </div>
                        </div>
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Balance neto</span>
                            <span className="text-sm font-black tabular-nums" style={{ color: stats.balanceMes >= 0 ? acento : '#e11d48' }}>
                                ${stats.balanceMes.toLocaleString('es-CO')}
                            </span>
                        </div>
                    </div>

                    {/* Salud de cartera */}
                    <div className="bg-white border border-slate-100 rounded-xl p-4 sm:p-6 shadow-sm flex flex-col gap-4 min-w-0">
                        <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                            <ShieldCheck size={13} className="text-slate-400" /> Salud de Cartera
                        </h3>
                        <div className="flex-1 flex flex-col justify-center gap-2">
                            <div className="flex items-baseline gap-1.5">
                                <span className="text-2xl sm:text-3xl font-black tabular-nums" style={{ color: acento }}>{pctAlDia}%</span>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wide">de unidades al día</span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-rose-100 overflow-hidden">
                                <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pctAlDia}%`, backgroundColor: acento }} />
                            </div>
                        </div>
                        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-center">
                            <div>
                                <p className="text-sm font-black text-slate-800 tabular-nums">{alDia}</p>
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-wide">Al día</p>
                            </div>
                            <div>
                                <p className="text-sm font-black text-rose-600 tabular-nums">{stats.deudoresUnicos}</p>
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-wide">En mora</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Ranking Deudores */}
            <div className="bg-white border border-slate-100 rounded-xl p-4 sm:p-6 shadow-sm min-w-0">
                <div className="flex items-center justify-between mb-4 sm:mb-5">
                    <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                        <div className="w-1.5 h-5 bg-rose-600 rounded-full flex-shrink-0"></div>
                        Unidades Críticas en Mora
                    </h3>
                </div>

                <div className="space-y-2">
                    {morosos.length === 0 ? (
                        <div className="py-14 text-center opacity-30">
                            <CheckCircle2 className="mx-auto mb-3" style={{ color: acento }} size={32} />
                            <p className="text-xs font-black uppercase tracking-widest">No hay deudas</p>
                        </div>
                    ) : (
                        morosos.map((m, i) => {
                            const pctDeuda = Math.min(100, Math.round((Number(m.totalDeuda) / (morosos[0]?.totalDeuda || 1)) * 100));
                            return (
                                <div key={i} className="group flex items-center justify-between p-2.5 sm:p-3.5 bg-slate-50/50 border border-slate-100 rounded-xl hover:bg-white hover:border-rose-200 transition-all gap-2 min-w-0">

                                    <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
                                        <div className="w-5 sm:w-6 flex justify-center flex-shrink-0">
                                            {renderRankIcon(i)}
                                        </div>
                                        <div className="bg-[#111114] text-white rounded-xl flex items-center justify-center font-black text-[9px] sm:text-[10px] flex-shrink-0 whitespace-nowrap leading-none px-2 py-2.5">
                                            {(() => {
                                                const mu = m.unidad?.match(/^T?(\d+)-(.+)$/i);
                                                return mu ? formatearUnidad(`T${mu[1]}`, mu[2], config.formatoUnidad) : m.unidad;
                                            })()}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[9px] sm:text-xs font-black text-slate-800 uppercase truncate">
                                                {m.nombre}
                                            </p>
                                            <div className="flex items-center gap-2 mt-1">
                                                <p className="text-[8px] font-bold text-slate-400 uppercase tracking-wide whitespace-nowrap">
                                                    {m.cantidadRecibos} meses
                                                </p>
                                                <div className="hidden sm:block flex-1 h-1 max-w-[100px] rounded-full bg-slate-100 overflow-hidden">
                                                    <div className="h-full bg-rose-400 rounded-full" style={{ width: `${pctDeuda}%` }} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <p className="text-[10px] sm:text-sm font-black text-rose-600 tabular-nums flex-shrink-0">
                                        ${Number(m.totalDeuda).toLocaleString('es-CO')}
                                    </p>
                                </div>
                            );
                        })
                    )}
                </div>

                <button
                    onClick={goToDeudores}
                    className="w-full mt-4 sm:mt-6 py-3 sm:py-3.5 bg-slate-50 text-slate-500 font-black text-[9px] sm:text-[10px] uppercase tracking-[0.3em] rounded-xl hover:bg-[#111114] hover:text-white transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                    Gestionar Cartera Completa <ChevronRight size={12} />
                </button>
            </div>
        </div>
    );
}