"use client";
import { useMemo } from "react";
import type { TabProps } from "./AdminAsamblea";
import { useConfigGlobal } from "@/lib/useConfigGlobal";
import { MAYORIAS, BASES, fmtFechaHora, fmtFecha, fmtHora, fmtPct, fmtCoef, veredicto } from "@/lib/asamblea";
import { Card, Titulo, Btn } from "./ui";
import { FileText, Printer, Download } from "lucide-react";

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const CSS = `
.inf{font-family:'Helvetica Neue',Arial,sans-serif;color:#0f172a;font-size:13px;line-height:1.5;max-width:820px;margin:0 auto;padding:28px 32px;background:#fff}
.inf h1{font-size:22px;margin:0 0 2px}.inf h2{font-size:15px;margin:26px 0 8px;padding-bottom:5px;border-bottom:2px solid #0f172a;text-transform:uppercase;letter-spacing:.04em}
.inf h3{font-size:14px;margin:16px 0 4px}.inf .sub{color:#475569;margin:0}.inf .meta{display:grid;grid-template-columns:1fr 1fr;gap:4px 24px;margin:14px 0}
.inf table{width:100%;border-collapse:collapse;margin:8px 0;font-size:12px}.inf th{background:#f1f5f9;text-align:left;padding:6px 8px;border:1px solid #cbd5e1}
.inf td{padding:5px 8px;border:1px solid #e2e8f0}.inf td.n,.inf th.n{text-align:right;font-variant-numeric:tabular-nums}
.inf .ok{color:#047857;font-weight:700}.inf .no{color:#be123c;font-weight:700}.inf .box{border:1px solid #cbd5e1;border-radius:8px;padding:10px 14px;margin:8px 0;break-inside:avoid}
.inf .firmas{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:70px}.inf .firma{border-top:1px solid #0f172a;padding-top:6px;text-align:center;font-size:12px}
.inf .nota{margin-top:26px;font-size:11px;color:#64748b}.inf tr{break-inside:avoid}
@media print{.inf{padding:0;max-width:none}}
`;

