import { Facebook, Instagram, Linkedin, Mail, MapPin, Phone, Youtube } from "lucide-react";
import type { Site } from "@/lib/site/views";
import { visiblePrograms } from "@/lib/site/views";
import { Container } from "./ui";
import { Logo } from "./logo";
import { SmartLink } from "./smart-link";
import { NewsletterForm } from "./newsletter-form";

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.92-.02.08 1.53.63 3.01 1.73 4.08 1.1 1.12 2.63 1.62 4.12 1.79v4.05c-1.39-.05-2.79-.33-4.08-.94-.56-.24-1.07-.55-1.58-.86-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.33 3.95-1.27 1.92-3.47 3.17-5.78 3.21-1.42.08-2.84-.31-4.04-1.07-1.99-1.27-3.39-3.44-3.39-5.86-.15-1.93.52-3.91 1.89-5.29 1.54-1.63 3.87-2.41 6.09-2.12.02 1.49-.04 2.97-.04 4.46-1-.32-2.17-.23-3.01.38-.61.4-1.07 1.04-1.2 1.76-.11.53-.08 1.08.12 1.59.46 1.29 1.94 2.12 3.29 1.85.9-.17 1.69-.76 1.95-1.57.27-.48.4-1.03.43-1.58.02-5.39-.01-10.79.03-16.18z" />
    </svg>
  );
}

/** Footer: which blocks appear, the links, contact details and social accounts all come from the admin. */
export function Footer({ site }: { site: Site }) {
  const { t, locale, settings } = site;
  const f = settings.footer;
  const c = settings.contact;
  const social = [
    { name: "Facebook", href: settings.social.facebook, Icon: Facebook },
    { name: "Instagram", href: settings.social.instagram, Icon: Instagram },
    { name: "LinkedIn", href: settings.social.linkedin, Icon: Linkedin },
    { name: "YouTube", href: settings.social.youtube, Icon: Youtube },
    { name: "TikTok", href: settings.social.tiktok, Icon: TikTokIcon },
  ].filter((s) => s.href);
  const programs = visiblePrograms(site).slice(0, f.maxProgramsShown);
  const quick = [...site.menu.filter((m) => !m.highlight), ...site.menu.filter((m) => m.highlight), ...site.footerPages];
  const cols = 1 + 1 + (f.showProgramsColumn ? 1 : 0) + (f.showContactColumn ? 1 : 0);
  const grid = cols >= 4 ? "lg:grid-cols-4" : cols === 3 ? "lg:grid-cols-3" : "lg:grid-cols-2";
  const link = "text-sm text-white/75 hover:text-brand-gold transition-colors";

  return (
    <footer className="bg-brand-navy text-white">
      <Container className="py-14 sm:py-16">
        <div className={`grid gap-10 sm:grid-cols-2 ${grid}`}>
          <div>
            <Logo site={site} variant="white" />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-white/75">{t("footer.description")}</p>
            {f.showSocialLinks && social.length > 0 && (
              <ul className="mt-6 flex gap-3" aria-label={t("footer.followUs")}>
                {social.map(({ name, href, Icon }) => (
                  <li key={name}>
                    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={name} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-brand-gold hover:text-brand-navy">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav aria-label={t("footer.quickLinks")}>
            <h2 className="font-heading text-lg tracking-wide">{t("footer.quickLinks")}</h2>
            <span className="mt-2 block h-0.5 w-8 bg-brand-gold" aria-hidden="true" />
            <ul className="mt-5 space-y-2.5">
              {quick.map((i) => (
                <li key={i.key}>
                  <SmartLink href={i.href} locale={locale} className={link}>
                    {i.label}
                  </SmartLink>
                </li>
              ))}
            </ul>
          </nav>

          {f.showProgramsColumn && programs.length > 0 && (
            <nav aria-label={t("footer.programs")}>
              <h2 className="font-heading text-lg tracking-wide">{t("footer.programs")}</h2>
              <span className="mt-2 block h-0.5 w-8 bg-brand-gold" aria-hidden="true" />
              <ul className="mt-5 space-y-2.5">
                {programs.map((p) => (
                  <li key={p.slug}>
                    <SmartLink href={`/programs/${p.slug}`} locale={locale} className={link}>
                      {t(`programs.${p.key}.title`)}
                    </SmartLink>
                  </li>
                ))}
              </ul>
            </nav>
          )}

          {f.showContactColumn && (
            <div>
              <h2 className="font-heading text-lg tracking-wide">{t("footer.contactUs")}</h2>
              <span className="mt-2 block h-0.5 w-8 bg-brand-gold" aria-hidden="true" />
              <ul className="mt-5 space-y-3 text-sm text-white/75">
                {c.phone && (
                  <li className="flex gap-3">
                    <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                    <a href={c.phoneHref} className="hover:text-brand-gold">{c.phone}</a>
                  </li>
                )}
                {c.email && (
                  <li className="flex gap-3">
                    <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                    <a href={c.emailHref} className="break-all hover:text-brand-gold">{c.email}</a>
                  </li>
                )}
                {c.address.full && (
                  <li className="flex gap-3">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-gold" aria-hidden="true" />
                    <span>{c.address.full}</span>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="mt-12 rounded-2xl bg-white/5 p-6 sm:p-8">
          <div className="grid items-center gap-5 md:grid-cols-2">
            <p className="font-heading text-xl sm:text-2xl">{t("footer.newsletterCta")}</p>
            <NewsletterForm
              locale={locale}
              tone="footer"
              labels={{ placeholder: t("home.newsletter.placeholder"), cta: t("home.newsletter.cta"), sending: t("common.sending"), success: t("home.newsletter.success"), error: t("home.newsletter.error"), invalid: t("contact.form.errors.email") }}
            />
          </div>
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="py-5 text-center text-xs text-white/60">{t("footer.copyright", { year: new Date().getFullYear() })}</Container>
      </div>
    </footer>
  );
}
