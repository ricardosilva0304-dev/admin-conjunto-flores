"use client";
import React, { forwardRef, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
    TIPO_LISTADO, COL_NOMBRE, leerCfg, leerVals, paginasListado, totalColumna, textoTotal, hayTotales, nombresPorUnidad,
    claveApto, claveNombre, numeroTorre, miles, soloDigitos, torresActivas, aptosDeTorre,
    type CfgListado, type ColListado, type TipoCol, type ValsListado, type ResidenteLista,
} from "@/lib/listadoPropietarios";
import { useConfigGlobal, type ConfigGlobal } from "@/lib/useConfigGlobal";
import { useDocZoom } from "@/lib/useDocZoom";
import { numeroALetras } from "@/lib/utils";
import { MAPA_NUEVAS, aNumero, pesos, type Datos } from "@/lib/plantillasDocumentos";
import DocumentToolbar from "@/components/ui/DocumentToolbar";
import {
    ANCHO_HOJA, HojaCarta, imprimirHoja, imprimirHojas,
    COLOR_DOC, CabeceraOficial, TituloOficial, PieOficial, EspacioFirma,
} from "@/components/ui/DocumentoOficial";

// ─────────────────────────────────────────────────────────────────────────────
// Plantillas oficiales nuevas: Carta de Cobro Prejurídico, Acuerdo de Pago,
// Certificado de Residencia, Circular, Citación a Asamblea, Multa por Manual de
// Convivencia y Listado de Propietarios con Firma. Comparten hoja carta, fuente (Plus Jakarta Sans), paleta fija (sin
// color de acento) y la regla de "siempre una sola página" de DocumentoOficial.tsx.
// ─────────────────────────────────────────────────────────────────────────────

interface HojaProps { datos: Datos; numero: number; config: ConfigGlobal; residentes?: ResidenteLista[] | null }

// ── Piezas compartidas ───────────────────────────────────────────────────────

const parrafo: CSSProperties = { margin: 0, padding: "0 10px", textAlign: "justify" };
const fuerte: CSSProperties = { color: COLOR_DOC.azul };
const ciudadCorta = (c: string) => (c || "").split(",")[0].trim();
const inmueble = (d: Datos) => `Apartamento ${d.apartamento}, ${d.torre}`;

/** "$438.000 (CUATROCIENTOS TREINTA Y OCHO MIL PESOS M/CTE)" */
function Dinero({ valor }: { valor?: string }) {
    const n = aNumero(valor);
    return (
        <>
            <strong style={fuerte}>{pesos(n)}</strong>{" "}
            <span style={{ textTransform: "uppercase" }}>({numeroALetras(n)})</span>
        </>
    );
}

/** Tabla de dos columnas: etiqueta sombreada + valor. */
function CajaDatos({ filas, margen = "0 0 14px" }: { filas: { etiqueta: string; valor: ReactNode; fuerte?: boolean }[]; margen?: string }) {
    return (
        <div style={{ border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", overflow: "hidden", margin: margen }}>
            {filas.map((f, i) => (
                <div key={f.etiqueta} style={{ display: "flex", borderTop: i === 0 ? undefined : `1.5px solid ${COLOR_DOC.verde}` }}>
                    <div style={{ width: "30%", background: COLOR_DOC.verdeSuave, borderRight: `1.5px solid ${COLOR_DOC.verde}`, padding: "8px 14px", fontWeight: 800, fontSize: "14px", color: COLOR_DOC.verdeOscuro }}>
                        {f.etiqueta}
                    </div>
                    <div style={{ flex: 1, minWidth: 0, padding: "8px 14px", fontSize: "14px", fontWeight: f.fuerte ? 800 : 500, color: COLOR_DOC.azul, overflowWrap: "anywhere" }}>
                        {f.valor}
                    </div>
                </div>
            ))}
        </div>
    );
}

/** Recuadro de nota con barra verde a la izquierda. */
function Nota({ children, margen = "0 10px 14px" }: { children: ReactNode; margen?: string }) {
    return (
        <div style={{
            margin: margen, borderLeft: `4px solid ${COLOR_DOC.verde}`, background: COLOR_DOC.verdeSuave,
            borderRadius: "0 8px 8px 0", padding: "9px 14px", fontSize: "13px", fontWeight: 500,
        }}>
            {children}
        </div>
    );
}

/** Viñeta verde como en la Multa Mascota. */
function Vinetas({ items, margen = "0 0 12px" }: { items: ReactNode[]; margen?: string }) {
    return (
        <ul style={{ padding: "0 10px", margin: margen }}>
            {items.map((item, i) => (
                <li key={i} style={{ display: "flex", gap: "14px", alignItems: "flex-start", paddingLeft: "6px" }}>
                    <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: COLOR_DOC.verde, flexShrink: 0, marginTop: "0.78em" }} />
                    <span style={{ flex: 1, textAlign: "justify" }}>{item}</span>
                </li>
            ))}
        </ul>
    );
}

/** Saludo + espacio de firma + nombre de la administradora. */
function FirmaAdmin({ saludo = "Atentamente,", espacio = 34, margen = "14px 0 0", url }: { saludo?: string; espacio?: number; margen?: string; url?: string | null }) {
    return (
        <div style={{ margin: margen, padding: "0 10px" }}>
            <p style={{ fontStyle: "italic", fontWeight: 500, marginBottom: "4px" }}>{saludo}</p>
            <EspacioFirma url={url} alto={espacio} />
            <p style={{ fontWeight: 800, fontSize: "16px", color: COLOR_DOC.azul, textTransform: "uppercase", margin: "0 0 1px" }}>ADRIANA CONSTANZA MUÑOZ BELLO</p>
            <p style={{ margin: 0 }}>Administradora</p>
        </div>
    );
}

const mayus = (s?: string) => (s || "").toUpperCase();

// ── 1) CARTA DE COBRO PREJURÍDICO ────────────────────────────────────────────

