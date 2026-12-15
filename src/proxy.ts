// Primera barrera de /admin y /equipo: sin cookie de sesión válida (firma y vencimiento)
// se redirige al acceso. La comprobación completa (usuario activo, tokenVersion
// y rol) la hace requireRol() dentro de cada página y cada Server Action.
import { jwtVerify } from "jose";
import { NextResponse, type NextRequest } from "next/server";

const COOKIE_SESION = "lep_sesion";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login" || pathname === "/equipo/login") return NextResponse.next();
  const aEquipo = pathname === "/equipo" || pathname.startsWith("/equipo/");

  const token = request.cookies.get(COOKIE_SESION)?.value;
  let valido = false;
  if (token && process.env.AUTH_SECRET) {
    try {
      await jwtVerify(token, new TextEncoder().encode(process.env.AUTH_SECRET), {
        algorithms: ["HS256"],
      });
      valido = true;
    } catch {
      valido = false;
    }
  }
  if (valido) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = aEquipo ? "/equipo/login" : "/admin/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/admin", "/admin/:path*", "/equipo", "/equipo/:path*"] };
