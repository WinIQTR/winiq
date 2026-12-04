"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";

import { LanguageSwitcher } from "@/components/language-switcher";
import { useLanguage } from "@/components/language-provider";
import { LogoutButton } from "@/components/logout-button";
import { ThemeToggle } from "@/components/theme-toggle";

type NavItem = { href: string; label: string };
type NavGroup = { title: string; items: NavItem[] };

/** Slim admin nav — clutter cut list. Deep links still work if bookmarked. */
const groups: NavGroup[] = [
  {
    title: "Live",
    items: [
      { href: "/predictions", label: "Predictions" },
      { href: "/special", label: "Shortlists" },
      { href: "/coupons", label: "Coupon centre" },
    ],
  },
  {
    title: "Performance",
    items: [{ href: "/evaluation", label: "Performance" }],
  },
  {
    title: "Ops",
    items: [
      { href: "/operations", label: "Operations" },
      { href: "/admin/coupon-success", label: "Coupon success %" },
      { href: "/admin/data-centre", label: "Data centre" },
      { href: "/admin/odds-research", label: "Odds Research" },
    ],
  },
  {
    title: "Membership",
    items: [
      { href: "/admin/members", label: "Members" },
      { href: "/admin/messages", label: "Inbox" },
    ],
  },
  {
    title: "System",
    items: [{ href: "/settings", label: "Settings" }],
  },
];

function NavGroups({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useLanguage();

  return (
    <nav className="nav admin-nav-groups" aria-label={t("Admin navigation")}>
      {groups.map((group) => (
        <div className="nav-group" key={group.title}>
          <p className="nav-group-title">{t(group.title)}</p>
          {group.items.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={active ? "nav-item nav-item-active" : "nav-item"}
                onClick={onNavigate}
              >
                {t(item.label)}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function BrandBlock() {
  const { t } = useLanguage();
  return (
    <div className="brand">
      <div className="brand-mark" data-no-translate>
        W
      </div>
      <div>
        <strong data-no-translate>WINIQ</strong>
        <span>{t("Admin centre")}</span>
      </div>
    </div>
  );
}

export function AppSidebar() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const drawerId = useId();
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      {/* Desktop sticky sidebar */}
      <aside className="sidebar sidebar-desktop" aria-label={t("Admin navigation")}>
        <div>
          <BrandBlock />
          <NavGroups />
        </div>

        <div className="sidebar-footer">
          <div
            className="sidebar-utilities"
            style={{
              display: "flex",
              gap: 8,
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <ThemeToggle />
            <LanguageSwitcher hideLabel />
          </div>
          <LogoutButton />
        </div>
      </aside>

      {/* Mobile top bar + drawer */}
      <header className="admin-mobile-bar">
        <BrandBlock />
        <div className="admin-mobile-bar-actions">
          <ThemeToggle />
          <LanguageSwitcher hideLabel />
          <button
            type="button"
            className="admin-mobile-menu-btn"
            aria-expanded={open}
            aria-controls={drawerId}
            aria-label={t("Open admin menu")}
            onClick={() => setOpen(true)}
          >
            <span aria-hidden>☰</span>
          </button>
        </div>
      </header>

      {open ? (
        <div className="admin-mobile-drawer-root">
          <button
            type="button"
            className="admin-mobile-drawer-backdrop"
            aria-label={t("Close admin menu")}
            onClick={() => setOpen(false)}
          />
          <aside
            className="admin-mobile-drawer"
            id={drawerId}
            aria-label={t("Admin menu")}
          >
            <div className="admin-mobile-drawer-head">
              <BrandBlock />
              <button
                type="button"
                className="admin-mobile-drawer-close"
                onClick={() => setOpen(false)}
              >
                {t("Close")}
              </button>
            </div>
            <NavGroups onNavigate={() => setOpen(false)} />
            <div className="admin-mobile-drawer-foot">
              <LogoutButton />
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
