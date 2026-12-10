"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { Brand } from "./brand";
import { Button } from "./ui/button";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { LocaleProvider, useLocale } from "@/features/i18n/locale-context";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CalendarOff,
  CalendarPlus,
  ChevronRight,
  DoorOpen,
  FlaskConical,
  GraduationCap,
  History,
  Languages,
  LayoutDashboard,
  Menu,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  Upload,
  Users,
  Vote,
  Waypoints,
} from "lucide-react";

function buildNavLinks(role, t) {
  const isStaff = role !== "STUDENT";
  const isOps = ["ADMIN", "COORDINATOR", "HOD"].includes(role);
  const isManager = ["ADMIN", "COORDINATOR"].includes(role);

  return [
    { href: "/dashboard", label: t("nav.dashboard"), icon: LayoutDashboard },
    { href: "/timetable", label: t("nav.timetable"), icon: CalendarDays },
    { href: "/dashboard/rooms", label: t("nav.roomFinder"), icon: DoorOpen },
    {
      href: "/dashboard/students",
      label: isStaff ? t("nav.studentLookup") : t("nav.myProfile"),
      icon: Search,
    },
    ...(isStaff ? [{ href: "/dashboard/sections", label: t("nav.sectionAnalytics"), icon: Users }] : []),
    ...(isOps ? [{ href: "/dashboard/admin/overrides", label: t("nav.examOverrides"), icon: ShieldAlert }] : []),
    ...(isManager ? [{ href: "/dashboard/admin/timetable-import", label: t("nav.publishTimetable"), icon: Upload }] : []),
    { href: "/buildings", label: t("nav.buildings"), icon: Building2 },
    ...(["FACULTY", "HOD", "STUDENT"].includes(role)
      ? [{ href: "/calendar-feeds", label: t("nav.calendarFeeds"), icon: CalendarPlus }]
      : []),
    { href: "/notifications", label: t("nav.notifications"), icon: Bell },
    ...(["ADMIN", "COORDINATOR", "STUDENT"].includes(role)
      ? [{ href: "/makeup-polls", label: t("nav.makeupPolls"), icon: Vote }]
      : []),
    ...(isStaff
      ? [
          { href: "/leave", label: t("nav.leaveImpact"), icon: CalendarOff },
          { href: "/dashboard/makeup", label: t("nav.makeupScheduler"), icon: CalendarPlus },
          { href: "/cover-requests", label: t("nav.coverRequests"), icon: ShieldCheck },
        ]
      : []),
    ...(isManager
      ? [
          { href: "/resolutions", label: t("nav.resolutions"), icon: Waypoints },
          { href: "/simulation", label: t("nav.simulation"), icon: FlaskConical },
          { href: "/admin", label: t("nav.masterData"), icon: Settings2 },
        ]
      : []),
    ...(["FACULTY", "HOD", "COORDINATOR"].includes(role)
      ? [{ href: "/delivery", label: t("nav.delivery"), icon: CalendarDays }]
      : []),
    ...(isOps ? [{ href: "/classes-owed", label: t("nav.classesOwed"), icon: GraduationCap }] : []),
    ...(isStaff ? [{ href: "/workload", label: t("nav.workload"), icon: Timer }] : []),
    ...(isOps
      ? [
          { href: "/reports", label: t("nav.reports"), icon: BarChart3 },
          { href: "/audit", label: t("nav.audit"), icon: History },
        ]
      : []),
    ...(role === "ADMIN" ? [{ href: "/admin/accounts", label: t("nav.accountAccess"), icon: ShieldCheck }] : []),
  ];
}

function AppShellInner({ name, role, department, children }) {
  const path = usePathname();
  const drawerRef = useRef(null);
  const menuBtnRef = useRef(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { locale, toggleLocale, t } = useLocale();

  const links = buildNavLinks(role, t);

  function isActiveLink(href) {
    if (href === "/dashboard") return path === "/dashboard";
    return path === href || path.startsWith(`${href}/`);
  }

  const pageTitle = links.find((link) => isActiveLink(link.href))?.label || "Workspace";
  const roleLabel =
    role === "HOD"
      ? "Head of department"
      : role.charAt(0) + role.slice(1).toLowerCase();

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  const campusBadge = (
    <div className="campus-card">
      <span className="campus-icon">
        <GraduationCap size={23} aria-hidden="true" />
      </span>
      <p>
        Lovely Professional
        <br />
        <strong>University</strong>
      </p>
      <span className="campus-tag">LPU</span>
    </div>
  );

  const navList = (
    <nav aria-label="Main navigation" className="sidebar-nav">
      {links.map((item) => {
        const Icon = item.icon;
        const active = isActiveLink(item.href);
        const skipPrefetch = [
          "/notifications",
          "/audit",
          "/makeup-polls",
          "/calendar-feeds",
          "/simulation",
        ].includes(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={skipPrefetch ? false : undefined}
            aria-current={active ? "page" : undefined}
            className={`sidebar-link ${active ? "is-active" : ""}`}
            onClick={() => drawerRef.current?.close()}
          >
            <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
            <span>{item.label}</span>
            {active && (
              <span className="nav-active-dot" aria-hidden="true">
                <ChevronRight size={13} />
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Brand />
        {campusBadge}
        <p className="nav-section-label">{t("nav.workspace")}</p>
        {navList}
        <div className="sidebar-bottom">
          <div className="semester-note">
            <Sparkles size={20} aria-hidden="true" />
            <h2>{t("sidebar.headline")}</h2>
            <p>{t("sidebar.sub")}</p>
            <Link href="/timetable">
              {t("sidebar.cta")} <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <p className="sidebar-footnote">SlotWise · Academic workspace</p>
        </div>
      </aside>

      <div className="app-workspace min-w-0">
        <header className="app-topbar">
          <button
            ref={menuBtnRef}
            className="button button-secondary lg:hidden"
            aria-haspopup="dialog"
            aria-expanded={drawerOpen}
            onClick={() => {
              drawerRef.current?.showModal();
              setDrawerOpen(true);
            }}
          >
            <Menu size={18} aria-hidden="true" />
            Menu
          </button>

          <div className="topbar-breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>{pageTitle}</strong>
          </div>

          <button
            type="button"
            onClick={toggleLocale}
            className="button button-secondary"
            aria-label="Switch language between English and Hindi"
            title="Toggle EN / हिन्दी"
          >
            <Languages size={16} aria-hidden="true" />
            <span>{locale === "en" ? "EN / हिं" : "हिं / EN"}</span>
          </button>

          <div className="topbar-account">
            <span className="user-avatar" aria-hidden="true">
              {initials}
            </span>
            <div className="topbar-user">
              <span>{name}</span>
              <small>
                {roleLabel} · {department}
              </small>
            </div>
          </div>
          <LogoutButton />
        </header>
        {children}
      </div>

      <dialog
        ref={drawerRef}
        className="app-drawer"
        onClose={() => {
          setDrawerOpen(false);
          menuBtnRef.current?.focus();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) drawerRef.current?.close();
        }}
        aria-labelledby="menu-title"
      >
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 id="menu-title" className="font-semibold">
            Navigation
          </h2>
          <Button variant="secondary" onClick={() => drawerRef.current?.close()}>
            Close menu
          </Button>
        </div>
        {campusBadge}
        <p className="my-5 break-words text-sm">
          {department} · {roleLabel}
        </p>
        {navList}
      </dialog>
    </div>
  );
}

export function AppShell(props) {
  return (
    <LocaleProvider>
      <AppShellInner {...props} />
    </LocaleProvider>
  );
}
