import '@/lib/ensureAuthEnv';
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { connectToDatabase } from "@/lib/mongodb";
import { compare } from "bcrypt";
import { isAdminEmail } from "@/lib/admin-users";
import { findAuthUserByEmail } from "@/lib/auth-users";

export const authOptions: NextAuthOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: "Email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Invalid credentials");
        }

        const { db } = await connectToDatabase();
        const user = await findAuthUserByEmail(db, credentials.email);

        if (!user) {
          throw new Error("User not found");
        }

        const isPasswordValid = await compare(credentials.password, user.password);

        if (!isPasswordValid) {
          throw new Error("Invalid password");
        }

        const admin = isAdminEmail(user.email);
        if (!admin && user.isApproved !== true) {
          throw new Error("Your account is pending admin approval");
        }

        if (admin && user.isApproved !== true) {
          await db.collection("authusers").updateOne(
            { _id: user._id },
            { $set: { isApproved: true, role: "admin" } }
          );
        }

        return {
          id: user._id.toString(),
          email: user.email,
          name: user.name,
          role: admin ? "admin" : user.role,
          isApproved: true,
        };
      }
    })
  ],
  pages: {
    signIn: '/auth/signin',
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.email = user.email ?? token.email;
        token.isApproved = user.isApproved === true;
      }
      const email = user?.email ?? token.email;
      // Re-evaluated on every token use so ADMIN_USERS env changes take effect
      token.isAdmin = isAdminEmail(email);
      if (token.isAdmin) {
        token.isApproved = true;
      } else if (!user && email) {
        try {
          const { db } = await connectToDatabase();
          const record = await findAuthUserByEmail(db, email);
          token.isApproved = record?.isApproved === true;
        } catch (error) {
          console.error("Failed to refresh approval status:", error);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session?.user) {
        (session.user as any).role = token.role;
        (session.user as any).isAdmin = token.isAdmin === true;
        (session.user as any).isApproved = token.isApproved === true;
      }
      return session;
    }
  }
};
