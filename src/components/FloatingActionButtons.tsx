import { DEALS_PAGE_PATH, SUPPORT_PHONE_DISPLAY, SUPPORT_WHATSAPP_URL } from "@/lib/site";
import { Button } from "@/components/ui/button";
import { BadgePercent, MessageCircle } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const floatingActions = [
  {
    className: "bg-[#25D366] text-white hover:bg-[#1fbd59]",
    description: SUPPORT_PHONE_DISPLAY,
    external: true,
    href: SUPPORT_WHATSAPP_URL,
    icon: MessageCircle,
    label: "WhatsApp",
  },
  {
    className: "bg-primary text-primary-foreground hover:bg-primary/90",
    description: "Latest offers",
    external: false,
    href: DEALS_PAGE_PATH,
    icon: BadgePercent,
    label: "Deals",
  },
] as const;

export function FloatingActionButtons() {
  const location = useLocation();

  if (location.pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <div className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-3 md:bottom-6 md:right-6">
      {floatingActions.map((action) => {
        const Icon = action.icon;
        const buttonContent = (
          <>
            <Icon className="h-5 w-5 shrink-0" />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-sm font-semibold">{action.label}</span>
              <span className="hidden text-[11px] opacity-90 sm:block">
                {action.description}
              </span>
            </span>
          </>
        );

        return (
          <Button
            key={action.label}
            asChild
            className={`h-auto min-h-12 justify-start gap-3 rounded-full px-4 py-3 shadow-xl shadow-black/10 transition-transform hover:-translate-y-0.5 ${action.className}`}
          >
            {action.external ? (
              <a
                href={action.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open WhatsApp chat with ${SUPPORT_PHONE_DISPLAY}`}
              >
                {buttonContent}
              </a>
            ) : (
              <Link to={action.href} aria-label="View current deals">
                {buttonContent}
              </Link>
            )}
          </Button>
        );
      })}
    </div>
  );
}
