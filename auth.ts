/**
 * CONSISTENCY OS — NextAuth v5 Configuration
 *
 * Authentication strategy: Credentials (email + password)
 * Session strategy: jwt (required by Auth.js v5 when using Credentials provider)
 * Adapter: PrismaAdapter(db) (persists users and keeps OAuth extensibility ready)
 * Password hashing: bcryptjs (10 rounds)
 *
 * Extensible: OAuth providers (Google, GitHub) can be added here in a future update.
 */

import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { LoginSchema } from "@/lib/validations/auth";

const PUBLIC_AUTH_ROUTES = ["/login", "/register"];

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(db),

  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60,   // Update session every 24 hours
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // Validate input shape
        const parsed = LoginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;

        // Find user by email
        const user = await db.user.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            email: true,
            password: true,
            emailVerified: true,
            image: true,
          },
        });

        if (!user || !user.password) return null;

        // Verify password
        const passwordMatch = await bcrypt.compare(password, user.password);
        if (!passwordMatch) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
        };
      },
    }),
  ],

  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isPublicAuthRoute = PUBLIC_AUTH_ROUTES.some(
        (route) =>
          nextUrl.pathname === route || nextUrl.pathname.startsWith(`${route}/`)
      );

      if (isPublicAuthRoute) {
        return true;
      }

      return isLoggedIn;
    },
    async jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      // Attach user.id from JWT token so server components and API routes can scope queries
      if (session.user && token?.id) {
        session.user.id = String(token.id);
      }
      return session;
    },
  },

  events: {
    async signIn({ user, isNewUser }) {
      // Log new registrations for auditing (server-side only)
      if (isNewUser) {
        console.log(`New user registered: ${user.email}`);
      }
    },
  },
});
