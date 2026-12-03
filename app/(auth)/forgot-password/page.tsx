import Link from "next/link";

export default function ForgotPasswordPage() {
  return (
    <div className="card stack">
      <h1 className="heading-lg" style={{ margin: 0 }}>Reset your password</h1>
      <p className="muted" style={{ margin: 0, lineHeight: 1.6 }}>
        Password resets are handled by your fellowship administrator. Reach out to your group leader or admin to set a temporary password, then sign back in.
      </p>
      <Link href="/signin" className="button">
        Back to sign in
      </Link>
    </div>
  );
}