export const HojaCartaCobro = forwardRef<HTMLDivElement, HojaProps>(function HojaCartaCobro({ datos: d, numero, config }, ref) {
    const plazo = aNumero(d.plazo) || 8;
    return (
        <HojaCarta ref={ref} id="doc-carta-cobro" lineHeight={1.6}>
            <CabeceraOficial config={config} numero={numero} />
            <TituloOficial titulo="Cobro prejurídico" subtitulo="Requerimiento de pago de expensas comunes" margen="2px 0 14px" />

            <p style={{ ...parrafo, textAlign: "left", marginBottom: "10px" }}>{ciudadCorta(config.ciudad)}, {d.fecha}</p>

            <div style={{ padding: "0 10px", marginBottom: "12px" }}>
                <p style={{ margin: 0 }}>Señor(a)</p>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "16px", color: COLOR_DOC.azul, textTransform: "uppercase" }}>{d.residente}</p>
                <p style={{ margin: 0 }}>{inmueble(d)}</p>
                <p style={{ margin: 0 }}>{ciudadCorta(config.ciudad)}</p>
            </div>

            <Nota margen="0 10px 12px">
                <strong style={{ color: COLOR_DOC.verde }}>Asunto:</strong>{" "}
                <span style={{ fontWeight: 700, color: COLOR_DOC.azul }}>Requerimiento de pago de obligaciones pecuniarias – Cobro prejurídico</span>
            </Nota>

            <p style={{ ...parrafo, marginBottom: "10px" }}>
                Cordial saludo. De acuerdo con los registros contables de la administración de la{" "}
                <strong style={fuerte}>{config.nombreConjunto}</strong>, el inmueble a su cargo presenta
                obligaciones pendientes de pago por concepto de expensas comunes, así:
            </p>

            <CajaDatos filas={[
                { etiqueta: "Concepto", valor: d.concepto },
                { etiqueta: "Total adeudado", valor: <Dinero valor={d.valor} />, fuerte: true },
                { etiqueta: "Plazo de pago", valor: `${plazo} días calendario, contados desde el recibo de esta comunicación` },
            ]} />

            <p style={{ ...parrafo, marginBottom: "10px" }}>
                Por lo anterior, le <strong style={fuerte}>requerimos</strong> para que, dentro del plazo señalado, cancele el valor
                adeudado o se comunique con la administración para llegar a un acuerdo de pago. Transcurrido el plazo sin
                respuesta, se causarán los intereses moratorios y se iniciará el cobro jurídico, de conformidad con la
                Ley 675 de 2001 (arts. 30 y 48), siendo a su cargo las costas y gastos del proceso.
            </p>

            <p style={{ ...parrafo, textAlign: "left", marginBottom: "10px" }}>
                Puede comunicarse con nosotros al teléfono <strong style={fuerte}>{config.telefono}</strong> o escribir al correo{" "}
                <strong style={fuerte}>{config.email}</strong>. Si ya realizó el pago, haga caso omiso de esta comunicación y
                envíenos el soporte para actualizar su estado de cuenta.
            </p>

            {d.observaciones?.trim() && (
                <Nota><strong style={{ color: COLOR_DOC.verde }}>Observaciones:</strong> <span style={{ whiteSpace: "pre-wrap" }}>{d.observaciones}</span></Nota>
            )}

            <FirmaAdmin url={config.firmaDocumentosUrl} saludo="Cordialmente," />
            <PieOficial />
        </HojaCarta>
    );
});

// ── 2) ACUERDO O COMPROMISO DE PAGO ──────────────────────────────────────────

export const HojaAcuerdoPago = forwardRef<HTMLDivElement, HojaProps>(function HojaAcuerdoPago({ datos: d, numero, config }, ref) {
    const total = aNumero(d.total);
    const abono = aNumero(d.abono);
    const saldo = Math.max(total - abono, 0);
    const cuotas = Math.max(1, aNumero(d.cuotas));
    const valorCuota = aNumero(d.valorCuota) || Math.ceil(saldo / cuotas);
    const calidad = (d.calidad || "Propietario").toLowerCase();

    const clausula = (n: string, titulo: string, texto: ReactNode) => (
        <p style={{ ...parrafo, marginBottom: "8px" }}>
            <strong style={{ color: COLOR_DOC.verde }}>{n}. {titulo}.</strong> {texto}
        </p>
    );

    const firma = (nombre: string, linea2: string, linea3: string, urlFirma?: string | null) => (
        <div style={{ flex: 1, minWidth: 0 }}>
            <EspacioFirma url={urlFirma} alto={46} />
            <div style={{ borderTop: `1.5px solid ${COLOR_DOC.azul}`, paddingTop: "5px" }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "14px", color: COLOR_DOC.azul, textTransform: "uppercase", overflowWrap: "anywhere" }}>{nombre}</p>
                <p style={{ margin: 0, fontSize: "13px" }}>{linea2}</p>
                <p style={{ margin: 0, fontSize: "13px", fontWeight: 700, color: COLOR_DOC.verde }}>{linea3}</p>
            </div>
        </div>
    );

    return (
        <HojaCarta ref={ref} id="doc-acuerdo-pago" lineHeight={1.55}>
            <CabeceraOficial config={config} numero={numero} />
            <TituloOficial titulo="Acuerdo de pago" subtitulo="Compromiso de pago de expensas comunes" margen="2px 0 12px" />

            <p style={{ ...parrafo, marginBottom: "10px" }}>
                Entre los suscritos: <strong style={fuerte}>ADRIANA CONSTANZA MUÑOZ BELLO</strong>, Administradora y Representante
                Legal de la <strong style={fuerte}>{config.nombreConjunto}</strong>, NIT {config.nit}, quien en adelante se
                denominará <strong style={fuerte}>LA ADMINISTRACIÓN</strong>, y <strong style={fuerte}>{mayus(d.residente)}</strong>,
                identificado(a) con C.C. {d.cedula}, en calidad de {calidad} del {inmueble(d)}, quien en adelante se
                denominará <strong style={fuerte}>EL DEUDOR</strong>, acuerdan lo siguiente:
            </p>

            {clausula("PRIMERA", "Reconocimiento de la deuda", <>EL DEUDOR reconoce adeudar a la copropiedad la suma de <Dinero valor={d.total} /> por concepto de {d.concepto}.</>)}

            {clausula("SEGUNDA", "Forma de pago", (
                <>
                    {abono > 0 && <>EL DEUDOR realiza un abono inicial de <strong style={fuerte}>{pesos(abono)}</strong> en la fecha de firma de este acuerdo y </>}
                    {abono > 0 ? "el" : "El"} saldo de <strong style={fuerte}>{pesos(saldo)}</strong> se pagará en{" "}
                    <strong style={fuerte}>{cuotas} {cuotas === 1 ? "cuota" : "cuotas"}</strong>
                    {cuotas > 1 && <> mensuales de <strong style={fuerte}>{pesos(valorCuota)}</strong> cada una</>}
                    {cuotas === 1 && <> de <strong style={fuerte}>{pesos(valorCuota)}</strong></>}
                    , {cuotas > 1 ? "la primera" : "pagadera"} el {d.primera}
                    {cuotas > 1 && " y las demás en la misma fecha de cada mes siguiente"}
                    {cuotas > 1 && valorCuota * cuotas !== saldo && ", ajustando la última cuota para cubrir exactamente el saldo"}.
                </>
            ))}

            {clausula("TERCERA", "Cuotas ordinarias", "Durante la vigencia del acuerdo, EL DEUDOR se obliga a pagar oportunamente las cuotas de administración que se causen cada mes.")}

            {clausula("CUARTA", "Incumplimiento", "El incumplimiento de cualquiera de las cuotas hará exigible el saldo total de la obligación, causará intereses moratorios a la tasa máxima legal y permitirá a LA ADMINISTRACIÓN iniciar el cobro jurídico, con las costas a cargo de EL DEUDOR.")}

            {clausula("QUINTA", "Alcance", "Este acuerdo no constituye novación de la obligación ni renuncia a los derechos de la copropiedad, y cumplido en su totalidad se expedirá el respectivo paz y salvo.")}

            <p style={{ ...parrafo, marginTop: "4px" }}>
                En constancia se firma en {ciudadCorta(config.ciudad)}, el {d.fecha}.
            </p>

            <div style={{ display: "flex", gap: "40px", padding: "0 10px", marginTop: "6px" }}>
                {firma(d.residente, `C.C. ${d.cedula}`, "EL DEUDOR")}
                {firma("ADRIANA CONSTANZA MUÑOZ BELLO", "Administradora", "LA ADMINISTRACIÓN", config.firmaDocumentosUrl)}
            </div>

            <PieOficial />
        </HojaCarta>
    );
});

