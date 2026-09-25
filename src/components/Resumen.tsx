"use client";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { calcularValorDeudaHoy, hoyCol, fechaColStr, formatearUnidad, hexToRgba } from "@/lib/utils";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import {
    TrendingUp, TrendingDown, Wallet, AlertTriangle,
    LayoutGrid, Calendar, ChevronRight, ChevronDown, Loader2,
    CheckCircle2, Trophy, Medal, Landmark, Banknote,
    ArrowUpRight, ArrowDownRight, RefreshCcw,
} from "lucide-react";

interface ResumenProps {
    adminName: string;
    goToDeudores: () => void;
}

export default function Resumen({ adminName, goToDeudores }: ResumenProps) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const [stats, setStats] = useState({
        ingresosMes: 0, egresosMes: 0, balanceMes: 0,
        carteraPendiente: 0, banco: 0, efectivo: 0,
        numPagos: 0, numEgresos: 0, totalResidentes: 0, deudoresUnicos: 0,
        ingresosMesAnterior: 0, egresosMesAnterior: 0,
    });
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
        const fechaMesAnterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
        const primerDiaMesAnterior = `${fechaMesAnterior.getFullYear()}-${String(fechaMesAnterior.getMonth() + 1).padStart(2, "0")}-01`;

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

            const ingTotal = pagosRes.data?.reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;
            const egrTotal = egresosRes.data?.reduce((acc, e) => acc + Number(e.monto), 0) || 0;
            const ingAnteriorTotal = pagosAntRes.data?.reduce((acc, p) => acc + Number(p.monto_total), 0) || 0;
            const egrAnteriorTotal = egresosAntRes.data?.reduce((acc, e) => acc + Number(e.monto), 0) || 0;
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
                ingresosMesAnterior: ingAnteriorTotal, egresosMesAnterior: egrAnteriorTotal,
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
    const alDia = Math.max(0, stats.totalResidentes - stats.deudoresUnicos);
    const pctAlDia = stats.totalResidentes > 0 ? Math.round((alDia / stats.totalResidentes) * 100) : 0;
    const maxFlujo = Math.max(stats.ingresosMes, stats.egresosMes, 1);
    const pctBanco = (stats.banco + stats.efectivo) > 0 ? Math.round((stats.banco / (stats.banco + stats.efectivo)) * 100) : 0;

    // Variación real vs. mes anterior
    const pctCambio = (actual: number, anterior: number) => {
        if (anterior === 0) return actual === 0 ? 0 : 100;
        return Math.round(((actual - anterior) / Math.abs(anterior)) * 100);
    };
    const pctIngresos = pctCambio(stats.ingresosMes, stats.ingresosMesAnterior);
    const pctEgresos = pctCambio(stats.egresosMes, stats.egresosMesAnterior);
    const balanceMesAnterior = stats.ingresosMesAnterior - stats.egresosMesAnterior;
    const pctBalance = pctCambio(stats.balanceMes, balanceMesAnterior);

    const nombreMesActual = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' }).format(new Date());
    const fechaHoyLarga = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(hoyCol());

    const kpis = [
        {
            label: 'Ingresos Netos', labelShort: 'Ingresos', val: stats.ingresosMes,
            icon: <TrendingUp size={16} />, iconBg: '#dcfce7', iconColor: '#16a34a',
            pct: pctIngresos, goodWhenUp: true,
        },
        {
            label: 'Gastos Mes', labelShort: 'Gastos', val: stats.egresosMes,
            icon: <TrendingDown size={16} />, iconBg: '#ffe4e6', iconColor: '#e11d48',
            pct: pctEgresos, goodWhenUp: false,
        },
        {
            label: 'Balance Caja', labelShort: 'Balance', val: stats.balanceMes,
            icon: <Wallet size={16} />, iconBg: '#e0e7ff', iconColor: '#4f46e5',
            pct: pctBalance, goodWhenUp: true,
        },
        {
            label: 'Cartera Total', labelShort: 'Cartera', val: stats.carteraPendiente,
            icon: <AlertTriangle size={16} />, iconBg: '#ffe4e6', iconColor: '#e11d48',
            badgeText: `${stats.deudoresUnicos} en mora`, valueRose: true,
        },
    ];

    return (
        <div className="max-w-6xl mx-auto space-y-4 sm:space-y-5 pb-24 font-sans animate-in fade-in duration-700" style={{ ["--accent" as any]: acento }}>

            {/* SALUDO + FECHA */}
            <div className="relative bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden px-5 sm:px-7 py-5 sm:py-6">
                <div className="absolute top-0 right-0 w-72 h-72 rounded-full pointer-events-none -translate-y-1/3 translate-x-1/4"
                    style={{ background: `radial-gradient(circle, ${hexToRgba(acento, 0.35)}, transparent 70%)` }} />
                <div className="absolute top-8 right-28 w-20 h-20 rounded-full pointer-events-none hidden sm:block"
                    style={{ backgroundColor: hexToRgba(acento, 0.22) }} />

                <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-slate-500 font-bold text-sm sm:text-base">{getSaludo()},</p>
                        <h1 className="text-slate-900 font-black text-2xl sm:text-3xl md:text-4xl leading-tight tracking-tight truncate">
                            {adminName.split(' ')[0] || 'Admin'}
                        </h1>
                        <p className="text-slate-400 font-semibold text-[10px] sm:text-xs mt-1.5 capitalize truncate">{fechaHoyLarga}</p>
                    </div>

                    <div className="bg-[#111114] text-white pl-3.5 pr-3 sm:pl-4 sm:pr-3.5 py-2 sm:py-2.5 rounded-xl flex items-center gap-2 shadow-sm flex-shrink-0 self-start sm:self-auto">
                        <Calendar size={13} className="flex-shrink-0" style={{ color: acento }} />
                        <span className="text-[10px] sm:text-[11px] font-black uppercase tracking-widest whitespace-nowrap capitalize">
                            {nombreMesActual}
                        </span>
                        <ChevronDown size={14} className="text-slate-400 flex-shrink-0" />
                    </div>
                </div>
            </div>

            {/* KPI PRINCIPALES */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {kpis.map((item, i) => {
                    const esPositivo = (item.pct ?? 0) >= 0;
                    const esBueno = item.goodWhenUp !== undefined ? (item.goodWhenUp ? esPositivo : !esPositivo) : true;
                    const badgeColor = esBueno ? '#16a34a' : '#e11d48';
                    return (
                        <div key={i} className="@container relative bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-100 shadow-sm min-w-0 overflow-hidden">
                            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center mb-2.5 sm:mb-3"
                                style={{ backgroundColor: item.iconBg, color: item.iconColor }}>
                                {item.icon}
                            </div>
                            <p className="text-slate-400 text-[8px] sm:text-[9px] font-black uppercase tracking-widest mb-1 leading-tight">
                                <span className="sm:hidden">{item.labelShort}</span>
                                <span className="hidden sm:inline">{item.label}</span>
                            </p>
                            <h3 className={`font-black tabular-nums leading-tight truncate mb-1.5
                                text-[clamp(0.8rem,7.5cqw,1.4rem)]
                                ${item.valueRose ? 'text-rose-600' : 'text-slate-900'}`}>
                                ${item.val.toLocaleString('es-CO')}
                            </h3>
                            {item.pct !== undefined ? (
                                <p className="text-[9px] sm:text-[10px] font-black flex items-center gap-1 flex-wrap" style={{ color: badgeColor }}>
                                    {esPositivo ? '↑' : '↓'} {Math.abs(item.pct)}%
                                    <span className="text-slate-400 font-semibold normal-case">vs. mes anterior</span>
                                </p>
                            ) : (
                                <p className="text-[9px] sm:text-[10px] font-black flex items-center gap-1" style={{ color: badgeColor }}>
                                    <AlertTriangle size={10} className="flex-shrink-0" /> {item.badgeText}
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* FILA MEDIA — Arqueo + Flujo + Salud de cartera */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">

                {/* Arqueo de Caja */}
                <div className="@container lg:col-span-4 bg-white border border-slate-100 rounded-2xl p-4 sm:p-6 flex flex-col gap-4 shadow-sm min-w-0">
                    <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                            <LayoutGrid size={12} style={{ color: acento }} />
                        </span>
                        Arqueo de Caja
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
                                    Recaudado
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
                    <div className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col gap-4 min-w-0">
                        <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                                <TrendingUp size={12} style={{ color: acento }} />
                            </span>
                            Flujo del Mes
                        </h3>
                        <div className="space-y-3 flex-1">
                            <div>
                                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wide mb-1">
                                    <span className="flex items-center gap-1 text-slate-500"><ArrowUpRight size={11} className="text-emerald-500" /> Ingresos</span>
                                    <span className="tabular-nums text-emerald-600">${stats.ingresosMes.toLocaleString('es-CO')}</span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                                    <div className="h-full rounded-full bg-emerald-500 transition-all duration-700" style={{ width: `${(stats.ingresosMes / maxFlujo) * 100}%` }} />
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
                        <div className={`rounded-xl px-4 py-3 flex items-center gap-2.5 ${stats.balanceMes >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
                            {stats.balanceMes >= 0
                                ? <ArrowUpRight size={15} className="text-emerald-500 flex-shrink-0" />
                                : <ArrowDownRight size={15} className="text-rose-500 flex-shrink-0" />}
                            <div className="min-w-0">
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Balance neto</p>
                                <p className={`text-sm sm:text-base font-black tabular-nums truncate ${stats.balanceMes >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    ${stats.balanceMes.toLocaleString('es-CO')}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Salud de cartera */}
                    <div className="@container bg-white border border-slate-100 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col gap-4 min-w-0">
                        <h3 className="text-slate-800 font-bold text-[10px] sm:text-xs uppercase tracking-widest flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: hexToRgba(acento, 0.12) }}>
                                <RefreshCcw size={12} style={{ color: acento }} />
                            </span>
                            Salud de Cartera
                        </h3>

                        <div className="flex flex-col items-center py-1">
                            <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0">
                                <div
                                    className="absolute inset-0 rounded-full transition-all duration-700"
                                    style={{ background: `conic-gradient(${acento} ${pctAlDia * 3.6}deg, #fde3e8 0deg)` }}
                                />
                                <div className="absolute inset-[6px] sm:inset-2 bg-white rounded-full flex flex-col items-center justify-center text-center px-2">
                                    <span className="text-xl sm:text-2xl font-black tabular-nums leading-none" style={{ color: acento }}>
                                        {pctAlDia}%
                                    </span>
                                    <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest mt-1 leading-tight">
                                        de unidades al día
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                            <div className="bg-slate-50 p-2.5 rounded-xl min-w-0 text-center">
                                <p className="text-sm sm:text-base font-black text-slate-900 tabular-nums">{alDia}</p>
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-wide mt-0.5">Al día</p>
                            </div>
                            <div className="bg-rose-50 p-2.5 rounded-xl min-w-0 text-center">
                                <p className="text-sm sm:text-base font-black text-rose-600 tabular-nums">{stats.deudoresUnicos}</p>
                                <p className="text-[8px] font-black text-rose-400 uppercase tracking-wide mt-0.5">En mora</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Ranking Deudores */}
            <div className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-6 shadow-sm min-w-0">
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
                                <div key={i} className="group flex items-center justify-between p-2.5 sm:p-3.5 bg-slate-50/50 border border-slate-100 rounded-lg hover:bg-white hover:border-rose-200 transition-all gap-2 min-w-0">

                                    <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
                                        <div className="w-5 sm:w-6 flex justify-center flex-shrink-0">
                                            {renderRankIcon(i)}
                                        </div>
                                        <div className="bg-[#111114] text-white rounded-lg flex items-center justify-center font-black text-[9px] sm:text-[10px] flex-shrink-0 whitespace-nowrap leading-none px-2 py-2.5">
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
                    className="w-full mt-4 sm:mt-6 py-3 sm:py-3.5 bg-slate-50 text-slate-500 font-black text-[9px] sm:text-[10px] uppercase tracking-[0.3em] rounded-lg hover:bg-[#111114] hover:text-white transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                    Gestionar Cartera Completa <ChevronRight size={12} />
                </button>
            </div>
        </div>
    );
}