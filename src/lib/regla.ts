/** Violación de una regla de negocio detectada por la aplicación; su mensaje se muestra tal cual al usuario. */
export class ReglaError extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ReglaError";
  }
}
