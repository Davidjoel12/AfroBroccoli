// ============================================================================
// Idioma de los correos automáticos
//
// El correo de cumpleaños sale en español o en inglés según el país cargado en
// `clientes.pais`. Es una inferencia razonable: el salón no guarda una
// preferencia de idioma por clienta. Si más adelante hace falta un override,
// se puede agregar una columna `clientes.idioma` y usarla antes que el país.
// ============================================================================

export type IdiomaCorreo = "es" | "en";

// Países donde el inglés es idioma oficial o de uso predominante. El resto
// recibe el correo en español.
const PAISES_INGLES = new Set([
  "us", // Estados Unidos
  "gb", // Reino Unido (ISO2)
  "uk", // Reino Unido (alias usado en algunos registros)
  "ca", // Canadá
  "au", // Australia
  "nz", // Nueva Zelanda
  "ie", // Irlanda
  "za", // Sudáfrica
  "bs", // Bahamas
  "bb", // Barbados
  "bz", // Belice
  "ag", // Antigua y Barbuda
  "dm", // Dominica
  "gd", // Granada
  "jm", // Jamaica
  "kn", // San Cristóbal y Nieves
  "lc", // Santa Lucía
  "vc", // San Vicente y las Granadinas
  "tt", // Trinidad y Tobago
  "gy", // Guyana
]);

export function esIdiomaCorreo(valor: unknown): valor is IdiomaCorreo {
  return valor === "es" || valor === "en";
}

/** Idioma del correo según el código ISO2 de `clientes.pais`. */
export function idiomaDePais(pais: string | null | undefined): IdiomaCorreo {
  return PAISES_INGLES.has((pais ?? "").trim().toLowerCase()) ? "en" : "es";
}
