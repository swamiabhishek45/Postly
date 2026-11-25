import { LogoMark } from "@/components/layout/logo";

/** Branded frame around Clerk's <SignIn /> and <SignUp />. */
export function AuthPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-8 sm:py-12">
      <div className="flex w-full max-w-md flex-col items-center gap-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark className="size-9 rounded-lg [&_svg]:size-5" />
          <div>
            <h1 className="text-xl font-semibold">Content Studio</h1>
            <p className="mt-1 text-sm text-muted-foreground">Write LinkedIn posts that sound like you.</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
