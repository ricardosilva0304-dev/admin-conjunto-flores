// ─────────────────────────────────────────────────────────────────────────
// documentActions.ts
// Funciones reutilizables de "acciones sobre documentos" (recibos,
// comprobantes, estados de cuenta, etc). A diferencia de un simple adorno,
// cada función aquí ejecuta una acción real del navegador:
//   • compartirArchivo   -> Web Share API nativa (comparte el PDF real)
//   • compartirWhatsApp  -> abre WhatsApp con el mensaje ya redactado
//   • enviarPorCorreo    -> abre el cliente de correo del usuario con
//                            destinatario, asunto y cuerpo prellenados
//   • copiarResumen      -> copia un resumen del documento al portapapeles
// Todas funcionan de inmediato, sin necesitar backend ni credenciales.
// ─────────────────────────────────────────────────────────────────────────

export interface DatosCompartir {
  titulo: string;        // Ej: "Recibo de Caja RC-0231"
  resumen: string;       // Texto plano con los datos clave del documento
  telefono?: string;     // Teléfono del destinatario (para WhatsApp), opcional
  email?: string;        // Correo del destinatario, opcional
}

/** Limpia un número de teléfono colombiano a formato internacional para wa.me */
function limpiarTelefono(telefono?: string): string {
  if (!telefono) return "";
  const soloDigitos = telefono.replace(/\D/g, "");
  if (!soloDigitos) return "";
  // Si ya trae indicativo de país (11+ dígitos) se respeta; si no, se asume Colombia (+57)
  if (soloDigitos.length > 10) return soloDigitos;
  return `57${soloDigitos}`;
}

/**
 * Comparte un archivo (ej. el PDF ya generado) usando la Web Share API nativa
 * del dispositivo (funciona en Chrome/Safari móvil y la mayoría de navegadores
 * de escritorio modernos). Si el navegador no soporta compartir archivos,
 * regresa `false` para que el llamador use un método alterno (WhatsApp/correo).
 */
export async function compartirArchivo(file: File, datos: DatosCompartir): Promise<boolean> {
  try {
    const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean; share?: (data: ShareData) => Promise<void> };
    if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
      await nav.share({ title: datos.titulo, text: datos.resumen, files: [file] });
      return true;
    }
  } catch (err) {
    // El usuario canceló el diálogo de compartir, o el navegador lo rechazó silenciosamente.
    if ((err as Error)?.name !== "AbortError") console.error("Error al compartir:", err);
  }
  return false;
}

/** Abre WhatsApp (app o web) con el mensaje del documento ya redactado. */
export function compartirWhatsApp(datos: DatosCompartir) {
  const numero = limpiarTelefono(datos.telefono);
  const texto = encodeURIComponent(`*${datos.titulo}*\n\n${datos.resumen}`);
  const url = numero ? `https://wa.me/${numero}?text=${texto}` : `https://wa.me/?text=${texto}`;
  window.open(url, "_blank", "noopener,noreferrer");
}

/** Abre el cliente de correo predeterminado con destinatario, asunto y cuerpo prellenados. */
export function enviarPorCorreo(datos: DatosCompartir) {
  const asunto = encodeURIComponent(datos.titulo);
  const cuerpo = encodeURIComponent(`${datos.resumen}\n\n(Recuerda adjuntar el PDF que acabas de descargar con "Guardar PDF")`);
  const destinatario = datos.email ? encodeURIComponent(datos.email) : "";
  window.location.href = `mailto:${destinatario}?subject=${asunto}&body=${cuerpo}`;
}

/** Copia el resumen del documento al portapapeles. Devuelve true si tuvo éxito. */
export async function copiarResumen(datos: DatosCompartir): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(`${datos.titulo}\n\n${datos.resumen}`);
    return true;
  } catch (err) {
    console.error("Error al copiar al portapapeles:", err);
    return false;
  }
}

/**
 * Acción "todo en uno" para el botón Compartir: intenta compartir el archivo
 * nativamente (con el PDF adjunto); si el navegador no lo soporta, cae en
 * WhatsApp con el resumen de texto. Siempre hace algo real y visible.
 */
export async function compartirDocumento(datos: DatosCompartir, file?: File | null) {
  if (file) {
    const ok = await compartirArchivo(file, datos);
    if (ok) return "compartido";
  }
  compartirWhatsApp(datos);
  return "whatsapp";
}
