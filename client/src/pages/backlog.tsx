import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ClipboardList, ChevronDown, ChevronRight, Layers } from "lucide-react";
import type { Project, Task } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

export default function Backlog() {
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());

  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: backlogTasks = [], isLoading: backlogLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${selectedProject}/backlog`],
    enabled: !!selectedProject,
  });

  // Get sub-task counts for all parent tasks in batch
  const parentTaskIds = backlogTasks.map(t => t.id);
  const { data: subTaskCounts = {} } = useQuery<Record<string, { total: number; completed: number }>>({
    queryKey: ["subtask-counts", parentTaskIds.join(",")],
    queryFn: async () => {
      if (parentTaskIds.length === 0) return {};
      const res = await apiRequest("POST", "/api/tasks/subtask-counts", { parentTaskIds });
      return res.json();
    },
    enabled: parentTaskIds.length > 0,
  });

  // Expanded task sub-tasks fetcher (per-task)
  const toggleExpand = (taskId: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      wishlist: { label: "Wishlist", className: "bg-purple-50 text-purple-700 border-purple-200" },
      todo: { label: "To-Do", className: "bg-slate-100 text-slate-700 border-slate-200" },
      in_progress: { label: "In Progress", className: "bg-amber-50 text-amber-700 border-amber-200" },
      review: { label: "Review", className: "bg-cyan-50 text-cyan-700 border-cyan-200" },
      done: { label: "Done", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    };
    const info = map[status] || { label: status, className: "bg-gray-100 text-gray-700" };
    return <Badge variant="outline" className={info.className}>{info.label}</Badge>;
  };

  const getDifficultyBadge = (difficulty: string | null | undefined) => {
    if (!difficulty) return null;
    const map: Record<string, { className: string; label: string }> = {
      easy: { className: "border-green-300 text-green-700 bg-green-50", label: "Easy" },
      medium: { className: "border-yellow-300 text-yellow-700 bg-yellow-50", label: "Medium" },
      hard: { className: "border-orange-300 text-orange-700 bg-orange-50", label: "Hard" },
      expert: { className: "border-red-300 text-red-700 bg-red-50", label: "Expert" },
    };
    const info = map[difficulty];
    if (!info) return null;
    return <Badge variant="outline" className={`text-[10px] ${info.className}`}>{info.label}</Badge>;
  };

  const getImportanceBadge = (importance: string | null | undefined) => {
    if (!importance || importance === "medium") return null;
    const map: Record<string, string> = {
      urgent: "border-red-400 text-red-700 bg-red-50",
      high: "border-orange-300 text-orange-700 bg-orange-50",
      low: "border-gray-300 text-gray-600 bg-gray-50",
    };
    return <Badge variant="outline" className={`text-[10px] ${map[importance] || ""}`}>{importance}</Badge>;
  };

  const isLoading = projectsLoading;

  if (isLoading) {
    return (
      <div className="p-6 pt-20 lg:pt-6">
        <Skeleton className="h-8 w-40 mb-2" />
        <Skeleton className="h-4 w-64 mb-6" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-6 pt-20 lg:pt-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Backlog</h2>
          <p className="text-gray-600">View tasks and their sub-task progress</p>
        </div>
        <div className="flex items-center space-x-4">
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select Project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!selectedProject ? (
        <div className="text-center py-16">
          <ClipboardList className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Select a project</h3>
          <p className="text-gray-500">Choose a project to view its backlog</p>
        </div>
      ) : backlogLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </div>
      ) : backlogTasks.length === 0 ? (
        <div className="text-center py-16">
          <Layers className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Backlog is empty</h3>
          <p className="text-gray-500">All tasks are either completed or assigned to sprints</p>
        </div>
      ) : (
        <div className="space-y-3">
          {backlogTasks.map((task) => {
            const counts = subTaskCounts[task.id];
            const hasSubTasks = counts && counts.total > 0;
            const isExpanded = expandedTasks.has(task.id);
            const progressPct = hasSubTasks ? Math.round((counts.completed / counts.total) * 100) : 0;

            return (
              <Card key={task.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    {/* Expand toggle */}
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`h-7 w-7 p-0 flex-shrink-0 ${hasSubTasks ? "text-gray-600 hover:text-gray-900" : "text-transparent cursor-default"}`}
                      onClick={() => hasSubTasks && toggleExpand(task.id)}
                      disabled={!hasSubTasks}
                    >
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </Button>

                    {/* Task info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-sm font-semibold text-gray-900 truncate">{task.title}</h4>
                        {getStatusBadge(task.status)}
                        {getDifficultyBadge((task as any).difficulty)}
                        {getImportanceBadge((task as any).importance)}
                      </div>
                      {task.description && (
                        <p className="text-xs text-gray-500 truncate">{task.description}</p>
                      )}
                    </div>

                    {/* Sub-task progress */}
                    {hasSubTasks && (
                      <div className="flex-shrink-0 w-40">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] text-gray-500">Sub-tasks</span>
                          <span className="text-[10px] font-medium text-gray-700">{counts.completed}/{counts.total}</span>
                        </div>
                        <Progress value={progressPct} className="h-1.5" />
                      </div>
                    )}

                    {/* Assigned user */}
                    {(task as any).assigned_to_full_name && (
                      <span className="text-[10px] text-gray-500 flex-shrink-0">
                        {(task as any).assigned_to_full_name}
                      </span>
                    )}
                  </div>

                  {/* Expanded sub-tasks */}
                  {isExpanded && hasSubTasks && (
                    <SubTaskList parentTaskId={task.id} />
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SubTaskList({ parentTaskId }: { parentTaskId: string }) {
  const { data: subTasks = [], isLoading } = useQuery<Task[]>({
    queryKey: [`/api/tasks/${parentTaskId}/subtasks`],
  });

  const getStatusDot = (status: string) => {
    const colors: Record<string, string> = {
      wishlist: "bg-purple-400",
      todo: "bg-slate-400",
      in_progress: "bg-amber-400",
      review: "bg-cyan-400",
      done: "bg-emerald-400",
    };
    return colors[status] || "bg-gray-400";
  };

  if (isLoading) return <div className="ml-10 mt-3"><Skeleton className="h-8 w-full" /></div>;

  return (
    <div className="ml-10 mt-3 space-y-1.5 border-l-2 border-gray-200 pl-4">
      {subTasks.map((st) => (
        <div key={st.id} className="flex items-center gap-2 py-1">
          <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getStatusDot(st.status)}`} />
          <span className={`text-xs flex-1 truncate ${st.status === "done" ? "line-through text-gray-400" : "text-gray-700"}`}>
            {st.title}
          </span>
          {(st as any).difficulty && (st as any).difficulty !== "medium" && (
            <Badge variant="outline" className={`text-[9px] px-1 py-0 h-3.5 ${
              (st as any).difficulty === "easy" ? "border-green-300 text-green-600" :
              (st as any).difficulty === "hard" ? "border-orange-300 text-orange-600" :
              (st as any).difficulty === "expert" ? "border-red-300 text-red-600" : ""
            }`}>
              {(st as any).difficulty}
            </Badge>
          )}
          <span className="text-[10px] text-gray-400 flex-shrink-0 capitalize">{st.status.replace("_", " ")}</span>
        </div>
      ))}
    </div>
  );
}
