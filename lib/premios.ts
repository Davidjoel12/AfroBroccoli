// ============================================================================
// Premios y correos transaccionales.
//
// `nuevoFolio` genera el comprobante del premio. Las plantillas de abajo arman
// el HTML + texto de:
//   - el aviso cuando al cliente le falta 1 sello,
//   - la felicitación de cumpleaños.
//
// Este archivo no importa nada del servidor: lo usan las rutas /api/aviso y
// /api/premio, el cron de cumpleaños y el escáner.
// ============================================================================

import { claveDia, MESES, ZONA_HORARIA } from "./fechas";
import type { IdiomaCorreo } from "./idiomas";

/** Texto que se usa si el admin todavía no personalizó el correo de cumpleaños. */
export const MENSAJE_CUMPLEANOS_POR_DEFECTO =
  "Todo el equipo de AfroBroccoli te desea un día hermoso.";

export const MENSAJE_CUMPLEANOS_POR_DEFECTO_EN =
  "The whole AfroBroccoli team wishes you a wonderful day.";

export type TextosCumpleanos = {
  etiqueta: string;
  titulo: (nombre: string) => string;
  asunto: (nombre: string) => string;
  destacadoEtiqueta: string;
  destacado: string;
  detalle: string;
  boton: string;
  pie: string;
  etiquetaTarjeta: string;
  firma: string;
};

/** Textos fijos del correo de cumpleaños según el idioma de la clienta. */
export function textosCumpleanos(idioma: IdiomaCorreo): TextosCumpleanos {
  if (idioma === "en") {
    return {
      etiqueta: "Happy birthday",
      titulo: (nombre) => `Happy birthday, ${nombre}!`,
      asunto: (nombre) => `Happy birthday, ${nombre}! 🎉`,
      destacadoEtiqueta: "A hug from the team",
      destacado: "Thank you for being part of our community",
      detalle: "We'll be waiting for you at the salon to celebrate.",
      boton: "View my card",
      pie: "With love, the AfroBroccoli team.",
      etiquetaTarjeta: "Your card",
      firma: "With love,\nAfroBroccoli team",
    };
  }

  return {
    etiqueta: "Feliz cumpleaños",
    titulo: (nombre) => `¡Feliz cumpleaños, ${nombre}!`,
    asunto: (nombre) => `¡Feliz cumpleaños, ${nombre}! 🎉`,
    destacadoEtiqueta: "Un abrazo del equipo",
    destacado: "Gracias por ser parte de nuestra comunidad",
    detalle: "Te esperamos en el salón para celebrarte.",
    boton: "Ver mi tarjeta",
    pie: "Con cariño, equipo AfroBroccoli.",
    etiquetaTarjeta: "Tu tarjeta",
    firma: "Con cariño,\nEquipo AfroBroccoli",
  };
}

export type DatosPremio = {
  folio: string;
  nombre: string;
  codigo: string;
  correo: string;
  recompensa: string;
  meta: number;
  /** Origen absoluto del sitio (https://afrobroccoli.vercel.app). */
  origen: string;
  fecha?: Date;
};

/**
 * Folio legible para el salón: AB-1001-20261022-7F3K
 * Se genera una sola vez, antes de enviar, para que un reintento use el mismo.
 */
