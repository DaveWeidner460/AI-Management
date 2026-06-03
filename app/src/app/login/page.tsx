import { signIn } from "@/auth";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--bg)",
      }}
    >
      <div
        style={{
          background: "var(--surface)",
          border: "1px solid var(--line)",
          borderRadius: 12,
          padding: "40px 48px",
          textAlign: "center",
          maxWidth: 400,
          width: "100%",
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: "50%",
            background: "var(--accent)",
            color: "#f5f3ec",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 18,
            fontWeight: 600,
            margin: "0 auto 20px",
          }}
        >
          W
        </div>
        <h1
          style={{
            fontFamily: "Georgia, serif",
            fontSize: 24,
            fontWeight: 500,
            letterSpacing: "-0.01em",
            color: "var(--ink)",
            margin: "0 0 8px",
          }}
        >
          WPS AI Dashboard
        </h1>
        <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 28px" }}>
          Sign in with your Wildlife Protection Solutions Google account.
        </p>

        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/employees" });
          }}
        >
          <button
            type="submit"
            style={{
              width: "100%",
              padding: "10px 20px",
              background: "var(--accent)",
              color: "#f5f3ec",
              border: 0,
              borderRadius: 6,
              fontSize: 14,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Sign in with Google
          </button>
        </form>

        <p
          style={{
            fontSize: 11,
            color: "var(--muted-2)",
            marginTop: 16,
            fontFamily: "monospace",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          @wildlifeprotectionsolutions.org only
        </p>
      </div>
    </div>
  );
}
