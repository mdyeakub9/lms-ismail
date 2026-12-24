import { Alert, Button, Field, useToast } from "@lms/ui";
import { useState, type FormEvent } from "react";
import { AuthLayout } from "../components/AuthLayout.js";
import { useFragmentToken } from "../lib/fragment.js";
import { errorText, text } from "../lib/messages.js";
import { Link, navigate } from "../lib/router.js";
import { useSession } from "../lib/session.js";

// REQ-STU-010, REQ-API-008: register, confirm the email address, send the email again.

/** One form that is sent once; `done` stays true after it worked. */
function useSubmit() {
  const toast = useToast();
  const [state, setState] = useState({ busy: false, done: false });
  const submit = (work: () => Promise<unknown>) => {
    setState({ busy: true, done: false });
    toast.clear();
    work().then(
      () => setState({ busy: false, done: true }),
      (e: unknown) => {
        setState({ busy: false, done: false });
        toast.error(errorText(e));
      },
    );
  };
  return { ...state, submit, fail: toast.error };
}

export function RegisterPage() {
  const { api } = useSession();
  const { busy, done, submit, fail } = useSubmit();

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "");
    if (value("password") !== value("confirm")) return fail(text.register.notSame);
    submit(() => api.publicPost("/auth/register", { name: value("name"), email: value("email"), password: value("password") }));
  };

  if (done) {
    return (
      <AuthLayout title={text.register.checkTitle}>
        <Alert kind="success">{text.register.sent}</Alert>
        <p><Link href="/login">{text.password.backToLogin}</Link></p>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title={text.register.title} subtitle={text.register.subtitle}>
      <form onSubmit={onSubmit}>
        <Field icon="user" label={text.register.name} name="name" autoComplete="name" required maxLength={120} autoFocus />
        <Field icon="mail" label={text.login.email} name="email" type="email" autoComplete="username" required maxLength={254} />
        <Field icon="lock" label={text.login.password} name="password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} hint={text.password.newPasswordHint} />
        <Field icon="lock" label={text.password.again} name="confirm" type="password" autoComplete="new-password" required minLength={10} maxLength={128} />
        <Button type="submit" className="primary" disabled={busy}>{text.register.submit}</Button>
      </form>
      <p className="auth-links">{text.register.haveAccount} <Link href="/login">{text.login.submit}</Link></p>
    </AuthLayout>
  );
}

/** Confirms on a button press, so an email scanner that opens links cannot use up the single-use token. */
export function VerifyEmailPage() {
  const { api } = useSession();
  const token = useFragmentToken();
  const { busy, done, submit } = useSubmit();
  return (
    <AuthLayout title={text.verify.title}>
      {done ? (
        <>
          <Alert kind="success">{text.verify.done}</Alert>
          <Button className="primary" onClick={() => navigate("/login", { replace: true })}>{text.password.goToLogin}</Button>
        </>
      ) : (
        <>
          <Alert>{token ? "" : text.password.incompleteLink}</Alert>
          <p>{text.verify.help}</p>
          <Button className="primary" disabled={busy || !token} onClick={() => submit(() => api.publicPost("/auth/verify-email", { token }))}>
            {text.verify.submit}
          </Button>
          <p className="auth-links"><Link href="/resend-confirmation">{text.verify.resendTitle}</Link></p>
        </>
      )}
    </AuthLayout>
  );
}

export function ResendVerificationPage() {
  const { api } = useSession();
  const { busy, done, submit } = useSubmit();
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    submit(() => api.publicPost("/auth/verify-email/resend", { email }));
  };
  return (
    <AuthLayout title={text.verify.resendTitle}>
      {done ? (
        <Alert kind="success">{text.verify.resendSent}</Alert>
      ) : (
        <form onSubmit={onSubmit}>
          <Field icon="mail" label={text.login.email} name="email" type="email" autoComplete="username" required maxLength={254} autoFocus />
          <Button type="submit" className="primary" disabled={busy}>{text.verify.resendSubmit}</Button>
        </form>
      )}
      <p className="auth-links"><Link href="/login">{text.password.backToLogin}</Link></p>
    </AuthLayout>
  );
}