export default function TabInforme({ asm, puntos, panel, acento }: TabProps) {
  const { config } = useConfigGlobal();

  const html = useMemo(() => {
    if (!panel) return "";
    const q = panel.quorum;
    const presentes = panel.unidades.filter(u => u.presente);
    const coefTxt = (n: number | null) => (asm.modo_peso === "unidad" ? "1" : n == null ? "—" : `${fmtCoef(n)}%`);
    const poderes = panel.poderes.filter(p => p.estado === "APROBADO");
    const vots = panel.votaciones.filter(v => v.estado !== "BORRADOR");
    let h = `<div class="inf">`;
    h += `<p class="sub">${esc(config.nombreConjunto)}${config.nit ? ` · NIT ${esc(config.nit)}` : ""}</p>`;
    h += `<h1>Informe de asamblea</h1><p class="sub">${esc(asm.titulo)}</p>`;
    h += `<div class="meta"><div><b>Tipo:</b> ${esc(asm.tipo)}</div><div><b>Modalidad:</b> ${esc(asm.modalidad)}</div>
      <div><b>Fecha convocada:</b> ${esc(fmtFechaHora(asm.fecha_inicio))}</div><div><b>Lugar:</b> ${esc(asm.lugar ?? "—")}</div>
      <div><b>Inicio:</b> ${asm.iniciada_en ? esc(fmtFecha(asm.iniciada_en) + " " + fmtHora(asm.iniciada_en)) : "—"}</div><div><b>Cierre:</b> ${asm.finalizada_en ? esc(fmtFecha(asm.finalizada_en) + " " + fmtHora(asm.finalizada_en)) : "—"}</div></div>`;

    h += `<h2>1. Verificación del quórum</h2>
      <div class="box"><b>Unidades presentes o representadas:</b> ${q.unidades_presentes} de ${q.total_unidades}<br/>
      <b>${asm.modo_peso === "unidad" ? "Votos presentes" : "Coeficiente presente"}:</b> ${asm.modo_peso === "unidad" ? q.peso_quorum : fmtPct(q.pct, 4)} (requerido: ${fmtPct(q.requerido, 2)})<br/>
      <b>Resultado:</b> <span class="${q.cumple ? "ok" : "no"}">${q.cumple ? "Existe quórum para deliberar y decidir" : "No existe quórum"}</span><br/>
      <b>Unidades con derecho a voto presentes:</b> ${q.unidades_habiles_presentes}</div>`;

    h += `<h2>2. Orden del día</h2><ol>${puntos.map(p => `<li>${esc(p.titulo)}</li>`).join("") || "<li>—</li>"}</ol>`;

    h += `<h2>3. Asistentes (${presentes.length})</h2><table><tr><th>Unidad</th><th>Propietario / residente</th><th class="n">${asm.modo_peso === "unidad" ? "Voto" : "Coeficiente"}</th><th>Asistió</th><th>Voto</th></tr>
      ${presentes.map(u => `<tr><td>${esc(u.unidad)}</td><td>${esc(u.nombre)}</td><td class="n">${coefTxt(u.coeficiente)}</td><td>${esc(u.medio ?? "")}${u.representante_unidad ? ` · representada por ${esc(u.representante_unidad)}` : ""}</td><td>${u.habilitado ? "Sí" : "Sin voto (mora)"}</td></tr>`).join("")}</table>`;

    if (poderes.length) h += `<h2>4. Poderes aprobados</h2><table><tr><th>Otorgante</th><th>Apoderado</th></tr>${poderes.map(p => `<tr><td>${esc(p.otorgante)}</td><td>${esc(p.apoderado)}</td></tr>`).join("")}</table>`;

    h += `<h2>${poderes.length ? 5 : 4}. Votaciones y decisiones</h2>`;
    if (!vots.length) h += `<p>No se realizaron votaciones.</p>`;
    vots.forEach((v, i) => {
      const r = v.resultados; const ve = veredicto(r);
      h += `<div class="box"><h3>${i + 1}. ${esc(v.titulo)}</h3>${v.descripcion ? `<p class="sub">${esc(v.descripcion)}</p>` : ""}
        <p class="sub">Regla: ${esc(MAYORIAS[v.mayoria]?.label)}${v.mayoria !== "NINGUNA" ? ` — ${v.umbral_pct <= 50 ? "más de" : "al menos"} ${fmtPct(v.umbral_pct, 0)} de los ${esc(BASES[v.base])}` : ""}${v.secreta ? " · voto secreto" : ""}${v.estado === "ABIERTA" ? " · <b>VOTACIÓN AÚN ABIERTA</b>" : ""}</p>
        <table><tr><th>Opción</th><th class="n">Unidades</th><th class="n">${asm.modo_peso === "unidad" ? "Votos" : "Coeficiente"}</th><th class="n">% (${esc(BASES[v.base])})</th></tr>
        ${r.opciones.map(o => `<tr><td>${r.ganadores.includes(o.id) ? "<b>" + esc(o.texto) + " ✓</b>" : esc(o.texto)}</td><td class="n">${o.votos}</td><td class="n">${fmtCoef(o.peso)}</td><td class="n">${fmtPct(o.pct_base, 2)}</td></tr>`).join("")}</table>
        <p>Participaron ${r.total_votantes} de ${r.unidades_habiles_presentes} unidades con derecho a voto presentes (${fmtPct(r.participacion_peso_pct)} del coeficiente).
        ${ve ? `<br/><b>Decisión:</b> <span class="${ve.tipo === "ok" ? "ok" : ve.tipo === "no" ? "no" : ""}">${esc(ve.texto)}</span>` : ""}${r.empate ? " — hay empate" : ""}</p></div>`;
    });

    h += `<div class="firmas"><div class="firma">Presidente de la asamblea</div><div class="firma">Secretario(a) de la asamblea</div></div>`;
    h += `<p class="nota">Informe generado por el sistema de administración el ${esc(fmtFecha(new Date().toISOString()))} con los datos registrados durante la asamblea. Sirve de soporte para elaborar el acta; el acta oficial debe ser revisada y firmada conforme al reglamento de propiedad horizontal y la Ley 675 de 2001.</p></div>`;
    return h;
  }, [asm, puntos, panel, config]);

  function imprimir() {
    const w = window.open("", "_blank");
    if (!w) return alert("El navegador bloqueó la ventana. Permite las ventanas emergentes para imprimir.");
    w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Informe de asamblea</title><style>@page{size:letter;margin:14mm}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}${CSS}</style></head><body>${html}<script>window.onload=function(){setTimeout(function(){window.focus();window.print()},250)}<\/script></body></html>`);
    w.document.close();
  }
  function csv() {
    if (!panel) return;
    const filas = [["Unidad", "Nombre", "Coeficiente", "Presente", "Medio", "Representada por", "Con voto"]];
    panel.unidades.forEach(u => filas.push([u.unidad, u.nombre, u.coeficiente == null ? "" : String(u.coeficiente), u.presente ? "Sí" : "No", u.medio ?? "", u.representante_unidad ?? "", u.habilitado ? "Sí" : "No"]));
    const blob = new Blob(["\ufeff" + filas.map(f => f.map(c => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `asistencia-asamblea-${asm.id}.csv`; a.click();
  }

  return (
    <Card>
      <Titulo icono={FileText} sub="Soporte para elaborar el acta: quórum, asistentes, poderes y resultados"
        derecha={<div className="flex gap-2"><Btn onClick={csv} chico><Download size={14} /> Asistencia CSV</Btn><Btn variante="primario" acento={acento} onClick={imprimir}><Printer size={16} /> Imprimir / PDF</Btn></div>}>Informe de la asamblea</Titulo>
      {!panel ? <p className="text-sm text-slate-500 py-8 text-center">Cargando…</p> : (
        <div className="rounded-xl border border-slate-200 overflow-auto max-h-[70vh] bg-slate-50 p-2 sm:p-4">
          <style>{CSS}</style>
          <div className="shadow-sm" dangerouslySetInnerHTML={{ __html: html }} />
        </div>
      )}
    </Card>
  );
}
