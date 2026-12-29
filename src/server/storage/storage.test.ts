import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const putMock = vi.hoisted(() => vi.fn());

vi.mock("@vercel/blob", () => ({
  put: putMock,
}));

import { ErrorAlmacenamiento, guardarArchivo } from "./index";

// Encabezados reales (magic bytes) mínimos para pruebas unitarias.
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x12, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

describe("guardarArchivo", () => {
  let tmpDir: string;
  const envOriginal = { ...process.env };

  beforeEach(() => {
    tmpDir = mkdtempSync(join(tmpdir(), "lep-storage-"));
    putMock.mockReset();
    delete process.env.BLOB_READ_WRITE_TOKEN;
    vi.stubEnv("NODE_ENV", "test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    process.env = { ...envOriginal };
    if (existsSync(tmpDir)) rmSync(tmpDir, { recursive: true, force: true });
  });

  it("guarda en disco local en desarrollo cuando falta BLOB_READ_WRITE_TOKEN", async () => {
    const res = await guardarArchivo(
      { nombre: "Logo Mi Empresa!!.png", tipo: "image/png", bytes: PNG_BYTES },
      { carpeta: "logos/equipos", dirLocalBase: tmpDir },
    );

    expect(res.proveedor).toBe("local");
    expect(res.contentType).toBe("image/png");
    expect(res.bytes).toBe(PNG_BYTES.byteLength);
    expect(res.url).toMatch(/^\/uploads\/logos\/equipos\/[a-z0-9-]+-logo-mi-empresa\.png$/);

    const rel = res.url.replace(/^\/uploads\//, "");
    const archivo = join(tmpDir, rel);
    expect(existsSync(archivo)).toBe(true);
    expect(readFileSync(archivo)).toEqual(Buffer.from(PNG_BYTES));
    expect(putMock).not.toHaveBeenCalled();
  });

  it("usa Vercel Blob cuando BLOB_READ_WRITE_TOKEN está configurado", async () => {
    process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
    putMock.mockResolvedValue({
      url: "https://example.public.blob.vercel-storage.com/logos/equipo.jpg",
    });

    const res = await guardarArchivo(
      { nombre: "equipo.jpeg", tipo: "image/jpeg", bytes: JPEG_BYTES },
      { carpeta: "logos", dirLocalBase: tmpDir },
    );

    expect(res.proveedor).toBe("vercel-blob");
    expect(res.url).toBe("https://example.public.blob.vercel-storage.com/logos/equipo.jpg");
    expect(res.contentType).toBe("image/jpeg");
    expect(putMock).toHaveBeenCalledTimes(1);
    const [ruta, , opciones] = putMock.mock.calls[0];
    expect(ruta).toMatch(/^logos\/[a-z0-9-]+-equipo\.jpg$/);
    expect(opciones).toMatchObject({
      access: "public",
      contentType: "image/jpeg",
      addRandomSuffix: false,
    });
  });

  it("falla cerrado en producción si falta BLOB_READ_WRITE_TOKEN", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await expect(
      guardarArchivo(
        { nombre: "logo.png", tipo: "image/png", bytes: PNG_BYTES },
        { carpeta: "logos", dirLocalBase: tmpDir },
      ),
    ).rejects.toThrow(ErrorAlmacenamiento);
    expect(putMock).not.toHaveBeenCalled();
  });

  it("acepta WebP y PDF válidos por magic bytes", async () => {
    const webp = await guardarArchivo(
      { nombre: "marca.webp", tipo: "image/webp", bytes: WEBP_BYTES },
      { carpeta: "logos", dirLocalBase: tmpDir },
    );
    const pdf = await guardarArchivo(
      { nombre: "manual-logo.pdf", tipo: "application/pdf", bytes: PDF_BYTES },
      { carpeta: "logos-originales", dirLocalBase: tmpDir },
    );

    expect(webp.url.endsWith(".webp")).toBe(true);
    expect(pdf.url.endsWith(".pdf")).toBe(true);
  });

  it("rechaza tipos MIME no permitidos (incl. SVG y HTML)", async () => {
    const svg = new TextEncoder().encode("<svg><script>alert(1)</script></svg>");

    await expect(
      guardarArchivo(
        { nombre: "malo.svg", tipo: "image/svg+xml", bytes: svg },
        { carpeta: "logos", dirLocalBase: tmpDir },
      ),
    ).rejects.toThrow(/formato/i);
  });

  it("rechaza archivos cuya firma real no coincide con el MIME declarado", async () => {
    const textoFalso = new TextEncoder().encode("<html>no soy png</html>");

    await expect(
      guardarArchivo(
        { nombre: "falso.png", tipo: "image/png", bytes: textoFalso },
        { carpeta: "logos", dirLocalBase: tmpDir },
      ),
    ).rejects.toThrow(/contenido/i);
  });

  it("rechaza archivos vacíos o que superen el tamaño máximo", async () => {
    await expect(
      guardarArchivo(
        { nombre: "vacio.png", tipo: "image/png", bytes: new Uint8Array(0) },
        { carpeta: "logos", dirLocalBase: tmpDir },
      ),
    ).rejects.toThrow(/vacío/i);

    await expect(
      guardarArchivo(
        { nombre: "grande.png", tipo: "image/png", bytes: PNG_BYTES },
        { carpeta: "logos", dirLocalBase: tmpDir, maxBytes: 4 },
      ),
    ).rejects.toThrow(/tamaño/i);
  });

  it("rechaza path traversal en la carpeta destino", async () => {
    await expect(
      guardarArchivo(
        { nombre: "logo.png", tipo: "image/png", bytes: PNG_BYTES },
        { carpeta: "../secretos", dirLocalBase: tmpDir },
      ),
    ).rejects.toThrow(/carpeta/i);

    await expect(
      guardarArchivo(
        { nombre: "logo.png", tipo: "image/png", bytes: PNG_BYTES },
        { carpeta: "logos/../../etc", dirLocalBase: tmpDir },
      ),
    ).rejects.toThrow(/carpeta/i);
  });

  it("acepta objetos File nativos de FormData", async () => {
    const file = new File([PNG_BYTES], "mi-logo.png", { type: "image/png" });
    const res = await guardarArchivo(file, { carpeta: "logos", dirLocalBase: tmpDir });

    expect(res.url.endsWith("-mi-logo.png")).toBe(true);
    expect(res.bytes).toBe(PNG_BYTES.byteLength);
  });
});