// ── 3) CERTIFICADO DE RESIDENCIA ─────────────────────────────────────────────

export const HojaCertResidencia = forwardRef<HTMLDivElement, HojaProps>(function HojaCertResidencia({ datos: d, numero, config }, ref) {
    const calidad = (d.calidad || "Propietario").toLowerCase();
    const filas = [
        { etiqueta: "Nombre", valor: mayus(d.residente), fuerte: true },
        { etiqueta: "No. de Cédula", valor: d.cedula },
        { etiqueta: "En calidad de", valor: d.calidad || "Propietario" },
        { etiqueta: "Inmueble", valor: inmueble(d) },
        ...(d.desde?.trim() ? [{ etiqueta: "Reside desde", valor: d.desde }] : []),
    ];
    return (
        <HojaCarta ref={ref} id="doc-cert-residencia" lineHeight={1.65}>
            <CabeceraOficial config={config} numero={numero} />
            <TituloOficial titulo="Certificado de residencia" subtitulo="La administración de la copropiedad certifica" margen="6px 0 22px" />

            <p style={{ ...parrafo, marginBottom: "16px" }}>
                En calidad de Administradora y Representante Legal de la <strong style={fuerte}>{config.nombreConjunto}</strong>,
                NIT <strong style={fuerte}>{config.nit}</strong>, con domicilio en {config.direccion},{" "}
                <strong style={fuerte}>CERTIFICO</strong> que:
            </p>

            <CajaDatos filas={filas} margen="0 0 18px" />

            <p style={{ ...parrafo, marginBottom: "12px" }}>
                De acuerdo con los registros de la administración, la persona antes mencionada reside en la{" "}
                <strong style={fuerte}>{config.nombreConjunto}</strong>, en el {inmueble(d)}, en calidad de {calidad}
                {d.desde?.trim() ? <>, desde {d.desde}</> : null}.
            </p>

            <p style={{ ...parrafo, marginBottom: "18px" }}>
                El presente certificado se expide a solicitud del interesado, para {d.destino?.trim() || "los fines que estime conveniente"},
                en {ciudadCorta(config.ciudad)}, el {d.fecha}.
            </p>

            <Nota margen="0 10px 22px">
                Para verificar la autenticidad de este certificado, comuníquese con la administración al correo{" "}
                <span style={{ fontWeight: 800, ...fuerte }}>{config.email}</span> o al teléfono{" "}
                <span style={{ fontWeight: 800, ...fuerte }}>{config.telefono}</span>.
            </Nota>

            <FirmaAdmin url={config.firmaDocumentosUrl} saludo="Cordialmente," espacio={44} margen="8px 0 0" />
            <PieOficial />
        </HojaCarta>
    );
});

// ── 4) CIRCULAR O COMUNICADO GENERAL ─────────────────────────────────────────

type Bloque = { tipo: "p"; texto: string } | { tipo: "li"; texto: string };

function bloquesDeTexto(texto: string): Bloque[] {
    const bloques: Bloque[] = [];
    let buf: string[] = [];
    const volcar = () => { if (buf.length) { bloques.push({ tipo: "p", texto: buf.join("\n") }); buf = []; } };
    for (const linea of (texto || "").split("\n")) {
        const t = linea.trim();
        if (!t) { volcar(); continue; }
        if (/^[-•*]\s+/.test(t)) { volcar(); bloques.push({ tipo: "li", texto: t.replace(/^[-•*]\s+/, "") }); continue; }
        buf.push(t);
    }
    volcar();
    return bloques;
}

