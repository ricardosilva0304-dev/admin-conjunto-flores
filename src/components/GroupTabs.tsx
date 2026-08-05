"use client";
import { NavGroup } from "@/lib/navConfig";

interface GroupTabsProps {
  group: NavGroup;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function GroupTabs({ group, activeTab, setActiveTab }: GroupTabsProps) {
  // Si el grupo solo tiene una pestaña interna (que además coincide con el
  // id del grupo), no hay nada que navegar aquí.
  if (group.children.length <= 1) return null;

  return (
    <div className="flex items-center gap-1.5 px-3 sm:px-8 py-2 bg-black/95 overflow-x-auto no-scrollbar border-t border-white/5">
      {group.children.map((child) => {
        const isActive = activeTab === child.id;
        return (
          <button
            key={child.id}
            onClick={() => setActiveTab(child.id)}
            className={`
              shrink-0 px-3.5 py-1.5 rounded-lg text-[11px] font-black uppercase tracking-wide transition-all
              ${isActive
                ? "bg-emerald-500 text-black"
                : "text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06]"
              }
            `}
          >
            {child.label}
          </button>
        );
      })}
    </div>
  );
}
