import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Folder, Heart, Columns, LayoutDashboard, Plus, X, Menu, Users, LogOut, MessageSquare, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import CreateProjectModal from "@/components/modals/create-project-modal";
import { queryClient } from "@/lib/queryClient";
import { useSidebar } from "@/hooks/use-sidebar";

export default function Sidebar() {
  const [location] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const { collapsed, toggle } = useSidebar();

  // Check admin status
  const { data: adminStatus } = useQuery<{
    isAdmin: boolean;
    impersonateUserId?: string;
    user: { id: string; username: string; role: string } | null;
  }>({
    queryKey: ["/api/admin/view-status"],
  });

  const baseNavItems = [
    { path: "/", label: "Dashboard", icon: LayoutDashboard },
    { path: "/projects", label: "Projects", icon: Folder },
    { path: "/wishlist", label: "Wishlist", icon: Heart },
  ];

  // Add User Management for admins
  const navItems = adminStatus?.isAdmin 
    ? [...baseNavItems, { path: "/admin/users", label: "User Management", icon: Users }]
    : baseNavItems;

  const isActive = (path: string) => {
    if (path === "/") {
      return location === "/";
    }
    return location.startsWith(path);
  };

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/logout", { method: "POST" });
      if (!res.ok) throw new Error("Logout failed");
      return res.json();
    },
    onSuccess: () => {
      queryClient.clear();
      window.location.href = "/login";
    },
  });

  const sidebarWidth = collapsed ? "w-16" : "w-64";

  return (
    <>
      {/* Mobile Header */}
      <div className="lg:hidden bg-white shadow-sm border-b border-slate-200 p-4 fixed top-0 left-0 right-0 z-30">
        <div className="flex items-center justify-between">
          <button 
            onClick={() => setIsMobileOpen(true)}
            className="text-gray-600 hover:text-gray-900 transition-all duration-300 hover:scale-110 hover:rotate-3"
            data-testid="button-open-sidebar"
          >
            <Menu className="h-6 w-6 transition-transform duration-300" />
          </button>
          <div className="w-4 h-4 flex items-center justify-center">
            <img src="/tekpro-icon-transparente.png" alt="Company Logo" className="h-4 w-4" />
          </div>
          <div className="w-6"></div>
        </div>
      </div>

      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsMobileOpen(false)}
          data-testid="overlay-sidebar"
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "bg-white shadow-sm border-r border-slate-200 fixed h-full z-50 lg:z-10 transition-all duration-300 ease-in-out",
        sidebarWidth,
        isMobileOpen ? "translate-x-0 w-64" : "-translate-x-full lg:translate-x-0"
      )}>
        <div className={cn("flex flex-col h-full", collapsed ? "p-2 pt-4" : "p-6")}>
          {/* Header / Logo */}
          <div className={cn("flex items-center mb-6", collapsed ? "justify-center" : "justify-between")}>
            {!collapsed && (
              <div className="flex-1 flex justify-center">
                <img src="/tekpro-logo.png" alt="Company Logo" className="h-9" />
              </div>
            )}
            {/* Collapse toggle - desktop */}
            <button
              onClick={toggle}
              className="hidden lg:flex items-center justify-center h-8 w-8 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-all duration-200"
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            </button>
            {/* Close button - mobile */}
            <Button 
              variant="ghost" 
              size="sm" 
              className="lg:hidden transition-all duration-300 hover:scale-110 hover:rotate-90"
              onClick={() => setIsMobileOpen(false)}
              data-testid="button-close-sidebar"
            >
              <X className="h-4 w-4 transition-transform duration-300" />
            </Button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1 flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const linkContent = (
                <Link 
                  key={item.path} 
                  href={item.path}
                  className={cn(
                    "group w-full flex items-center rounded-lg text-sm font-medium transition-all duration-300",
                    collapsed ? "justify-center px-2 py-2.5" : "space-x-3 px-3 py-2",
                    isActive(item.path)
                      ? "bg-blue-50 text-primary-blue border-l-4 border-primary-blue"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  )}
                  onClick={() => setIsMobileOpen(false)}
                  data-testid={`link-${item.label.toLowerCase().replace(' ', '-')}`}
                >
                  <Icon className={cn("h-4 w-4 flex-shrink-0 transition-all duration-300 group-hover:scale-110", collapsed && "h-5 w-5")} />
                  {!collapsed && (
                    <span className="transition-all duration-300 group-hover:translate-x-1">{item.label}</span>
                  )}
                </Link>
              );

              if (collapsed) {
                return (
                  <Tooltip key={item.path} delayDuration={0}>
                    <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                    <TooltipContent side="right" className="text-xs">{item.label}</TooltipContent>
                  </Tooltip>
                );
              }
              return linkContent;
            })}
          </nav>

          {/* Bottom actions */}
          <div className={cn("pt-4 border-t border-slate-200 space-y-1", collapsed ? "mt-auto" : "mt-8")}>
            {collapsed ? (
              <>
                <Tooltip delayDuration={0}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => setShowCreateProject(true)}
                      className="group w-full flex items-center justify-center py-2.5 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-300"
                      data-testid="button-new-project"
                    >
                      <Plus className="h-5 w-5 transition-all duration-300 group-hover:scale-110 group-hover:rotate-90" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs">New Project</TooltipContent>
                </Tooltip>
                <Tooltip delayDuration={0}>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => logoutMutation.mutate()}
                      disabled={logoutMutation.isPending}
                      className="group w-full flex items-center justify-center py-2.5 rounded-lg text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-300 disabled:opacity-50"
                      data-testid="button-logout"
                    >
                      <LogOut className="h-5 w-5 transition-all duration-300 group-hover:rotate-12" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="right" className="text-xs">
                    {logoutMutation.isPending ? "Logging out..." : "Logout"}
                  </TooltipContent>
                </Tooltip>
              </>
            ) : (
              <>
                <button
                  onClick={() => setShowCreateProject(true)}
                  className="group w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-300"
                  data-testid="button-new-project"
                >
                  <Plus className="h-4 w-4 transition-all duration-300 group-hover:scale-110 group-hover:rotate-90" />
                  <span className="transition-all duration-300 group-hover:translate-x-1">New Project</span>
                </button>
                <button
                  onClick={() => logoutMutation.mutate()}
                  disabled={logoutMutation.isPending}
                  className="group w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  data-testid="button-logout"
                >
                  <LogOut className="h-4 w-4 transition-all duration-300 group-hover:rotate-12" />
                  <span className="transition-all duration-300 group-hover:translate-x-1">
                    {logoutMutation.isPending ? "Logging out..." : "Logout"}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      <CreateProjectModal 
        open={showCreateProject} 
        onOpenChange={setShowCreateProject} 
      />
    </>
  );
}
