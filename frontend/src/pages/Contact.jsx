import { useState } from "react";
import TopNav from "@/components/TopNav";
import Footer from "@/components/Footer";
import { publicApi } from "@/lib/api";
import { toast } from "sonner";
import { Calendar, Mail, Send, CheckCircle2 } from "lucide-react";

export default function Contact() {
  const [form, setForm] = useState({ email: "", name: "", company: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast.error("Please enter a valid email address.");
      return;
    }
    if (form.message.trim().length < 10) {
      toast.error("Please add a short message about what you'd like to discuss.");
      return;
    }
    setSubmitting(true);
    try {
      // Reuse the leads endpoint — this captures email + message as a lead entry.
      await publicApi.post("/public/leads", {
        email: form.email.trim(),
        name: form.name.trim(),
        company: form.company.trim(),
        diagnostic: {
          source: "contact_form",
          message: form.message.trim(),
        },
      });
      setSent(true);
      toast.success("Message sent. We'll reply within one business day.");
    } catch (err) {
      console.error(err);
      toast.error("Couldn't send your message. Please email hello@fynix.systems instead.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white" data-testid="contact-page">
      <TopNav />
      <main className="max-w-[1100px] mx-auto px-6 lg:px-10 py-16">
        <div className="overline mb-3">/ Contact</div>
        <h1 className="font-display font-black text-5xl sm:text-6xl tracking-tighter leading-[0.95] mb-4">
          Get in touch.
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mb-12">
          Prefer a call? Book directly. Prefer to email? Use the form. We reply within
          one business day — no drip sequence, no gated PDF.
        </p>

        <div className="grid md:grid-cols-5 gap-10">
          <div className="md:col-span-2 space-y-6">
            <a
              href="https://calendly.com/kevinnwisener/30min"
              target="_blank"
              rel="noreferrer"
              className="block border border-ink p-6 hover:bg-ink hover:text-white transition-colors group"
              data-testid="contact-book-call"
            >
              <div className="flex items-center gap-3 mb-2">
                <Calendar className="w-5 h-5" />
                <span className="overline">Book a 30-min call</span>
              </div>
              <div className="font-display font-bold text-xl tracking-tight">
                See my calendar →
              </div>
              <div className="text-sm text-muted-foreground group-hover:text-white/80 mt-2">
                45-minute AI Bottleneck Assessment · async prep · practical roadmap delivered 1–2 weeks after.
              </div>
            </a>

            <a
              href="mailto:hello@fynix.systems"
              className="block border border-border p-6 hover:border-klein transition-colors"
              data-testid="contact-email"
            >
              <div className="flex items-center gap-3 mb-2">
                <Mail className="w-5 h-5 text-klein" />
                <span className="overline">Email</span>
              </div>
              <div className="font-mono text-base">hello@fynix.systems</div>
            </a>

            <div className="border border-border p-6 bg-paper">
              <div className="overline mb-3">Fynix Systems LLC</div>
              <div className="text-sm text-muted-foreground leading-relaxed">
                A deliberate practice fixing operations for small businesses.
                No sales team. No retainer trap. Direct conversation with the
                person running the assessment.
              </div>
            </div>
          </div>

          <div className="md:col-span-3">
            {sent ? (
              <div className="border border-klein bg-klein/5 p-10 text-center" data-testid="contact-sent">
                <CheckCircle2 className="w-10 h-10 text-klein mx-auto mb-4" />
                <h2 className="font-display font-black text-3xl tracking-tighter mb-3">
                  Message received.
                </h2>
                <p className="text-muted-foreground">
                  We'll reply within one business day. In the meantime you can book a call
                  directly, or try the self-serve diagnostic.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5 border border-border p-8" data-testid="contact-form">
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="overline block mb-2">Name</label>
                    <input
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                      data-testid="contact-name"
                    />
                  </div>
                  <div>
                    <label className="overline block mb-2">Work email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                      data-testid="contact-email-input"
                    />
                  </div>
                </div>
                <div>
                  <label className="overline block mb-2">Company</label>
                  <input
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    className="w-full h-12 px-4 border border-border focus:border-klein text-base bg-white"
                    data-testid="contact-company"
                  />
                </div>
                <div>
                  <label className="overline block mb-2">What's the biggest bottleneck right now? *</label>
                  <textarea
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    rows={5}
                    placeholder="e.g. Leads from our forms sit in an inbox all weekend. We need to cover after-hours without hiring."
                    className="w-full px-4 py-3 border border-border focus:border-klein text-base bg-white leading-relaxed"
                    data-testid="contact-message"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 bg-klein text-white h-12 px-6 text-sm font-medium hover:bg-kleinHover disabled:opacity-60"
                  data-testid="contact-submit"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? "Sending…" : "Send message"}
                </button>
                <div className="text-xs text-muted-foreground">
                  No spam · No drip sequence · We reply within one business day.
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
