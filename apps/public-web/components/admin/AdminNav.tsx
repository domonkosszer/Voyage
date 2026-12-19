"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, CalendarDays, Layers3, Images, Users, Settings, Megaphone } from "lucide-react";
import type { CmsRole } from "@/lib/admin-auth";
const groups = [{ title: "OVERVIEW", items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }] }, { title: "MANAGE", items: [{ href: "/admin/posts", label: "Blog & Articles", icon: FileText }, { href: "/admin/updates", label: "Posts & Updates", icon: Megaphone }, { href: "/admin/events", label: "Events", icon: CalendarDays }, { href: "/admin/collections", label: "Collections", icon: Layers3 }, { href: "/admin/media", label: "Media", icon: Images }] }, { title: "WORKSPACE", items: [{ href: "/admin/accounts", label: "Accounts", icon: Users }, { href: "/admin/settings", label: "Settings", icon: Settings }] }];
export default function AdminNav({ role }: { role: CmsRole }) {
    const pathname = usePathname();
    const admin = role === "ADMIN" || role === "SUPER_ADMIN";
    return <nav aria-label="Admin navigation" className="admin-nav">{groups.map(group => { const items = group.items.filter(item => admin || ["/admin", "/admin/posts", "/admin/updates", "/admin/media", "/admin/settings"].includes(item.href)); return items.length ? <div className="admin-navgroup" key={group.title}><p>{group.title}</p><div className="admin-navlinks">{items.map(({ href, label, icon: Icon }) => { const active = pathname === href || (href !== "/admin" && pathname.startsWith(href + "/")); return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={active ? "active" : ""}><Icon size={17} strokeWidth={1.8} aria-hidden="true" /><span>{label}</span></Link>; })}</div></div> : null; })}</nav>;
}
