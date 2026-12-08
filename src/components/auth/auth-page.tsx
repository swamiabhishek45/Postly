/** Frame around Clerk's <SignIn /> and <SignUp />. */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-8 sm:py-12">
      <div className="flex w-full max-w-md flex-col items-center">{children}</div>
    </div>
  );
}
