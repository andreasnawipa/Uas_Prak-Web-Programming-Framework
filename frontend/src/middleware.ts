import { NextResponse, type NextRequest } from "next/server";

/** Hanya pengalihan halaman. Keaslian sesi dan role diperiksa oleh API Go dan layout. */
export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  const signedIn = req.cookies.has("tg_session");
  const authPage = pathname === "/login" || pathname === "/register";
  if (authPage && signedIn && !searchParams.has("expired")) return NextResponse.redirect(new URL("/dashboard", req.url));
  if (!signedIn && !authPage && pathname !== "/") {
    const login = new URL("/login", req.url);
    login.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};