export function nuevoFolio(codigo: string, fecha = new Date()) {
  const dia = claveDia(fecha).replace(/-/g, "");
  const azar = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${codigo}-${dia}-${azar}`;
}

/**
 * Separa "AfroBroccoli <correo@dominio.com>" en nombre y correo.
 * Si solo viene el correo, el nombre por defecto es el del salón.
 */
export function parsearRemitente(valor: string) {
  const texto = valor.trim();
  const conNombre = texto.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (conNombre) {
    return {
      nombre: conNombre[1] || "AfroBroccoli",
      correo: conNombre[2].trim(),
    };
  }
  return { nombre: "AfroBroccoli", correo: texto };
}

function escaparHtml(texto: string) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fechaLarga(fecha: Date) {
  return fecha.toLocaleDateString("es-PA", {
    timeZone: ZONA_HORARIA,
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function construirCorreoPremio(datos: DatosPremio) {
  const fecha = datos.fecha ?? new Date();
  const urlTarjeta = `${datos.origen.replace(/\/$/, "")}/c/${encodeURIComponent(datos.codigo)}`;
  const nombre = escaparHtml(datos.nombre);
  const recompensa = escaparHtml(datos.recompensa);
  const folio = escaparHtml(datos.folio);
  const dia = fechaLarga(fecha);

  const asunto = `¡Felicitaciones, ${datos.nombre}! Tu premio en AfroBroccoli te espera`;

  const texto = [
    `¡Felicitaciones, ${datos.nombre}!`,
    "",
    `Completaste tus ${datos.meta} sellos y ganaste: ${datos.recompensa}.`,
    "",
    "Mostrá este correo en el salón para reclamar tu premio.",
    "",
    `Folio: ${datos.folio}`,
    `Cliente: ${datos.nombre}`,
    `Código: ${datos.codigo}`,
    `Fecha: ${dia}`,
    "",
    `Tu contador de sellos volvió a 0, así que ya podés empezar a juntar para el próximo premio.`,
    "",
    `Tu tarjeta: ${urlTarjeta}`,
    "",
    "AfroBroccoli",
  ].join("\n");

  const html = `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:0;background:#FFF8EE;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF8EE;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid rgba(34,27,25,0.12);">
            <tr>
              <td style="background:#221B19;padding:28px 24px;text-align:center;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#FFF8EE;">AfroBroccoli</p>
                <p style="margin:6px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#FF66C4;letter-spacing:1px;text-transform:uppercase;">Premio ganado</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 24px 8px;text-align:center;">
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#221B19;">¡Felicitaciones, ${nombre}!</h1>
                <p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#6B5F5A;">
                  Completaste tus ${datos.meta} sellos. Ya podés reclamar tu premio.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#6FC22D1A;border:1px solid #6FC22D66;border-radius:12px;">
                  <tr>
                    <td style="padding:18px 20px;text-align:center;">
                      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#4E8C1F;">Tu premio</p>
                      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#221B19;">${recompensa}</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 20px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px dashed rgba(34,27,25,0.25);border-radius:12px;">
                  <tr>
                    <td style="padding:16px 20px;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#6B5F5A;line-height:1.8;">
                      <strong style="color:#221B19;">Folio:</strong> ${folio}<br />
                      <strong style="color:#221B19;">Cliente:</strong> ${nombre}<br />
                      <strong style="color:#221B19;">Código:</strong> ${escaparHtml(datos.codigo)}<br />
                      <strong style="color:#221B19;">Fecha:</strong> ${escaparHtml(dia)}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px;text-align:center;">
                <p style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#6B5F5A;">
                  <strong style="color:#221B19;">Mostrá este correo en el salón para reclamar tu premio.</strong><br />
                  Es tu comprobante: traelo abierto o impreso.
                </p>
                <a href="${escaparHtml(urlTarjeta)}" style="display:inline-block;background:#FF66C4;color:#221B19;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:999px;">
                  Ver mi tarjeta
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 24px;background:#FFF8EE;border-top:1px solid rgba(34,27,25,0.1);text-align:center;">
                <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6B5F5A;">
                  Tu contador de sellos volvió a 0: ya podés empezar a juntar para el próximo premio.
                </p>
                <p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6B5F5A;">
                  AfroBroccoli
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { asunto, html, texto };
}

export type DatosAviso = {
  nombre: string;
  codigo: string;
  correo: string;
  recompensa: string;
  meta: number;
  sellos: number;
  /** Origen absoluto del sitio (https://afrobroccoli.vercel.app). */
  origen: string;
  fecha?: Date;
};

export type DatosCumpleanos = {
  nombre: string;
  codigo: string;
  correo: string;
  /** Mensaje editable del cuerpo en el idioma del correo. */
  mensaje?: string;
  /** Idioma del correo: español o inglés. */
  idioma?: IdiomaCorreo;
  /** Origen absoluto del sitio (https://afrobroccoli.vercel.app). */
  origen: string;
  fecha?: Date;
};

type Plantilla = {
  etiqueta: string;
  titulo: string;
  intro: string;
  destacadoEtiqueta: string;
  destacado: string;
  detalle?: string;
  urlTarjeta: string;
  acento: string;
  pie: string;
  boton?: string;
  idioma?: IdiomaCorreo;
};

