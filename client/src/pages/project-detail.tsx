import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, Plus, Clock, CheckCircle, Folder, Edit2, RefreshCw, Eye, LayoutGrid, List, Timer, BarChart3, ChevronDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Link } from "wouter";
import { AdminCreatedBadge } from "@/components/ui/admin-created-badge";
import { OwnerBadge } from "@/components/ui/owner-badge";
import NotificationBell from "@/components/notifications/notification-bell";
import KanbanColumn from "@/components/kanban/kanban-column";
import CreateTaskModal from "@/components/modals/create-task-modal";
import ProjectQuickNotes from "@/components/notes/project-quick-notes";
import ProjectMembers from "@/components/project/project-members";
import TodaysFocus from "@/components/project/todays-focus";
import SyncIndicator from "@/components/project/sync-indicator";
import FloatingNoteButton from "@/components/ui/floating-note-button";
import TaskCalendar from "@/components/calendar/task-calendar";
import ProjectSprints from "@/components/project/project-sprints";
import ProjectBacklog from "@/components/project/project-backlog";
import AttachmentList from "@/components/attachments/attachment-list";
import { useProjectSync } from "@/hooks/use-project-sync";
import type { Project, Task } from "@shared/schema";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type UiStatus = "wishlist" | "todo" | "in-process" | "review" | "finished";

