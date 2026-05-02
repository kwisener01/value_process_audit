import { Link } from "react-router-dom";
import { Calendar } from "lucide-react";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border mt-10 bg-white" data-testid="site-footer">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-12 grid md:grid-cols-4 gap-10">
        <div className="md:col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-8 h-8 bg-ink flex items-center justify-center overflow-hidden">
              <img src="/fynix-logo.png" alt="Fynix" className="w-8 h-8 object-cover" />
            </span>
            <span className="font-display font-bold tracking-tighter text-lg">
              Fynix<span className="text-klein">.</span>
              <span className="text-muted-foreground font-normal text-sm ml-1">
                Value Stream
              </span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground max-w-md leading-relaxed mb-5">
            Turn workflow bottlenecks into AI implementation plans with projected ROI.
            A product of Fynix Systems — a small, deliberate practice fixing operations for small businesses.
          </p>
          <a
            href="https://calendly.com/kevinnwisener/30min"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 border border-ink h-10 px-4 text-sm font-medium hover:bg-ink hover:text-white transition-colors"
            data-testid="footer-book-call"
          >
            <Calendar className="w-4 h-4" /> Book a call
          </a>
        </div>
        <div>
          <div className="overline mb-4">Product</div>
          <ul className="space-y-2 text-sm">
            <li><Link to="/diagnose" className="hover:text-klein">Free diagnostic</Link></li>
            <li><Link to="/pricing" className="hover:text-klein">Pricing</Link></li>
            <li><a href="https://fynix.systems" target="_blank" rel="noreferrer" className="hover:text-klein">Fynix Systems</a></li>
          </ul>
        </div>
        <div>
          <div className="overline mb-4">Company</div>
          <ul className="space-y-2 text-sm">
            <li><Link to="/about" className="hover:text-klein">About</Link></li>
            <li><Link to="/contact" className="hover:text-klein">Contact</Link></li>
            <li><Link to="/terms" className="hover:text-klein">Terms</Link></li>
            <li><Link to="/privacy" className="hover:text-klein">Privacy</Link></li>
            <li><Link to="/refunds" className="hover:text-klein">Refund policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground font-mono">
          <div>© {year} Fynix Systems LLC · All rights reserved</div>
          <div className="flex items-center gap-5">
            <span>Built with Claude 4.5</span>
            <span>Live research via Tavily</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
