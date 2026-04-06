import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ChevronDown, ChevronRight, ClipboardList } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/queryClient";
import type { Task } from "@shared/schema";

interface ProjectBacklogProps {
  projectId: string;
}

export default function ProjectBacklog({ projectId }: ProjectBacklogProps) {
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());

  const { data: backlogTasks = [], isLoading } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/backlog`],
    enabled: !!projectId,
  });

  const parentTaskIds = backlogTasks.map(t => t.id);
  const { data: subTaskCounts = {} } = useQuery<Record<string, { total: number; completed: number }>>({
    queryKey: ["subtask-counts", projectId, parentTaskIds.join(",")],
    queryFn: async () => {
      if (parentTaskIds.length === 0) return {};
      const res = await apiRequest("POST", "/api/tasks/subtask-counts", { parentTaskIds });
      return res.json();
    },
    enabled: parentTaskIds.length > 0,
  });

  const toggleExpand = (taskId: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const getStatusDot = (status: string) => {
    const colors: Record<string, string> = {
      wishlist: "bg-purple-400", todo: "bg-slate-400", in_progress: "bg-amber-400",
      review: "bg-cyan-400", done: "bg-emerald-400",
    };
    return colors[status] || "bg-gray-400";
  };

  return (
    <Card className="group transition-all duration-300 hover:shadow-2xl hover:shadow-orange-500/10 hover:-translate-y-1 animate-fade-in-up">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg font-bold flex items-center gap-2">
          <ClipboardList className="h-5 w-5 text-orange-600" />
          Backlog
          {backlogTasks.length > 0 && (
            <Badge variant="outline" className="ml-1 text-[10px]">{backlogTasks.length}</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : backlogTasks.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">All tasks are assigned to sprints or completed</p>
        ) : (
          <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
            {backlogTasks.map((task) => {
              const counts = subTaskCounts[task.id];
              const hasSubTasks = counts && counts.total > 0;
              const isExpanded = expandedTasks.has(task.id);
              const progressPct = hasSubTasks ? Math.round((counts.completed / counts.total) * 100) : 0;

              return (
                <div key={task.id} className="border rounded-lg p-2.5 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`h-5 w-5 p-0 flex-shrink-0 ${hasSubTasks ? "text-gray-500 hover:text-gray-700" : "text-transparent cursor-default"}`}
                      onClick={() => hasSubTasks && toggleExpand(task.id)}
                      disabled={!hasSubTasks}
                    >
                      {isExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    </Button>

                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${getStatusDot(task.status)}`} />

                    <span className="text-sm font-medium flex-1 truncate">{task.title}</span>

                    {(task as any).difficulty && (task as any).difficulty !== "medium" && (
                      <Badge variant="outline" className={`text-[9px] px-1 py-0 h-3.5 ${
                        (task as any).difficulty === "easy" ? "border-green-300 text-green-600" :
                        (task as any).difficulty === "hard" ? "border-orange-300 text-orange-600" :
                        (task as any).difficulty === "expert" ? "border-red-300 text-red-600" : ""
                      }`}>
                        {(task as any).difficulty}
                      </Badge>
                    )}

                    {hasSubTasks && (
                      <div className="flex-shrink-0 w-24 flex items-center gap-1">
                        <Progress value={progressPct} className="h-1 flex-1" />
                        <span className="text-[9px] text-gray-500">{counts.completed}/{counts.total}</span>
                      </div>
                    )}
                  </div>

                  {isExpanded && hasSubTasks && (
                    <SubTaskList parentTaskId={task.id} />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SubTaskList({ parentTaskId }: { parentTaskId: string }) {
  const { data: subTasks = [], isLoading } = useQuery<Task[]>({
    queryKey: [`/api/tasks/${parentTaskId}/subtasks`],
  });

  const getStatusDot = (status: string) => {
    const colors: Record<string, string> = {
      wishlist: "bg-purple-400", todo: "bg-slate-400", in_progress: "bg-amber-400",
      review: "bg-cyan-400", done: "bg-emerald-400",
    };
    return colors[status] || "bg-gray-400";
  };

  if (isLoading) return <div className="ml-7 mt-2"><Skeleton className="h-6 w-full" /></div>;

  return (
    <div className="ml-7 mt-2 space-y-1 border-l-2 border-gray-200 pl-3">
      {subTasks.map((st) => (
        <div key={st.id} className="flex items-center gap-2 py-0.5">
          <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getStatusDot(st.status)}`} />
          <span className={`text-xs flex-1 truncate ${st.status === "done" ? "line-through text-gray-400" : "text-gray-600"}`}>
            {st.title}
          </span>
          <span className="text-[9px] text-gray-400 capitalize">{st.status.replace("_", " ")}</span>
        </div>
      ))}
    </div>
  );
}
