import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  ChevronDown, ChevronRight, ClipboardList, Timer, Layers,
  AlertTriangle, ArrowUpRight, Minus, ArrowDownRight,
  Search, User,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/queryClient";
import type { Task } from "@shared/schema";

interface BacklogTask extends Task {
  sprintName?: string | null;
  sprintId?: string | null;
  assigned_to_username?: string | null;
  assigned_to_full_name?: string | null;
}

interface ProjectBacklogProps {
  projectId: string;
}

const statusConfig: Record<string, { label: string; dot: string; bg: string }> = {
  wishlist: { label: "Wishlist", dot: "bg-purple-400", bg: "bg-purple-50 text-purple-700 border-purple-200" },
  todo: { label: "To Do", dot: "bg-slate-400", bg: "bg-slate-50 text-slate-700 border-slate-200" },
  in_progress: { label: "In Progress", dot: "bg-amber-400", bg: "bg-amber-50 text-amber-700 border-amber-200" },
  review: { label: "Review", dot: "bg-cyan-400", bg: "bg-cyan-50 text-cyan-700 border-cyan-200" },
  done: { label: "Done", dot: "bg-emerald-400", bg: "bg-emerald-50 text-emerald-700 border-emerald-200" },
};

const importanceConfig: Record<string, { icon: typeof AlertTriangle; color: string; label: string }> = {
  urgent: { icon: AlertTriangle, color: "text-red-500", label: "Urgent" },
  high: { icon: ArrowUpRight, color: "text-orange-500", label: "High" },
  medium: { icon: Minus, color: "text-gray-400", label: "Medium" },
  low: { icon: ArrowDownRight, color: "text-blue-400", label: "Low" },
};

const difficultyConfig: Record<string, { color: string; bg: string }> = {
  easy: { color: "text-green-600", bg: "bg-green-50 border-green-200" },
  medium: { color: "text-yellow-600", bg: "bg-yellow-50 border-yellow-200" },
  hard: { color: "text-orange-600", bg: "bg-orange-50 border-orange-200" },
  expert: { color: "text-red-600", bg: "bg-red-50 border-red-200" },
};