export const HojaCircular = forwardRef<HTMLDivElement, HojaProps>(function HojaCircular({ datos: d, numero, config }, ref) {
    const bloques = bloquesDeTexto(d.cuerpo);
    // Agrupa viñetas consecutivas en una sola lista
    const partes: ReactNode[] = [];
    for (let i = 0; i < bloques.length; i++) {
        const b = bloques[i];
        if (b.tipo === "p") {
            partes.push(<p key={i} style={{ ...parrafo, marginBottom: "10px", whiteSpace: "pre-line" }}>{b.texto}</p>);
        } else {
            const items: string[] = [];
            let j = i;
            while (j < bloques.length && bloques[j].tipo === "li") { items.push(bloques[j].texto); j++; }
            partes.push(<Vinetas key={i} items={items} margen="0 0 10px" />);
            i = j - 1;
        }
    }
    return (
        <HojaCarta ref={ref} id="doc-circular" lineHeight={1.65}>
            <CabeceraOficial config={config} numero={numero} />
            <TituloOficial titulo="Circular" subtitulo="Comunicado a la comunidad" margen="2px 0 16px" />

            <CajaDatos margen="0 0 16px" filas={[
                { etiqueta: "Fecha", valor: `${ciudadCorta(config.ciudad)}, ${d.fecha}` },
                { etiqueta: "Para", valor: d.para },
                { etiqueta: "De", valor: "Administración" },
                { etiqueta: "Asunto", valor: mayus(d.asunto), fuerte: true },
            ]} />

            <p style={{ ...parrafo, textAlign: "left", marginBottom: "10px" }}>Cordial saludo,</p>
            {partes}
            <p style={{ ...parrafo, marginBottom: 0 }}>Agradecemos su atención y colaboración.</p>

            <FirmaAdmin url={config.firmaDocumentosUrl} margen="18px 0 0" />
            <PieOficial />
        </HojaCarta>
    );
});

// ── 5) CITACIÓN A ASAMBLEA ───────────────────────────────────────────────────

export const HojaCitacionAsamblea = forwardRef<HTMLDivElement, HojaProps>(function HojaCitacionAsamblea({ datos: d, numero, config }, ref) {
    const tipo = (d.tipoAsamblea || "Ordinaria");
    const puntos = (d.ordenDia || "").split("\n").map(s => s.trim()).filter(Boolean);
    const segunda = d.convocatoria === "Segunda";
    return (
        <HojaCarta ref={ref} id="doc-citacion-asamblea" lineHeight={1.55}>
            <CabeceraOficial config={config} numero={numero} />
            <TituloOficial titulo="Citación a asamblea" subtitulo={`Asamblea General ${tipo} de Propietarios · ${d.convocatoria || "Primera"} convocatoria`} margen="2px 0 14px" />

            <p style={{ ...parrafo, marginBottom: "10px" }}>
                La administración de la <strong style={fuerte}>{config.nombreConjunto}</strong>, de conformidad con la Ley 675 de 2001
                y el reglamento de propiedad horizontal, <strong style={fuerte}>CONVOCA</strong> a todos los propietarios a la
                Asamblea General <strong style={fuerte}>{tipo}</strong> de Propietarios, que se realizará así:
            </p>

            <CajaDatos margen="0 0 12px" filas={[
                { etiqueta: "Fecha", valor: d.fecha, fuerte: true },
                { etiqueta: "Hora", valor: d.hora, fuerte: true },
                { etiqueta: "Lugar", valor: d.lugar },
            ]} />

            <h3 style={{ ...parrafo, textAlign: "left", fontWeight: 800, fontSize: "17px", color: COLOR_DOC.verde, marginBottom: "6px" }}>Orden del día</h3>
            <ol style={{ padding: "0 10px", margin: "0 0 12px" }}>
                {puntos.map((p, i) => (
                    <li key={i} style={{ display: "flex", gap: "12px", alignItems: "flex-start", paddingLeft: "6px" }}>
                        <span style={{ width: "22px", flexShrink: 0, fontWeight: 800, color: COLOR_DOC.verde, textAlign: "right" }}>{i + 1}.</span>
                        <span style={{ flex: 1 }}>{p}</span>
                    </li>
                ))}
            </ol>

            <Nota margen="0 10px 10px">
                <strong style={{ color: COLOR_DOC.verde }}>Tenga en cuenta:</strong>
                <ul style={{ marginTop: "3px", paddingLeft: "16px", listStyle: "disc" }}>
                    <li style={{ display: "list-item" }}>Si no puede asistir, puede otorgar poder escrito a otra persona, adjuntando copia de su cédula.</li>
                    <li style={{ display: "list-item" }}>Para ejercer el derecho al voto debe estar al día en el pago de las cuotas de administración, conforme a la ley.</li>
                    <li style={{ display: "list-item" }}>
                        {segunda
                            ? "Esta es una reunión de segunda convocatoria: se podrá deliberar y decidir con el número plural de propietarios presentes."
                            : "Si no se completa el quórum requerido, la asamblea se realizará en segunda convocatoria, conforme a la ley."}
                    </li>
                </ul>
            </Nota>

            <p style={{ ...parrafo, textAlign: "left" }}>{ciudadCorta(config.ciudad)}, {d.emision}</p>
            <FirmaAdmin url={config.firmaDocumentosUrl} saludo="Cordialmente," espacio={30} margen="8px 0 0" />
            <PieOficial />
        </HojaCarta>
    );
});

// ── 6) MULTA POR INCUMPLIMIENTO DEL MANUAL DE CONVIVENCIA ────────────────────

const BORDE = `1.5px solid ${COLOR_DOC.verde}`;
const etiqueta: CSSProperties = { fontWeight: 800, fontSize: "14.5px", color: COLOR_DOC.verdeOscuro, textTransform: "uppercase" };
const valorBase: CSSProperties = { fontWeight: 500, fontSize: "14.5px", color: COLOR_DOC.azul, textTransform: "uppercase" };

function CampoLinea({ label, valor, ancho, mayusculas = true }: { label: string; valor: string; ancho: number; mayusculas?: boolean }) {
    return (
        <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={etiqueta}>{label}:</span>
            <span style={{
                ...valorBase, textTransform: mayusculas ? "uppercase" : "none", display: "inline-block", minWidth: `${ancho}px`,
                borderBottom: `1px solid ${COLOR_DOC.verdeLinea}`, paddingBottom: "1px", overflowWrap: "anywhere",
            }}>{valor || "\u00A0"}</span>
        </div>
    );
}

