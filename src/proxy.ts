import { withAuth } from "next-auth/middleware";

export default withAuth({
  pages: {
    signIn: "/login",
  },
});

export const config = {
  matcher: [
    "/platform/:path*",
    "/dashboard/:path*",
    "/accounts/:path*",
    "/transactions/:path*",
    "/transfers/:path*",
    "/payments/:path*",
    "/cards/:path*",
    "/loans/:path*",
    "/beneficiaries/:path*",
    "/notifications/:path*",
    "/settings/:path*",
    "/statements/:path*",
    "/support/:path*",
    "/admin/:path*",
    "/api/accounts/:path*",
    "/api/transactions/:path*",
    "/api/transfers/:path*",
    "/api/payments/:path*",
    "/api/cards/:path*",
    "/api/loans/:path*",
    "/api/beneficiaries/:path*",
    "/api/notifications/:path*",
    "/api/user/:path*",
    "/api/support/:path*",
    "/api/admin/:path*",
    "/api/contact/:path*",
  ],
};