export default function ProjectDetail() {
  const { id } = useParams();
  const [showCreateTask, setShowCreateTask] = useState(false);
  
  // Get current user
  const { data: session } = useQuery<{ user: { id: string; username: string; email: string; full_name: string; role: string } }>({
    queryKey: ["/api/session"],
  });
  
  // Hook para sincronización automática del proyecto
  const { forceSync } = useProjectSync({ 
    projectId: id!, 
    enabled: true,
    pollInterval: 5000 // 5 segundos para proyectos compartidos
  });
  const [defaultStatusUi, setDefaultStatusUi] = useState<UiStatus>("wishlist");
  const [selectedSprintId, setSelectedSprintId] = useState<string>("all");

  // Función para scroll suave a la sección del kanban
  const scrollToKanban = (status: string) => {
    const kanbanSection = document.getElementById('kanban-section');
    if (kanbanSection) {
      kanbanSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // ---- Edit Project modal state ----
  const [showEditProject, setShowEditProject] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftCategory, setDraftCategory] = useState("");
  const { toast } = useToast();

  // Obtener miembros para el indicador de sync
  const { data: members = [] } = useQuery({
    queryKey: [`/api/projects/${id}/members`],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${id}/members`);
      if (!res.ok) throw new Error("Failed to fetch members");
      return res.json();
    },
    enabled: !!id
  });

  const { data: project, isLoading: projectLoading } = useQuery<Project>({
    queryKey: ["/api/projects", id],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${id}`);
      if (!response.ok) throw new Error("Project not found");
      return response.json();
    },
  });

  const { data: allTasks = [], isLoading: tasksLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  // Fetch sprints for this project
  const { data: sprints = [] } = useQuery<Array<{ id: string; name: string; status: string; startDate: string; endDate: string }>>({
    queryKey: [`/api/projects/${id}/sprints`],
    enabled: !!id,
  });

  // Auto-select the active sprint as default
  useEffect(() => {
    if (sprints.length > 0 && selectedSprintId === "all") {
      const active = sprints.find(s => s.status === "active");
      if (active) setSelectedSprintId(active.id);
    }
  }, [sprints]);

  // Fetch task IDs for the selected sprint
  const { data: sprintTasksList = [] } = useQuery<any[]>({
    queryKey: [`/api/sprints/${selectedSprintId}/tasks`],
    enabled: selectedSprintId !== "all" && !!selectedSprintId,
  });
  const sprintTaskIds = new Set(sprintTasksList.map((t: any) => t.id));

  // Filtrar tasks del proyecto, opcionalmente por sprint
  const projectTasks = allTasks.filter(task => task.projectId === id);
  const boardTasks = selectedSprintId === "all"
    ? projectTasks
    : projectTasks.filter(task => sprintTaskIds.has(task.id) || ((task as any).parentTaskId && sprintTaskIds.has((task as any).parentTaskId)));
  const wishlistTasks = boardTasks.filter(task => task.status === "wishlist");
  const todoTasks      = boardTasks.filter(task => task.status === "todo");
  const inProcessTasks = boardTasks.filter(task => task.status === "in_progress");
  const reviewTasks    = boardTasks.filter(task => task.status === "review");
  const finishedTasks  = boardTasks.filter(task => task.status === "done");

  const isLoading = projectLoading || tasksLoading;

  const getCategoryColor = (category: string) => {
    switch ((category || "").toLowerCase()) {
      case "development": return "bg-green-100 text-green-800";
      case "design": return "bg-blue-100 text-blue-800";
      case "marketing": return "bg-purple-100 text-purple-800";
      case "research": return "bg-orange-100 text-orange-800";
      case "data": return "bg-indigo-100 text-indigo-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getCategoryIcon = (category: string) => {
    switch ((category || "").toLowerCase()) {
      case "development": return "💻";
      case "implementations": return "⚙️";
      case "software-installation": return "💿";
      case "hardware-installation": return "🖥️";
      case "training": return "📚";
      case "design": return "🎨";
      case "data": return "📊";
      case "research": return "🔬";
      case "marketing": return "📈";
      case "other": return "📋";
      default: return "📁";
    }
  };

  // ---- Edit Project mutation ----
  const updateProjectMutation = useMutation({
    mutationFn: async () => {
      if (!project) return;
      await apiRequest("PUT", `/api/projects/${project.id}`, {
        name: draftName.trim(),
        description: draftDescription.trim() || null,
        category: draftCategory.trim() || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: "Saved", description: "Project updated successfully." });
      setShowEditProject(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update project. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Pre-carga de datos al abrir el modal
  const openEditModal = () => {
    if (!project) return;
    setDraftName(project.name ?? "");
    setDraftDescription(project.description ?? "");
    setDraftCategory(project.category ?? "");
    setShowEditProject(true);
  };

  if (isLoading) {
    return (
      <div className="p-6 pt-20 lg:pt-6">
        <div className="flex items-center space-x-4 mb-8">
          <Skeleton className="h-10 w-10" />
          <div>
            <Skeleton className="h-8 w-64 mb-2" />
            <Skeleton className="h-4 w-96" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {[...Array(3)].map((_, i) => (<Skeleton key={i} className="h-24 rounded-xl" />))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (<Skeleton key={i} className="h-96 rounded-xl" />))}
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-6 pt-20 lg:pt-6">
        <div className="text-center py-16">
          <Folder className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Project not found</h3>
          <p className="text-gray-500 mb-6">The project you're looking for doesn't exist</p>
          <Link href="/projects">
            <Button className="bg-primary-blue text-white hover:bg-blue-600">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Projects
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // Progreso: done / total
  const progress = projectTasks.length > 0
    ? (finishedTasks.length / projectTasks.length) * 100
    : 0;

  return (
    <div className="p-6 pt-20 lg:pt-6 relative overflow-hidden" data-testid="page-project-detail">
      {/* Elementos decorativos flotantes */}
      <div className="absolute top-10 right-10 w-16 h-16 bg-blue-200/20 rounded-full animate-bounce-slow"></div>
      <div className="absolute top-32 right-32 w-12 h-12 bg-emerald-200/20 rounded-full animate-pulse-slow" style={{animationDelay: '1s'}}></div>
      <div className="absolute bottom-20 right-20 w-20 h-20 bg-purple-200/20 rounded-full animate-bounce-slow" style={{animationDelay: '2s'}}></div>
      {/* Header */}
      <div className="mb-8 animate-fade-in-up">
        {/* Row 1: Back + Name + Actions */}
        <div className="flex items-center gap-3 mb-3">
          <Link href="/projects">
            <Button 
              variant="ghost" 
              size="sm" 
              data-testid="button-back-to-projects" 
              className="h-8 px-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 flex-shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="w-10 h-10 bg-primary-blue rounded-lg flex items-center justify-center text-lg flex-shrink-0">
            <span>{getCategoryIcon(project.category)}</span>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900 truncate" data-testid="text-project-name">
              {project.name}
            </h2>
          </div>
          {/* Member avatars */}
          <div className="flex items-center gap-0.5 flex-shrink-0 mr-2">
            {members.slice(0, 4).map((m: any, i: number) => (
              <div
                key={m.userId || i}
                className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-[10px] font-bold text-white border-2 border-white -ml-1.5 first:ml-0"
                title={m.username || m.userId}
              >
                {(m.full_name || m.username || "?").charAt(0).toUpperCase()}
              </div>
            ))}
            {members.length > 4 && (
              <div className="w-7 h-7 rounded-full bg-gray-200 flex items-center justify-center text-[10px] font-medium text-gray-600 border-2 border-white -ml-1.5">
                +{members.length - 4}
              </div>
            )}
            <ProjectMembers projectId={id!} isOwner={true} compact />
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <NotificationBell />
            <Button
              variant="ghost"
              size="sm"
              onClick={openEditModal}
              data-testid="button-edit-project"
              className="h-8 w-8 p-0 text-gray-500 hover:text-blue-600 hover:bg-blue-50"
            >
              <Edit2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={forceSync}
              title="Sync"
              data-testid="button-sync-project"
              className="h-8 w-8 p-0 text-gray-500 hover:text-green-600 hover:bg-green-50"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
            <Button
              size="sm"
              onClick={() => { setDefaultStatusUi("wishlist"); setShowCreateTask(true); }}
              className="bg-primary-blue text-white hover:bg-blue-600 h-8 px-3 text-xs"
              data-testid="button-add-task"
            >
              <Plus className="h-3.5 w-3.5 mr-1" />
              Add Task
            </Button>
          </div>
        </div>

        {/* Row 2: Badges + Description + Stats */}
        <div className="ml-[52px] sm:ml-[52px]">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <OwnerBadge 
              ownerUsername={(project as any).owner_username}
              ownerFullName={(project as any).owner_full_name}
            />
            <AdminCreatedBadge 
              createdByAdminUsername={(project as any).created_by_admin_username}
            />
            <SyncIndicator 
              collaboratorCount={members.length}
              lastSyncTime={new Date()}
              isOnline={true}
            />
          </div>
          {project.description && (
            <p className="text-sm text-gray-600 mb-1 break-words" data-testid="text-project-description">
              {project.description}
            </p>
          )}
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span>{projectTasks.length} task{projectTasks.length !== 1 ? "s" : ""} total</span>
            <span>{Math.round(progress)}% complete</span>
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue="board" className="w-full">
        <TabsList className="mb-4 bg-white border shadow-sm">
          <TabsTrigger value="board" className="gap-1.5 data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700">
            <LayoutGrid className="h-3.5 w-3.5" /> Board
          </TabsTrigger>
          <TabsTrigger value="backlog" className="gap-1.5 data-[state=active]:bg-amber-50 data-[state=active]:text-amber-700">
            <List className="h-3.5 w-3.5" /> Backlog
          </TabsTrigger>
          <TabsTrigger value="sprints" className="gap-1.5 data-[state=active]:bg-purple-50 data-[state=active]:text-purple-700">
            <Timer className="h-3.5 w-3.5" /> Sprints
          </TabsTrigger>
        </TabsList>

        {/* ===== BOARD TAB ===== */}
        <TabsContent value="board">
          {/* Stat cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            <Card className="group cursor-pointer hover:shadow-md transition-all" onClick={() => scrollToKanban('wishlist')}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Folder className="text-purple-600 h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-gray-500">Wishlist</p>
                    <p className="text-lg font-bold text-gray-900" data-testid="stat-wishlist-tasks">{wishlistTasks.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="group cursor-pointer hover:shadow-md transition-all" onClick={() => scrollToKanban('todo')}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                    <Clock className="text-slate-600 h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-gray-500">To-Do</p>
                    <p className="text-lg font-bold text-gray-900" data-testid="stat-todo-tasks">{todoTasks.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="group cursor-pointer hover:shadow-md transition-all" onClick={() => scrollToKanban('in-process')}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Clock className="text-amber-600 h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-gray-500">In Process</p>
                    <p className="text-lg font-bold text-gray-900" data-testid="stat-inprocess-tasks">{inProcessTasks.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="group cursor-pointer hover:shadow-md transition-all" onClick={() => scrollToKanban('review')}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-cyan-100 rounded-lg flex items-center justify-center">
                    <Eye className="text-cyan-600 h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-gray-500">Review</p>
                    <p className="text-lg font-bold text-gray-900" data-testid="stat-review-tasks">{reviewTasks.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="group cursor-pointer hover:shadow-md transition-all" onClick={() => scrollToKanban('finished')}>
              <CardContent className="p-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                    <CheckCircle className="text-emerald-600 h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-medium text-gray-500">Finished</p>
                    <p className="text-lg font-bold text-gray-900" data-testid="stat-finished-tasks">{finishedTasks.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Notes, Attachments, Focus - Board tab only */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
            <ProjectQuickNotes projectId={id!} projectName={project?.name || "Project"} projectOwnerId={project?.userId} />
            <AttachmentList entityType="project" entityId={id!} />
            <TodaysFocus projectId={id!} />
          </div>

          {/* Sprint selector - right above the kanban */}
          <div className="flex items-center gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4 text-purple-600" />
              <span className="text-sm font-medium text-gray-700">Sprint:</span>
            </div>
            <Select value={selectedSprintId} onValueChange={setSelectedSprintId}>
              <SelectTrigger className="w-[220px] h-8 text-sm">
                <SelectValue placeholder="All Tasks" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tasks</SelectItem>
                {sprints.filter(s => s.status === "active" || s.status === "planning").map(s => (
                  <SelectItem key={s.id} value={s.id}>
                    <div className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${s.status === "active" ? "bg-green-500" : "bg-amber-500"}`} />
                      {s.name}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedSprintId !== "all" && (
              <span className="text-xs text-gray-500">{boardTasks.length} tasks in sprint</span>
            )}
          </div>

          {/* Kanban Board */}
          <div id="kanban-section" className="scroll-mt-20 bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl p-4 border">
            <div className="overflow-x-auto">
              <div className="flex gap-3 min-h-96 pb-2" style={{ minWidth: "1100px" }}>
                <KanbanColumn title="Wishlist" status="wishlist" tasks={wishlistTasks} projects={[project]} count={wishlistTasks.length} color="slate" allTasks={boardTasks} onCreateTask={(s) => { setDefaultStatusUi(s as UiStatus); setShowCreateTask(true); }} />
                <KanbanColumn title="To-Do" status="todo" tasks={todoTasks} projects={[project]} count={todoTasks.length} color="amber" allTasks={boardTasks} onCreateTask={(s) => { setDefaultStatusUi(s as UiStatus); setShowCreateTask(true); }} />
                <KanbanColumn title="In Process" status="in-process" tasks={inProcessTasks} projects={[project]} count={inProcessTasks.length} color="purple" allTasks={boardTasks} onCreateTask={(s) => { setDefaultStatusUi(s as UiStatus); setShowCreateTask(true); }} />
                <KanbanColumn title="Review" status="review" tasks={reviewTasks} projects={[project]} count={reviewTasks.length} color="cyan" allTasks={boardTasks} onCreateTask={(s) => { setDefaultStatusUi(s as UiStatus); setShowCreateTask(true); }} />
                <KanbanColumn title="Finished" status="finished" tasks={finishedTasks} projects={[project]} count={finishedTasks.length} color="emerald" allTasks={boardTasks} onCreateTask={(s) => { setDefaultStatusUi(s as UiStatus); setShowCreateTask(true); }} />
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ===== BACKLOG TAB ===== */}
        <TabsContent value="backlog">
          <ProjectBacklog projectId={id!} />
        </TabsContent>

        {/* ===== SPRINTS TAB ===== */}
        <TabsContent value="sprints">
          <ProjectSprints projectId={id!} />
        </TabsContent>
      </Tabs>

      {/* Create Task Modal */}
      <CreateTaskModal
        open={showCreateTask}
        onOpenChange={setShowCreateTask}
        defaultProject={id}
        defaultStatus={defaultStatusUi}
        defaultSprintId={selectedSprintId !== "all" ? selectedSprintId : undefined}
      />

      {/* Edit Project Modal */}
      <Dialog open={showEditProject} onOpenChange={setShowEditProject}>
        <DialogContent className="w-full max-w-md mx-4" data-testid="modal-edit-project">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="Project name"
                data-testid="input-project-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                placeholder="Describe the project"
                rows={3}
                data-testid="textarea-project-description"
              />
            </div>

            <div>
  <label className="text-sm font-medium">Category</label>
  <select
    value={draftCategory}
    onChange={(e) => setDraftCategory(e.target.value)}
    className="w-full border border-gray-300 rounded-md p-2 text-sm"
    data-testid="select-project-category"
  >
    <option value="">Select category</option>
    <option value="development">Development 💻</option>
    <option value="design">Design 🎨</option>
    <option value="marketing">Marketing 📈</option>
    <option value="research">Research 🔬</option>
    <option value="data">Data 📊</option>
  </select>
</div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setShowEditProject(false)}
                data-testid="button-cancel-edit-project"
              >
                Cancel
              </Button>
              <Button
                className="bg-primary-blue text-white hover:bg-blue-600"
                onClick={() => updateProjectMutation.mutate()}
                disabled={updateProjectMutation.isPending || !draftName.trim()}
                data-testid="button-save-edit-project"
              >
                {updateProjectMutation.isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Floating Note Button */}
      <FloatingNoteButton defaultProjectId={project.id} />
    </div>
  );
}