export default function ProjectBacklog({ projectId }: ProjectBacklogProps) {
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<"all" | "sprint" | "unassigned">("all");
  const [search, setSearch] = useState("");

  const { data: backlogTasks = [], isLoading } = useQuery<BacklogTask[]>({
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

  const inSprintCount = backlogTasks.filter(t => !!t.sprintName).length;
  const unassignedCount = backlogTasks.filter(t => !t.sprintName).length;

  const filteredTasks = useMemo(() => {
    let tasks = backlogTasks;
    if (filter === "sprint") tasks = tasks.filter(t => !!t.sprintName);
    if (filter === "unassigned") tasks = tasks.filter(t => !t.sprintName);
    if (search.trim()) {
      const q = search.toLowerCase();
      tasks = tasks.filter(t => t.title.toLowerCase().includes(q) || t.description?.toLowerCase().includes(q));
    }
    return tasks;
  }, [backlogTasks, filter, search]);

  const toggleExpand = (taskId: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  // Summary stats
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    backlogTasks.forEach(t => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return counts;
  }, [backlogTasks]);

  return (
    <div className="space-y-5">
      {/* ── Summary cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryCard label="Total" value={backlogTasks.length} icon={<ClipboardList className="h-4 w-4" />} color="bg-gray-100 text-gray-700" />
        <SummaryCard label="In Sprint" value={inSprintCount} icon={<Timer className="h-4 w-4" />} color="bg-green-100 text-green-700" />
        <SummaryCard label="Unassigned" value={unassignedCount} icon={<Layers className="h-4 w-4" />} color="bg-orange-100 text-orange-700" />
        <SummaryCard label="In Progress" value={statusCounts["in_progress"] || 0} icon={<ArrowUpRight className="h-4 w-4" />} color="bg-amber-100 text-amber-700" />
      </div>

      {/* ── Toolbar: search + filters ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-400" />
          <Input
            placeholder="Search tasks..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {([
            { key: "all" as const, label: "All", count: backlogTasks.length, activeClass: "bg-gray-900 text-white hover:bg-gray-800" },
            { key: "sprint" as const, label: "In Sprint", count: inSprintCount, activeClass: "bg-green-600 text-white hover:bg-green-700" },
            { key: "unassigned" as const, label: "Unassigned", count: unassignedCount, activeClass: "bg-orange-600 text-white hover:bg-orange-700" },
          ]).map(f => (
            <Button key={f.key} size="sm"
              variant={filter === f.key ? "default" : "outline"}
              className={`h-7 text-[11px] px-2.5 rounded-full ${filter === f.key ? f.activeClass : "text-gray-600"}`}
              onClick={() => setFilter(f.key)}>
              {f.label}
              <span className={`ml-1 text-[10px] ${filter === f.key ? "opacity-80" : "text-gray-400"}`}>{f.count}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* ── Table header ── */}
      <div className="hidden sm:grid grid-cols-[1fr_120px_100px_100px_110px] gap-2 px-4 py-2 text-[10px] font-semibold text-gray-400 uppercase tracking-wider border-b">
        <span>Task</span>
        <span>Status</span>
        <span>Priority</span>
        <span>Difficulty</span>
        <span>Sprint</span>
      </div>

      {/* ── Task list ── */}
      {isLoading ? (
        <div className="space-y-2 px-1">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}
        </div>
      ) : filteredTasks.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center">
            <ClipboardList className="h-10 w-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-400">
              {search ? "No tasks match your search" :
               filter === "unassigned" ? "All tasks are assigned to sprints" :
               filter === "sprint" ? "No tasks in active sprints" :
               "No pending tasks"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-1">
          {filteredTasks.map((task) => {
            const counts = subTaskCounts[task.id];
            const hasSubTasks = counts && counts.total > 0;
            const isExpanded = expandedTasks.has(task.id);
            const progressPct = hasSubTasks ? Math.round((counts.completed / counts.total) * 100) : 0;
            const imp = importanceConfig[(task as any).importance] || importanceConfig.medium;
            const ImpIcon = imp.icon;
            const diff = (task as any).difficulty || "medium";
            const diffStyle = difficultyConfig[diff] || difficultyConfig.medium;
            const sc = statusConfig[task.status] || statusConfig.todo;

            return (
              <div key={task.id} className="group">
                {/* ── Row ── */}
                <div
                  className={`grid grid-cols-1 sm:grid-cols-[1fr_120px_100px_100px_110px] gap-2 items-center px-4 py-2.5 rounded-lg border transition-all cursor-pointer
                    ${task.sprintName
                      ? "bg-white hover:bg-gray-50/80 border-gray-100"
                      : "bg-orange-50/40 hover:bg-orange-50/70 border-orange-100/60"
                    }
                    ${isExpanded ? "rounded-b-none border-b-transparent" : ""}
                  `}
                  onClick={() => hasSubTasks && toggleExpand(task.id)}
                >
                  {/* Col 1: Title + subtask info */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    {hasSubTasks ? (
                      <button className="flex-shrink-0 p-0.5 rounded hover:bg-gray-200/60 text-gray-400 hover:text-gray-600 transition-colors">
                        {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                      </button>
                    ) : (
                      <span className="w-[18px] flex-shrink-0" />
                    )}
                    <ImpIcon className={`h-3.5 w-3.5 flex-shrink-0 ${imp.color}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-gray-900 truncate leading-tight">{task.title}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        {task.assigned_to_username && (
                          <span className="flex items-center gap-1 text-[10px] text-gray-400">
                            <User className="h-2.5 w-2.5" />{task.assigned_to_full_name || task.assigned_to_username}
                          </span>
                        )}
                        {hasSubTasks && (
                          <span className="flex items-center gap-1 text-[10px] text-gray-400">
                            <Layers className="h-2.5 w-2.5" />{counts.completed}/{counts.total}
                            <Progress value={progressPct} className="h-1 w-12" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Col 2: Status */}
                  <div>
                    <Badge variant="outline" className={`text-[10px] px-2 py-0.5 font-medium border ${sc.bg}`}>
                      <span className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${sc.dot}`} />
                      {sc.label}
                    </Badge>
                  </div>

                  {/* Col 3: Priority */}
                  <div className="flex items-center gap-1">
                    <ImpIcon className={`h-3 w-3 ${imp.color}`} />
                    <span className={`text-[11px] font-medium ${imp.color}`}>{imp.label}</span>
                  </div>

                  {/* Col 4: Difficulty */}
                  <div>
                    <Badge variant="outline" className={`text-[10px] px-2 py-0.5 font-medium capitalize border ${diffStyle.bg} ${diffStyle.color}`}>
                      {diff}
                    </Badge>
                  </div>

                  {/* Col 5: Sprint */}
                  <div>
                    {task.sprintName ? (
                      <Badge className="bg-green-100 text-green-700 border border-green-200 text-[10px] font-medium gap-1 px-2 py-0.5">
                        <Timer className="h-2.5 w-2.5" />
                        {task.sprintName}
                      </Badge>
                    ) : (
                      <span className="text-[11px] text-orange-400 font-medium italic">No sprint</span>
                    )}
                  </div>
                </div>

                {/* ── Subtask expansion ── */}
                {isExpanded && hasSubTasks && (
                  <div className="border border-t-0 border-gray-100 rounded-b-lg bg-gray-50/50 px-4 py-2">
                    <SubTaskList parentTaskId={task.id} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl px-4 py-3 ${color}`}>
      <div className="opacity-70">{icon}</div>
      <div>
        <p className="text-lg font-bold leading-none">{value}</p>
        <p className="text-[10px] opacity-70 mt-0.5">{label}</p>
      </div>
    </div>
  );
}

function SubTaskList({ parentTaskId }: { parentTaskId: string }) {
  const { data: subTasks = [], isLoading } = useQuery<Task[]>({
    queryKey: [`/api/tasks/${parentTaskId}/subtasks`],
  });

  if (isLoading) return <div className="py-2"><Skeleton className="h-5 w-full" /></div>;

  return (
    <div className="space-y-1">
      {subTasks.map((st) => {
        const sc = statusConfig[st.status] || statusConfig.todo;
        return (
          <div key={st.id} className="flex items-center gap-2.5 py-1 px-1 rounded hover:bg-white/60 transition-colors">
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${sc.dot}`} />
            <span className={`text-xs flex-1 truncate ${st.status === "done" ? "line-through text-gray-400" : "text-gray-600"}`}>
              {st.title}
            </span>
            <Badge variant="outline" className={`text-[9px] px-1.5 py-0 h-4 border ${sc.bg}`}>
              {sc.label}
            </Badge>
          </div>
        );
      })}
    </div>
  );
}
