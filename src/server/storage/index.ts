import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";

export const TAMANO_MAX_ARCHIVO_BYTES = 5 * 1024 * 1024; // 5 MB

const TIPOS_PERMITIDOS = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

type TipoPermitido = keyof typeof TIPOS_PERMITIDOS;

export class ErrorAlmacenamiento extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ErrorAlmacenamiento";
  }
}

export type ArchivoEntrada =
  | File
  | {
      nombre: string;
      tipo: string;
      bytes: Uint8Array | Buffer;
    };

export interface OpcionesGuardarArchivo {
  /** Subcarpeta lógica relativa (ej. "logos", "logos/equipos"). */
  carpeta?: string;
  /** Límite máximo en bytes (por defecto 5 MB). */
  maxBytes?: number;
  /** Solo para pruebas: reemplaza la ruta base local (public/uploads). */
  dirLocalBase?: string;
}

export interface ArchivoGuardado {
  url: string;
  proveedor: "vercel-blob" | "local";
  contentType: TipoPermitido;
  bytes: number;
  ruta: string;
}

function esTipoPermitido(tipo: string): tipo is TipoPermitido {
  return tipo in TIPOS_PERMITIDOS;
}

function coincideMagicBytes(tipo: TipoPermitido, bytes: Uint8Array): boolean {
  if (bytes.byteLength < 8) return false;
  switch (tipo) {
    case "image/png":
      return (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
      );
    case "image/jpeg":
      return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    case "image/webp":
      return (
        bytes.byteLength >= 12 &&
        bytes[0] === 0x52 && // R
        bytes[1] === 0x49 && // I
        bytes[2] === 0x46 && // F
        bytes[3] === 0x46 && // F
        bytes[8] === 0x57 && // W
        bytes[9] === 0x45 && // E
        bytes[10] === 0x42 && // B
        bytes[11] === 0x50 // P
      );
    case "application/pdf":
      return (
        bytes[0] === 0x25 && // %
        bytes[1] === 0x50 && // P
        bytes[2] === 0x44 && // D
        bytes[3] === 0x46 && // F
        bytes[4] === 0x2d // -
      );
  }
}

function sanitizarCarpeta(carpeta: string): string {
  const limpia = carpeta.trim().replace(/^\/+|\/+$/g, "");
  if (!limpia) return "archivos";
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(limpia)) {
    throw new ErrorAlmacenamiento("La carpeta destino no es válida.");
  }
  return limpia;
}

function sanitizarNombreBase(nombre: string): string {
  const base = path.posix.basename(nombre.replace(/\\/g, "/"));
  const sinExt = base.replace(/\.[^.]+$/, "");
  const slug = sinExt
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "archivo";
}

async function normalizarEntrada(entrada: ArchivoEntrada): Promise<{
  nombre: string;
  tipo: string;
  bytes: Uint8Array;
}> {
  if (typeof File !== "undefined" && entrada instanceof File) {
    return {
      nombre: entrada.name,
      tipo: entrada.type.toLowerCase().trim(),
      bytes: new Uint8Array(await entrada.arrayBuffer()),
    };
  }
  const e = entrada as { nombre: string; tipo: string; bytes: Uint8Array | Buffer };
  return {
    nombre: e.nombre,
    tipo: e.tipo.toLowerCase().trim(),
    bytes: e.bytes instanceof Uint8Array ? e.bytes : new Uint8Array(e.bytes),
  };
}

/**
 * Valida y guarda un archivo subido (PNG, JPEG, WebP o PDF, máx. 5 MB).
 * - Si existe `BLOB_READ_WRITE_TOKEN`, sube a Vercel Blob.
 * - Si falta el token en desarrollo (`NODE_ENV !== "production"`), guarda en `public/uploads/`.
 * - En producción sin token falla cerrado con `ErrorAlmacenamiento`.
 */
export async function guardarArchivo(
  entrada: ArchivoEntrada,
  opciones: OpcionesGuardarArchivo = {},
): Promise<ArchivoGuardado> {
  const { nombre, tipo, bytes } = await normalizarEntrada(entrada);
  const maxBytes = opciones.maxBytes ?? TAMANO_MAX_ARCHIVO_BYTES;

  if (bytes.byteLength === 0) {
    throw new ErrorAlmacenamiento("El archivo está vacío.");
  }
  if (bytes.byteLength > maxBytes) {
    throw new ErrorAlmacenamiento("El archivo supera el tamaño máximo permitido.");
  }
  if (!esTipoPermitido(tipo)) {
    throw new ErrorAlmacenamiento("Formato no permitido. Usa PNG, JPEG, WebP o PDF.");
  }
  if (!coincideMagicBytes(tipo, bytes)) {
    throw new ErrorAlmacenamiento("El contenido del archivo no coincide con su formato.");
  }

  const carpeta = sanitizarCarpeta(opciones.carpeta ?? "logos");
  const extension = TIPOS_PERMITIDOS[tipo];
  const nombreUnico = `${randomUUID()}-${sanitizarNombreBase(nombre)}.${extension}`;
  const rutaRelativa = `${carpeta}/${nombreUnico}`;

  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (token) {
    const blob = await put(rutaRelativa, Buffer.from(bytes), {
      access: "public",
      contentType: tipo,
      addRandomSuffix: false,
      token,
    });
    return {
      url: blob.url,
      proveedor: "vercel-blob",
      contentType: tipo,
      bytes: bytes.byteLength,
      ruta: rutaRelativa,
    };
  }

  if (process.env.NODE_ENV === "production") {
    throw new ErrorAlmacenamiento("Falta configurar BLOB_READ_WRITE_TOKEN en producción.");
  }

  const dirBase = path.resolve(opciones.dirLocalBase ?? path.join(process.cwd(), "public", "uploads"));
  const destino = path.resolve(dirBase, rutaRelativa);
  if (!destino.startsWith(dirBase + path.sep)) {
    throw new ErrorAlmacenamiento("La carpeta destino no es válida.");
  }

  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, Buffer.from(bytes));

  return {
    url: `/uploads/${rutaRelativa}`,
    proveedor: "local",
    contentType: tipo,
    bytes: bytes.byteLength,
    ruta: rutaRelativa,
  };
}
