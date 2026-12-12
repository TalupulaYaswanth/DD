import { ShieldCheck } from "lucide-react";
import { CustomizerControls } from "@/components/CustomizerDrawer";
import { ALLOWED_EMAILS } from "@/lib/whitelist";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <section className="glass-panel rounded-2xl p-6 lg:col-span-7">
        <div className="mb-5">
          <h2 className="text-xl font-bold tracking-tight">
            Dashboard Customizer &amp; Settings
          </h2>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Changes apply immediately and persist per authenticated user.
          </p>
        </div>
        <CustomizerControls />
      </section>

      <aside className="glass-panel h-fit rounded-2xl p-6 lg:col-span-5">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="accent-soft rounded-xl p-2">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h3 className="font-semibold">Access Whitelist Policy</h3>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              Hard-enforced across OAuth, Middleware &amp; APIs
            </p>
          </div>
        </div>

        <ul className="space-y-2">
          {ALLOWED_EMAILS.map((email) => (
            <li
              key={email}
              className="glass-card flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium"
            >
              <span>{email}</span>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                ALLOWED
              </span>
            </li>
          ))}
        </ul>

        <div
          className="mt-5 rounded-xl border p-3.5 text-xs"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-input)",
            color: "var(--text-muted)",
          }}
        >
          Media files remain isolated outside <code>/public</code> and are
          streamed only after verifying your session token and email against
          the whitelist.
        </div>
      </aside>
    </div>
  );
}