function conSaltos(texto: string) {
  return escaparHtml(texto).replace(/\n/g, "<br />");
}

function plantillaCorreo(p: Plantilla) {
  const etiqueta = escaparHtml(p.etiqueta);
  const titulo = escaparHtml(p.titulo);
  const intro = conSaltos(p.intro);
  const destacadoEtiqueta = escaparHtml(p.destacadoEtiqueta);
  const destacado = escaparHtml(p.destacado);
  const detalle = p.detalle ? conSaltos(p.detalle) : "";
  const urlTarjeta = escaparHtml(p.urlTarjeta);
  const pie = escaparHtml(p.pie);
  const boton = escaparHtml(p.boton ?? "Ver mi tarjeta");
  const idioma = p.idioma ?? "es";

  return `<!doctype html>
<html lang="${idioma}">
  <body style="margin:0;padding:0;background:#FFF8EE;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF8EE;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid rgba(34,27,25,0.12);">
            <tr>
              <td style="background:#221B19;padding:28px 24px;text-align:center;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:26px;color:#FFF8EE;">AfroBroccoli</p>
                <p style="margin:6px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:${p.acento};letter-spacing:1px;text-transform:uppercase;">${etiqueta}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 24px 8px;text-align:center;">
                <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#221B19;">${titulo}</h1>
                <p style="margin:12px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#6B5F5A;">
                  ${intro}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 24px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${p.acento}1A;border:1px solid ${p.acento}66;border-radius:12px;">
                  <tr>
                    <td style="padding:18px 20px;text-align:center;">
                      <p style="margin:0 0 4px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${p.acento};">${destacadoEtiqueta}</p>
                      <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#221B19;">${destacado}</p>
                      ${detalle ? `<p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#6B5F5A;">${detalle}</p>` : ""}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 24px 24px;text-align:center;">
                <a href="${urlTarjeta}" style="display:inline-block;background:${p.acento};color:#221B19;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;text-decoration:none;padding:12px 22px;border-radius:999px;">
                  ${boton}
                </a>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 24px;background:#FFF8EE;border-top:1px solid rgba(34,27,25,0.1);text-align:center;">
                <p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#6B5F5A;">
                  ${pie}
                </p>
                <p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#6B5F5A;">
                  AfroBroccoli
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Correo que sale al quedar a 1 sello de la meta. No lleva folio: el premio
 * todavía no está ganado, solo se avisa que el próximo sello lo desbloquea.
 */
export function construirCorreoAviso(datos: DatosAviso) {
  const urlTarjeta = `${datos.origen.replace(/\/$/, "")}/c/${encodeURIComponent(datos.codigo)}`;
  const faltan = Math.max(datos.meta - datos.sellos, 0);
  const textoFaltan = faltan === 1 ? "1 sello" : `${faltan} sellos`;

  const asunto = `¡Te falta ${textoFaltan}, ${datos.nombre}! Tu premio en AfroBroccoli te espera`;

  const texto = [
    `¡Vas muy bien, ${datos.nombre}!`,
    "",
    `Ya tenés ${datos.sellos} de ${datos.meta} sellos en tu tarjeta.`,
    `Te falta ${textoFaltan} para ganar: ${datos.recompensa}.`,
    "",
    "Tu próximo sello es el premio. Te esperamos en AfroBroccoli.",
    "",
    `Tu tarjeta: ${urlTarjeta}`,
    "",
    "AfroBroccoli",
  ].join("\n");

  const html = plantillaCorreo({
    etiqueta: "Casi premio",
    titulo: `¡Te falta ${textoFaltan}, ${datos.nombre}!`,
    intro: `Ya tenés ${datos.sellos} de ${datos.meta} sellos. El próximo sello desbloquea tu premio.`,
    destacadoEtiqueta: "Tu premio",
    destacado: datos.recompensa,
    detalle: `Llevás ${datos.sellos}/${datos.meta} sellos. ¡Ya casi lo tenés!`,
    urlTarjeta,
    acento: "#6FC22D",
    pie: "Tu próximo sello es el premio. Te esperamos en AfroBroccoli.",
  });

  return { asunto, html, texto };
}

export type DatosRecordatorioMembresia = {
  nombre: string;
  codigo: string;
  correo: string;
  /** Primer día del mes de la cuota: "2026-11-01". */
  periodo: string;
  monto: number;
  venceEl: string | null;
  /** Origen absoluto del sitio (https://afrobroccoli.vercel.app). */
  origen: string;
  fecha?: Date;
};

/** Recordatorio amable de una cuota mensual pendiente. */
export function construirCorreoRecordatorioMembresia(
  datos: DatosRecordatorioMembresia
) {
  const urlTarjeta = `${datos.origen.replace(/\/$/, "")}/c/${encodeURIComponent(datos.codigo)}`;
  const [anio, mes] = datos.periodo.slice(0, 10).split("-").map(Number);
  const nombreMes = MESES[mes - 1] ?? "";
  const mesTexto = `${nombreMes} ${anio}`.trim();
  const montoTexto = new Intl.NumberFormat("es-PA", {
    style: "currency",
    currency: "USD",
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: 2,
  }).format(Number.isFinite(datos.monto) ? datos.monto : 0);

  const venceTexto = (() => {
    if (!datos.venceEl) return "el 28 del mes";
    const [a, m, d] = datos.venceEl.slice(0, 10).split("-").map(Number);
    const nombre = MESES[m - 1];
    if (!a || !nombre || !d) return "el 28 del mes";
    return `${d} de ${nombre.toLowerCase()} de ${a}`;
  })();

  const asunto = `Tu membresía de AfroBroccoli · ${mesTexto}`;

  const texto = [
    `Hola ${datos.nombre},`,
    "",
    `Te recordamos que la cuota de ${mesTexto} de tu membresía sigue pendiente.`,
    `Monto: ${montoTexto}`,
    `Vence: ${venceTexto}`,
    "",
    "Si ya pagaste, ignorá este mensaje.",
    "Gracias por ser parte de AfroBroccoli.",
    "",
    `Tu tarjeta: ${urlTarjeta}`,
    "",
    "Equipo AfroBroccoli",
  ].join("\n");

  const html = plantillaCorreo({
    etiqueta: "Membresía",
    titulo: `Hola ${datos.nombre}, tu cuota de ${mesTexto} está pendiente`,
    intro:
      "Te recordamos que la cuota mensual de tu membresía sigue pendiente.",
    destacadoEtiqueta: "Cuota mensual",
    destacado: montoTexto,
    detalle: `Vence el ${venceTexto}. Si ya pagaste, ignorá este mensaje.`,
    urlTarjeta,
    acento: "#FF66C4",
    pie: "Gracias por ser parte de AfroBroccoli.",
  });

  return { asunto, html, texto };
}

/** Felicitación automática del día del cumpleaños. */
export function construirCorreoCumpleanos(datos: DatosCumpleanos) {
  const idioma = datos.idioma ?? "es";
  const textos = textosCumpleanos(idioma);
  const urlTarjeta = `${datos.origen.replace(/\/$/, "")}/c/${encodeURIComponent(datos.codigo)}`;
  const mensaje =
    datos.mensaje?.trim() ||
    (idioma === "en"
      ? MENSAJE_CUMPLEANOS_POR_DEFECTO_EN
      : MENSAJE_CUMPLEANOS_POR_DEFECTO);

  const texto = [
    textos.titulo(datos.nombre),
    "",
    mensaje,
    "",
    `${textos.destacado}.`,
    textos.detalle,
    "",
    `${textos.etiquetaTarjeta}: ${urlTarjeta}`,
    "",
    textos.firma,
  ].join("\n");

  const html = plantillaCorreo({
    etiqueta: textos.etiqueta,
    titulo: textos.titulo(datos.nombre),
    intro: mensaje,
    destacadoEtiqueta: textos.destacadoEtiqueta,
    destacado: textos.destacado,
    detalle: textos.detalle,
    urlTarjeta,
    acento: "#FF66C4",
    pie: textos.pie,
    boton: textos.boton,
    idioma,
  });

  return { asunto: textos.asunto(datos.nombre), html, texto };
}
