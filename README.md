This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Authentication Features

This application includes a comprehensive authentication system with the following features:

### User Registration
- Email-based registration (any email address)
- Admin approval required before a new account can sign in (`ADMIN_USERS`)
- Secure password hashing with bcrypt

### User Authentication
- Email/password sign-in
- Session management with NextAuth.js
- Role-based access control (admin/user)

### Password Management
- **Change Password**: Authenticated users can change their password
- **Forgot Password**: Email-based password reset functionality
- **Password Reset**: Secure token-based password reset via email

### Email Configuration (for password reset)

To enable password reset functionality, configure the following environment variables:

```bash
# Email Configuration
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
SMTP_FROM=noreply@example.com
```

**For Gmail setup:**
1. Enable 2-factor authentication on your Google account
2. Generate an App Password (Google Account → Security → App Passwords)
3. Use the generated App Password as `SMTP_PASS`

### Security Features
- Password validation (minimum 8 characters)
- Secure token generation for password reset
- Token expiration (1 hour)
- CSRF protection
- Input validation and sanitization