export const HojaMultaConvivencia = forwardRef<HTMLDivElement, HojaProps>(function HojaMultaConvivencia({ datos: d, numero, config }, ref) {
    const plazo = aNumero(d.plazo) || 5;
    const evidencia = (d.evidencia || "Registro fílmico").toLowerCase();
    return (
        <HojaCarta ref={ref} id="doc-multa-convivencia" lineHeight={1.55}>
            <CabeceraOficial config={config} numero={numero} />
            <TituloOficial titulo="Multa por convivencia" subtitulo="Requerimiento por incumplimiento del manual de convivencia" margen="2px 0 12px" />

            <p style={{ ...parrafo, marginBottom: "10px" }}>
                De acuerdo con nuestro reglamento de propiedad horizontal escritura pública 1343 del 2002, el manual de
                convivencia y la Ley 675 de 2001 (art. 59), y una vez verificado el incumplimiento que se describe a
                continuación, se impone la siguiente sanción:
            </p>

            <h3 style={{ ...parrafo, textAlign: "left", fontWeight: 800, fontSize: "18.5px", lineHeight: 1.35, color: COLOR_DOC.verde, marginBottom: "8px" }}>
                Normas de convivencia en {config.nombreConjunto}
            </h3>

            <Vinetas margen="0 0 12px" items={[
                <>Todo propietario, residente, arrendatario y visitante debe cumplir el manual de convivencia.</>,
                <>El propietario responde por las sanciones causadas por sus arrendatarios, residentes y visitantes.</>,
                <>Usted puede presentar sus <strong style={fuerte}>descargos por escrito</strong> a la administración dentro de los <strong style={fuerte}>{plazo} días hábiles</strong> siguientes a la entrega de este documento.</>,
                <>Se establece <strong style={fuerte}>MULTA POR INCUMPLIMIENTO DEL MANUAL DE CONVIVENCIA DE {pesos(d.valor)}</strong> &ldquo;{numeroALetras(aNumero(d.valor)).replace(" M/CTE", "")}&rdquo;.</>,
            ]} />

            {/* TABLA DE DATOS */}
            <div style={{ border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", overflow: "hidden", marginBottom: "12px" }}>
                <div style={{ display: "flex" }}>
                    <div style={{ width: "58%", borderRight: BORDE, padding: "8px 14px" }}><CampoLinea label="Fecha" valor={d.fecha} ancho={236} /></div>
                    <div style={{ flex: 1, padding: "8px 14px" }}><CampoLinea label="Hora" valor={d.hora} ancho={100} /></div>
                </div>
                <div style={{ display: "flex", borderTop: BORDE }}>
                    <div style={{ width: "27%", borderRight: BORDE, padding: "8px 14px" }}><CampoLinea label="Torre" valor={d.torre} ancho={70} mayusculas={false} /></div>
                    <div style={{ width: "31%", borderRight: BORDE, padding: "8px 14px" }}><CampoLinea label="Apartamento" valor={d.apartamento} ancho={46} /></div>
                    <div style={{ flex: 1, padding: "8px 14px", minWidth: 0 }}>
                        <span style={etiqueta}>Residente:</span>
                        <p style={{ ...valorBase, borderBottom: `1px solid ${COLOR_DOC.verdeLinea}`, paddingBottom: "1px", marginTop: "2px", overflowWrap: "anywhere" }}>{d.residente || "\u00A0"}</p>
                    </div>
                </div>
                <div style={{ borderTop: BORDE, padding: "8px 14px" }}>
                    <span style={etiqueta}>Norma infringida:</span>
                    <p style={{ ...valorBase, marginTop: "2px", overflowWrap: "anywhere" }}>{d.norma}</p>
                </div>
                <div style={{ borderTop: BORDE, padding: "8px 14px 9px" }}>
                    <span style={etiqueta}>Motivo de la multa:</span>
                    <p style={{ ...valorBase, marginTop: "2px", lineHeight: 1.55, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{d.motivo}</p>
                </div>
            </div>

            <p style={{ ...parrafo, marginBottom: "6px" }}>
                Este documento será entregado al infractor y, en caso de que sea arrendatario, se envía copia al propietario
                ya que esta multa es causada al apartamento.
            </p>
            <p style={{ ...parrafo, marginBottom: 0 }}>
                Se envía {evidencia} de la situación por la cual fue la multa al responsable.
            </p>

            <FirmaAdmin url={config.firmaDocumentosUrl} margen="14px 0 0" espacio={28} />
            <PieOficial />
        </HojaCarta>
    );
});

// ── 7) LISTADO POR TORRE Y APARTAMENTO ───────────────────────────────────────
// Una hoja carta por torre (si una torre tiene muchos apartamentos, o dos líneas por apartamento,
// se reparte en varias hojas). Las torres y los apartamentos salen de Configuración › Torres/Bloques
// y los nombres de Residentes. Las columnas, las opciones y los datos escritos los arma la
// administradora en el formulario (ver EditorListado y lib/listadoPropietarios.ts).

const ALTO_FILA = 24;
const PESO_COL: Record<TipoCol, string> = { texto: "2fr", numero: "0.95fr", dinero: "1.35fr", casilla: "0.95fr", firma: "2.6fr" };

const plantillaColumnas = (cfg: CfgListado) =>
    ["minmax(84px, 1.2fr)", ...(cfg.nombre ? [`minmax(0, ${cfg.cols.length >= 4 ? "3.8fr" : "3.2fr"})`] : []), ...cfg.cols.map((c) => `minmax(0, ${PESO_COL[c.tipo]})`)].join(" ");
/** Cantidad de letras que caben en una línea del nombre antes de achicar la letra. */
const lineasDe = (cfg: CfgListado): (1 | 2)[] => (cfg.dosLineas ? [1, 2] : [1]);
const letrasNombre = (cfg: CfgListado) => (cfg.dosLineas ? 22 : cfg.cols.length >= 4 ? 20 : 34);

function TituloListado({ titulo }: { titulo: string }) {
    const t = (titulo || "").trim();
    const tamano = t.length <= 40 ? 24 : t.length <= 70 ? 20 : 17;   // los títulos largos se achican para no ocupar 3 líneas
    return (
        <div style={{ margin: "0 0 10px", padding: "0 10px", textAlign: "center" }}>
            <h2 style={{ fontWeight: 800, fontSize: `${tamano}px`, lineHeight: 1.2, color: COLOR_DOC.azul, textTransform: "uppercase", overflowWrap: "anywhere" }}>
                {t || "\u00A0"}
            </h2>
        </div>
    );
}

function BandaTorre({ torre, continuacion }: { torre: string; continuacion: boolean }) {
    return (
        <div style={{
            display: "flex", alignItems: "baseline", justifyContent: "center", gap: "10px", margin: "0 0 8px",
            background: COLOR_DOC.verdeSuave, border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", padding: "5px 14px",
        }}>
            <span style={{ fontWeight: 800, fontSize: "16px", letterSpacing: "0.14em", color: COLOR_DOC.verdeOscuro, textTransform: "uppercase" }}>
                Torre {numeroTorre(torre)}
            </span>
            {continuacion && <span style={{ fontStyle: "italic", fontWeight: 500, fontSize: "12px", color: COLOR_DOC.texto }}>(continuación)</span>}
        </div>
    );
}

const celdaBase: CSSProperties = { padding: "0 8px", display: "flex", alignItems: "center", minWidth: 0 };
const alineacionCol = (t: TipoCol): CSSProperties["justifyContent"] =>
    t === "texto" ? "flex-start" : t === "dinero" ? "flex-end" : "center";

function Casilla({ marcada }: { marcada: boolean }) {
    return (
        <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "15px", height: "15px", border: `1.5px solid ${COLOR_DOC.verde}`, borderRadius: "3px", background: "#fff" }}>
            {marcada && (
                <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true">
                    <path d="M2 6.5 L5 9.5 L10 3" stroke={COLOR_DOC.azul} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            )}
        </span>
    );
}

function ValorCelda({ col, valor }: { col: ColListado; valor: string }) {
    if (col.tipo === "firma") return null;
    if (col.tipo === "casilla") return <Casilla marcada={valor === "1"} />;
    if (col.tipo === "numero") return valor ? <span style={{ fontWeight: 800, fontSize: "13px", color: COLOR_DOC.azul }}>{soloDigitos(valor)}</span> : null;
    if (col.tipo === "dinero") return valor ? <span style={{ fontWeight: 700, fontSize: "12px", color: COLOR_DOC.azul, whiteSpace: "nowrap" }}>${miles(Number(soloDigitos(valor)))}</span> : null;
    return valor ? (
        <span style={{ fontWeight: 600, fontSize: "10.5px", lineHeight: 1.1, color: COLOR_DOC.azul, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflowWrap: "anywhere" }}>{valor}</span>
    ) : null;
}

function EtiquetaLinea({ texto }: { texto: string }) {
    return <span style={{ fontSize: "8px", fontWeight: 800, letterSpacing: "0.06em", color: COLOR_DOC.texto, opacity: 0.75, marginRight: "5px", flexShrink: 0 }}>{texto}</span>;
}

function TablaListado({ torre, aptos, cfg, vals, nombres }: {
    torre: string; aptos: string[]; cfg: CfgListado; vals: ValsListado; nombres: Map<string, string>;
}) {
    const plantilla = plantillaColumnas(cfg);
    const lineas = lineasDe(cfg);
    const textoCabecera: CSSProperties = { fontWeight: 800, fontSize: "11px", letterSpacing: "0.04em", textTransform: "uppercase", lineHeight: 1.15, overflowWrap: "anywhere" };
    const divisorCab = "1px solid rgba(255,255,255,0.45)";
    // Todos los nombres de la hoja con el mismo tamaño: si alguno es largo, todos se achican juntos.
    const nombreDe = (apto: string, l: 1 | 2) =>
        ((vals[claveApto(torre, apto, l)]?.[COL_NOMBRE] || (l === 1 ? nombres.get(claveNombre(torre, apto)) || "" : "")).trim());
    const nombreChico = aptos.some((a) => lineasDe(cfg).some((l) => nombreDe(a, l).length > letrasNombre(cfg)));
    return (
        <div style={{ border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", overflow: "hidden" }}>
            <div style={{ display: "grid", gridTemplateColumns: plantilla, background: COLOR_DOC.verde, color: "#fff", minHeight: "28px" }}>
                <div style={{ ...celdaBase, justifyContent: "center", padding: "4px 6px" }}><span style={{ ...textoCabecera, fontSize: "10.5px", textAlign: "center" }}>Torre - Apto</span></div>
                {cfg.nombre && (
                    <div style={{ ...celdaBase, borderLeft: divisorCab, padding: "4px 8px" }}><span style={textoCabecera}>Nombre del propietario</span></div>
                )}
                {cfg.cols.map((c) => (
                    <div key={c.id} style={{ ...celdaBase, borderLeft: divisorCab, justifyContent: "center", textAlign: "center", padding: "4px 3px" }}>
                        <span style={{ ...textoCabecera, overflowWrap: "break-word", fontSize: c.nombre.length > 12 ? "9.5px" : c.nombre.length > 8 ? "10px" : "11px" }}>{c.nombre || "\u00A0"}</span>
                    </div>
                ))}
            </div>
            {aptos.map((apto, i) => {
                const fondo = i % 2 === 1 ? COLOR_DOC.verdeSuave : "#fff";
                const nombreDb = nombres.get(claveNombre(torre, apto)) || "";
                return (
                    <div key={apto} style={{ display: "grid", gridTemplateColumns: plantilla, background: fondo, borderTop: `1px solid ${COLOR_DOC.verdeLinea}` }}>
                        <div style={{ ...celdaBase, gridColumn: 1, gridRow: `1 / span ${lineas.length}`, justifyContent: "center" }}>
                            <span style={{ fontWeight: 800, fontSize: "13px", color: COLOR_DOC.verdeOscuro, whiteSpace: "nowrap" }}>{numeroTorre(torre)} – {apto}</span>
                        </div>
                        {lineas.map((l) => {
                            const fila = vals[claveApto(torre, apto, l)] || {};
                            const nombre = (fila[COL_NOMBRE] || (l === 1 ? nombreDb : "")).trim();
                            const borde = l === 2 ? `1px dashed ${COLOR_DOC.verdeLinea}` : undefined;
                            return (
                                <React.Fragment key={l}>
                                    {cfg.nombre && (
                                        <div style={{ ...celdaBase, height: `${ALTO_FILA}px`, borderLeft: `1px solid ${COLOR_DOC.verdeLinea}`, borderTop: borde }}>
                                            {cfg.dosLineas && <EtiquetaLinea texto={l === 1 ? "PROP." : "ARREND."} />}
                                            <span style={{
                                                fontWeight: 600, fontSize: nombreChico ? "10.5px" : "12.5px", lineHeight: nombreChico ? 1.12 : 1.15, color: COLOR_DOC.azul, textTransform: "uppercase",
                                                overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflowWrap: "anywhere", minWidth: 0,
                                            }}>{nombre}</span>
                                        </div>
                                    )}
                                    {cfg.cols.map((c) => (
                                        <div key={c.id} style={{ ...celdaBase, height: `${ALTO_FILA}px`, justifyContent: alineacionCol(c.tipo), borderLeft: `1px solid ${COLOR_DOC.verdeLinea}`, borderTop: borde }}>
                                            <ValorCelda col={c} valor={fila[c.id] || ""} />
                                        </div>
                                    ))}
                                </React.Fragment>
                            );
                        })}
                    </div>
                );
            })}
        </div>
    );
}

function FilaTotal({ etiqueta, cfg, total, fuerte }: { etiqueta: string; cfg: CfgListado; total: (c: ColListado) => number; fuerte?: boolean }) {
    const anchoEtiqueta = 1 + (cfg.nombre ? 1 : 0);
    const fondo = fuerte ? COLOR_DOC.verde : COLOR_DOC.verdeSuave;
    const color = fuerte ? "#fff" : COLOR_DOC.verdeOscuro;
    return (
        <div style={{
            display: "grid", gridTemplateColumns: plantillaColumnas(cfg), height: `${ALTO_FILA}px`, marginTop: fuerte ? "0" : "6px",
            background: fondo, border: `2px solid ${COLOR_DOC.verde}`, borderRadius: "8px", color,
        }}>
            <div style={{ ...celdaBase, gridColumn: `1 / span ${anchoEtiqueta}`, justifyContent: "flex-end" }}>
                <span style={{ fontWeight: 800, fontSize: "11.5px", letterSpacing: "0.08em", textTransform: "uppercase" }}>{etiqueta}</span>
            </div>
            {cfg.cols.map((c) => (
                <div key={c.id} style={{ ...celdaBase, justifyContent: "center" }}>
                    {c.suma && c.tipo !== "texto" && c.tipo !== "firma" && (
                        <span style={{ fontWeight: 800, fontSize: "12.5px", whiteSpace: "nowrap" }}>{textoTotal(c, total(c))}</span>
                    )}
                </div>
            ))}
        </div>
    );
}

function FirmasListado({ config }: { config: ConfigGlobal }) {
    // Mismo alto en ambos bloques: si alguna firma es imagen, las dos líneas quedan alineadas.
    const alto = config.firmaDocumentosUrl || config.firmaContadorUrl ? 52 : 38;
    const bloque = (url: string | null | undefined, rotulo: string) => (
        <div style={{ flex: 1, minWidth: 0 }}>
            <EspacioFirma url={url} alto={alto} alineacion="center" />
            <div style={{ borderTop: `1.5px solid ${COLOR_DOC.azul}`, paddingTop: "4px", textAlign: "center" }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "13px", color: COLOR_DOC.azul, textTransform: "uppercase" }}>{rotulo}</p>
            </div>
        </div>
    );
    return (
        <div style={{ display: "flex", gap: "64px", padding: "0 28px", margin: "10px 0 0" }}>
            {bloque(config.firmaDocumentosUrl, "Firma del Administrador")}
            {bloque(config.firmaContadorUrl, "Firma del Contador")}
        </div>
    );
}

export const HojaListadoPropietarios = forwardRef<HTMLDivElement, HojaProps>(function HojaListadoPropietarios({ datos: d, numero, config, residentes }, ref) {
    const cfg = useMemo(() => leerCfg(d.cfg), [d.cfg]);
    const vals = useMemo(() => leerVals(d.vals), [d.vals]);
    const paginas = useMemo(() => paginasListado(config.estructuraTorres, cfg), [config.estructuraTorres, cfg]);
    const nombres = useMemo(() => nombresPorUnidad(residentes), [residentes]);
    const conTotales = hayTotales(cfg);
    const torres = useMemo(() => torresActivas(config.estructuraTorres, cfg), [config.estructuraTorres, cfg]);
    const totalGeneral = (c: ColListado) =>
        torres.reduce((acc, t) => acc + totalColumna(c, vals, t, aptosDeTorre(config.estructuraTorres, t), cfg.dosLineas), 0);

    return (
        <div ref={ref} id="doc-listado-propietarios" style={{ display: "flex", flexDirection: "column", gap: "28px", width: ANCHO_HOJA }}>
            {paginas.map((pg, i) => (
                <div key={`${pg.torre}-${i}`} style={{ boxShadow: "0 18px 50px -18px rgba(0,0,0,0.6)" }}>
                    <HojaCarta id={`doc-listado-propietarios-${i + 1}`} lineHeight={1.4}>
                        <CabeceraOficial config={config} numero={numero} />
                        <TituloListado titulo={d.titulo} />
                        <BandaTorre torre={pg.torre} continuacion={pg.continuacion} />
                        <TablaListado torre={pg.torre} aptos={pg.aptos} cfg={cfg} vals={vals} nombres={nombres} />
                        {conTotales && pg.ultimaDeTorre && (
                            <FilaTotal etiqueta={`Total Torre ${numeroTorre(pg.torre)}`} cfg={cfg}
                                total={(c) => totalColumna(c, vals, pg.torre, pg.todosLosAptos, cfg.dosLineas)} />
                        )}
                        {conTotales && i === paginas.length - 1 && torres.length > 1 && (
                            <div style={{ marginTop: "6px" }}><FilaTotal etiqueta="Total general" cfg={cfg} total={totalGeneral} fuerte /></div>
                        )}
                        {cfg.firmas && <FirmasListado config={config} />}
                        <PieOficial pagina={i + 1} total={paginas.length} />
                    </HojaCarta>
                </div>
            ))}
        </div>
    );
});

// ── Mapa tipo → hoja ─────────────────────────────────────────────────────────

export const HOJAS: Record<string, React.ForwardRefExoticComponent<HojaProps & React.RefAttributes<HTMLDivElement>>> = {
    carta_cobro: HojaCartaCobro,
    acuerdo_pago: HojaAcuerdoPago,
    cert_residencia: HojaCertResidencia,
    circular: HojaCircular,
    citacion_asamblea: HojaCitacionAsamblea,
    multa_convivencia: HojaMultaConvivencia,
    [TIPO_LISTADO]: HojaListadoPropietarios,
};

// ── Visor (vista previa + imprimir + PDF) ────────────────────────────────────

export default function VisorPlantilla({ tipo, datos, numero, onClose }: {
    tipo: string; datos: Datos; numero: number; onClose: () => void;
}) {
    const { config } = useConfigGlobal();
    const acento = config.colorAcento;
    const printRef = useRef<HTMLDivElement>(null);
    // El Listado de Propietarios es de varias hojas (una por torre) y lee los nombres de Residentes.
    const esListado = tipo === TIPO_LISTADO;
    const [residentes, setResidentes] = useState<ResidenteLista[] | null>(null);
    const [errorResidentes, setErrorResidentes] = useState(false);
    useEffect(() => {
        if (!esListado) return;
        let vivo = true;
        supabase.from("residentes").select("torre, apartamento, nombre").then(({ data, error }) => {
            if (!vivo) return;
            if (error) { setErrorResidentes(true); setResidentes([]); } else setResidentes((data as ResidenteLista[]) || []);
        });
        return () => { vivo = false; };
    }, [esListado]);
    const { contentRef, zoom, necesitaZoom, altoContenido, acercar, alejar, restablecer, ZOOM_MIN, ZOOM_MAX } = useDocZoom(ANCHO_HOJA);

    const def = MAPA_NUEVAS[tipo];
    const Hoja = HOJAS[tipo];
    if (!def || !Hoja) return null;

    const num = String(numero).padStart(4, "0");
    const quien = def.destinatario(datos);
    const handlePrint = () => {
        const raiz = printRef.current;
        if (!raiz || (esListado && residentes === null)) return;   // el listado espera a tener los nombres
        const titulo = `${def.label} Nº ${numero}`;
        const hojas = Array.from(raiz.querySelectorAll<HTMLElement>(".hoja-carta"));
        if (hojas.length > 0) imprimirHojas(hojas, titulo);   // documento de varias hojas
        else imprimirHoja(raiz, titulo);
    };

    return (
        <div className="fixed inset-0 bg-[#0a0c0e]/95 backdrop-blur-md z-[300] flex flex-col items-center p-3 sm:p-4 md:p-6 overflow-y-auto no-scrollbar">
            <DocumentToolbar
                acento={acento}
                icon={def.icono(17)}
                titulo={def.label}
                subtitulo={`N.º ${num}${quien ? ` · ${quien}` : ""}`}
                onPrint={handlePrint}
                onClose={onClose}
            />

            <div className="w-full max-w-4xl flex-1 flex flex-col items-center animate-in zoom-in-95 duration-500 pb-24">
                {esListado && errorResidentes && (
                    <p className="no-print mb-3 text-center text-xs font-bold text-amber-300">
                        No se pudieron cargar los nombres de los propietarios. Cierra y vuelve a abrir el documento antes de imprimir.
                    </p>
                )}
                <div className="overflow-auto w-full no-scrollbar" style={altoContenido ? { height: altoContenido * zoom } : undefined}>
                    <div style={{ width: ANCHO_HOJA * zoom, minWidth: "100%", display: "flex", justifyContent: "center" }}>
                        <div style={{ width: ANCHO_HOJA, transform: `scale(${zoom})`, transformOrigin: "top center", flexShrink: 0 }}>
                            <div ref={contentRef}>
                                <div style={esListado ? undefined : { boxShadow: "0 18px 50px -18px rgba(0,0,0,0.6)" }}>
                                    <Hoja ref={printRef} datos={datos} numero={numero} config={config} residentes={residentes} />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <p className="no-print mt-6 text-center text-[10px] text-slate-500/60 font-black uppercase tracking-[0.4em]">
                    Vista de documento finalizada
                </p>
            </div>

            {necesitaZoom && (
                <div className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1 bg-[#111114]/95 backdrop-blur border border-white/10 rounded-lg shadow-2xl px-2 py-2">
                    <button onClick={alejar} disabled={zoom <= ZOOM_MIN} className="p-2.5 rounded-lg text-white disabled:text-slate-600 active:bg-white/10 transition-colors" aria-label="Alejar">
                        <ZoomOut size={18} />
                    </button>
                    <button onClick={restablecer} className="px-3 py-2.5 rounded-lg text-white text-xs font-black tabular-nums min-w-[3.5rem] text-center active:bg-white/10 transition-colors" aria-label="Restablecer zoom" title="Ajustar a pantalla">
                        {Math.round(zoom * 100)}%
                    </button>
                    <button onClick={acercar} disabled={zoom >= ZOOM_MAX} className="p-2.5 rounded-lg text-white disabled:text-slate-600 active:bg-white/10 transition-colors" aria-label="Acercar">
                        <ZoomIn size={18} />
                    </button>
                    <div className="w-px h-6 bg-white/15 mx-1" />
                    <button onClick={restablecer} className="p-2.5 rounded-lg active:bg-white/10 transition-colors" style={{ color: acento }} aria-label="Ajustar a pantalla" title="Ajustar a pantalla">
                        <Maximize2 size={16} />
                    </button>
                </div>
            )}
        </div>
    );
}