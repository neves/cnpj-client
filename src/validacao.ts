import { validar } from "./chave.js";

export function validarCnpj(input: string): boolean {
  return (
    typeof input === "string" &&
    /^(?:\d{8}[A-Z0-9]{4}\d{2}|\d{2}\.\d{3}\.\d{3}\/[A-Z0-9]{4}-\d{2})$/i.test(
      input,
    ) &&
    validar(input) !== null
  );
}
