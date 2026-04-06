import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus, Play, CheckCircle2, XCircle, Calendar, Trash2, ArrowRight, ArrowLeft,
  Timer, Target, ListChecks, AlertTriangle, Clock, BarChart3,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Task } from "@shared/schema";

interface Sprint {
  id: string;
  projectId: string;
  name: string;
  goal: string | null;
  status: string;
  startDate: string;
  endDate: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  created_by_username?: string;
  created_by_full_name?: string;
}

interface ProjectSprintsProps {
  projectId: string;
}

function SprintCard({
  sprint,
  projectId,
  onManageTasks,
}: {
  sprint: Sprint;
  projectId: string;
  onManageTasks: (id: string) => void;
}) {
  const { toast } = useToast();
  const [confirmAction, setConfirmAction] = useState<"complete" | "cancel" | "delete" | null>(null);

  const { data: tasks = [] } = useQuery<Task[]>({
    queryKey: [`/api/sprints/${sprint.id}/tasks`],
  });

  const total = tasks.length;
  const done = tasks.filter(t => t.status === "done" || t.status === "review").length;
  const inProgress = tasks.filter(t => t.status === "in_progress").length;
  const todo = tasks.filter(t => t.status === "todo" || t.status === "wishlist").length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  const now = new Date();
  const start = new Date(sprint.startDate);
  const end = new Date(sprint.endDate);
  const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const elapsed = Math.max(0, Math.ceil((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)));
  const daysLeft = Math.max(0, Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  const timeProgress = Math.min(100, Math.round((elapsed / totalDays) * 100));

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
    queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/backlog`] });
    queryClient.invalidateQueries({ queryKey: [`/api/sprints/${sprint.id}/tasks`] });
    queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
  };

  const updateStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      await apiRequest("PUT", `/api/sprints/${sprint.id}`, { status });
    },
    onSuccess: () => {
      invalidateAll();
      setConfirmAction(null);
      toast({ title: "Sprint updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update sprint.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/sprints/${sprint.id}`);
    },
    onSuccess: () => {
      invalidateAll();
      setConfirmAction(null);
      toast({ title: "Sprint deleted", description: "Tasks have been moved back to the backlog." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete sprint.", variant: "destructive" });
    },
  });

  const isActive = sprint.status === "active";
  const isPlanning = sprint.status === "planning";
  const isEnded = sprint.status === "completed" || sprint.status === "cancelled";

  const borderColor = isActive ? "border-green-200 bg-gradient-to-br from-green-50/50 to-white" :
    isPlanning ? "border-blue-200 bg-gradient-to-br from-blue-50/30 to-white" :
    sprint.status === "completed" ? "border-purple-200 bg-gradient-to-br from-purple-50/30 to-white" :
    "border-red-200 bg-gradient-to-br from-red-50/20 to-white";

  const statusBadge = isActive
    ? <Badge className="bg-green-100 text-green-700 border-green-300 text-[10px] font-semibold">Active</Badge>
    : isPlanning
    ? <Badge className="bg-blue-100 text-blue-700 border-blue-300 text-[10px] font-semibold">Planning</Badge>
    : sprint.status === "completed"
    ? <Badge className="bg-purple-100 text-purple-700 border-purple-300 text-[10px] font-semibold">Completed</Badge>
    : <Badge className="bg-red-100 text-red-700 border-red-300 text-[10px] font-semibold">Cancelled</Badge>;

  return (
    <>
      <div className={`border rounded-xl p-4 transition-all hover:shadow-md ${borderColor}`}>
        {/* Header */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-base font-bold text-gray-900 truncate">{sprint.name}</h3>
              {statusBadge}
            </div>
            {sprint.goal && (
              <div className="flex items-start gap-1.5 mb-2">
                <Target className="h-3 w-3 text-gray-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-gray-500 leading-relaxed">{sprint.goal}</p>
              </div>
            )}
            <div className="flex items-center gap-3 text-[11px] text-gray-400">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {start.toLocaleDateString()} - {end.toLocaleDateString()}
              </span>
              {(isActive || isPlanning) && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {daysLeft} days left
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Task Stats */}
        <div className="grid grid-cols-4 gap-2 mb-3">
          <div className="bg-white rounded-lg border p-2 text-center">
            <p className="text-lg font-bold text-gray-900">{total}</p>
            <p className="text-[9px] text-gray-500 uppercase tracking-wide font-medium">Total</p>
          </div>
          <div className="bg-white rounded-lg border p-2 text-center">
            <p className="text-lg font-bold text-amber-600">{inProgress}</p>
            <p className="text-[9px] text-gray-500 uppercase tracking-wide font-medium">In Progress</p>
          </div>
          <div className="bg-white rounded-lg border p-2 text-center">
            <p className="text-lg font-bold text-slate-500">{todo}</p>
            <p className="text-[9px] text-gray-500 uppercase tracking-wide font-medium">To Do</p>
          </div>
          <div className="bg-white rounded-lg border p-2 text-center">
            <p className="text-lg font-bold text-emerald-600">{done}</p>
            <p className="text-[9px] text-gray-500 uppercase tracking-wide font-medium">Done</p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-medium text-gray-500">Task Progress</span>
            <span className="text-[10px] font-bold text-gray-700">{progress}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          {isActive && (
            <>
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-[10px] font-medium text-gray-500">Time Elapsed</span>
                <span className="text-[10px] font-bold text-gray-700">{timeProgress}%</span>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${timeProgress > progress + 20 ? "bg-gradient-to-r from-red-400 to-red-500" : "bg-gradient-to-r from-blue-400 to-blue-500"}`}
                  style={{ width: `${timeProgress}%` }}
                />
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
          {isPlanning && (
            <Button size="sm" className="h-7 text-xs bg-green-600 hover:bg-green-700 text-white gap-1"
              onClick={() => updateStatusMutation.mutate("active")}>
              <Play className="h-3 w-3" /> Start Sprint
            </Button>
          )}
          {isActive && (
            <Button size="sm" className="h-7 text-xs bg-purple-600 hover:bg-purple-700 text-white gap-1"
              onClick={() => setConfirmAction("complete")}>
              <CheckCircle2 className="h-3 w-3" /> Complete
            </Button>
          )}
          {(isPlanning || isActive) && (
            <Button size="sm" variant="outline" className="h-7 text-xs text-red-600 border-red-200 hover:bg-red-50 gap-1"
              onClick={() => setConfirmAction("cancel")}>
              <XCircle className="h-3 w-3" /> Cancel
            </Button>
          )}
          <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
            onClick={() => onManageTasks(sprint.id)}>
            <ListChecks className="h-3 w-3" /> Tasks
          </Button>
          <div className="flex-1" />
          <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
            onClick={() => setConfirmAction("delete")}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <Dialog open={!!confirmAction} onOpenChange={(open) => { if (!open) setConfirmAction(null); }}>
        <DialogContent className="w-full max-w-sm mx-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className={`h-5 w-5 ${confirmAction === "delete" ? "text-red-500" : confirmAction === "cancel" ? "text-amber-500" : "text-purple-500"}`} />
              {confirmAction === "complete" && "Complete Sprint?"}
              {confirmAction === "cancel" && "Cancel Sprint?"}
              {confirmAction === "delete" && "Delete Sprint?"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {confirmAction === "complete" && (
              <div className="text-sm text-gray-600 space-y-2">
                <p>This will mark <strong>{sprint.name}</strong> as completed.</p>
                {todo + inProgress > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs">
                    <p className="font-medium text-amber-800 mb-1">Incomplete tasks:</p>
                    <p className="text-amber-700">{todo + inProgress} task(s) are not yet done. They will remain in their current status.</p>
                  </div>
                )}
                <p className="text-xs text-gray-500">Completed: {done}/{total} tasks ({progress}%)</p>
              </div>
            )}
            {confirmAction === "cancel" && (
              <div className="text-sm text-gray-600 space-y-2">
                <p>This will cancel <strong>{sprint.name}</strong>.</p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs">
                  <p className="text-blue-700">All {total} task(s) will remain in their current status and can be assigned to a new sprint.</p>
                </div>
              </div>
            )}
            {confirmAction === "delete" && (
              <div className="text-sm text-gray-600 space-y-2">
                <p>This will permanently delete <strong>{sprint.name}</strong>.</p>
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs">
                  <p className="text-blue-700">All {total} task(s) will be unlinked from this sprint and returned to the backlog. No tasks will be deleted.</p>
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setConfirmAction(null)}>
                Go Back
              </Button>
              {confirmAction === "complete" && (
                <Button size="sm" className="bg-purple-600 hover:bg-purple-700 text-white"
                  disabled={updateStatusMutation.isPending}
                  onClick={() => updateStatusMutation.mutate("completed")}>
                  {updateStatusMutation.isPending ? "..." : "Complete Sprint"}
                </Button>
              )}
              {confirmAction === "cancel" && (
                <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white"
                  disabled={updateStatusMutation.isPending}
                  onClick={() => updateStatusMutation.mutate("cancelled")}>
                  {updateStatusMutation.isPending ? "..." : "Cancel Sprint"}
                </Button>
              )}
              {confirmAction === "delete" && (
                <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}>
                  {deleteMutation.isPending ? "..." : "Delete Sprint"}
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function ProjectSprints({ projectId }: ProjectSprintsProps) {
  const { toast } = useToast();
  const [showCreateSprint, setShowCreateSprint] = useState(false);
  const [showManageTasks, setShowManageTasks] = useState<string | null>(null);

  const [sprintName, setSprintName] = useState("");
  const [sprintGoal, setSprintGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: sprints = [] } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${projectId}/sprints`],
    enabled: !!projectId,
  });

  const { data: backlogTasks = [] } = useQuery<Task[]>({
    queryKey: [`/api/projects/${projectId}/backlog`, { excludeSprints: true }],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/projects/${projectId}/backlog?excludeSprints=true`);
      return res.json();
    },
    enabled: !!projectId,
  });

  const managedSprintId = showManageTasks;
  const { data: sprintTasks = [] } = useQuery<Task[]>({
    queryKey: [`/api/sprints/${managedSprintId}/tasks`],
    enabled: !!managedSprintId,
  });

  const createSprintMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${projectId}/sprints`, {
        name: sprintName,
        goal: sprintGoal || null,
        startDate,
        endDate,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
      toast({ title: "Sprint created" });
      setShowCreateSprint(false);
      setSprintName("");
      setSprintGoal("");
      setStartDate("");
      setEndDate("");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create sprint.", variant: "destructive" });
    },
  });

  const addTaskToSprintMutation = useMutation({
    mutationFn: async ({ sprintId, taskId }: { sprintId: string; taskId: string }) => {
      const res = await apiRequest("POST", `/api/sprints/${sprintId}/tasks`, { taskId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sprints/${managedSprintId}/tasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/backlog`] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add task.", variant: "destructive" });
    },
  });

  const removeTaskFromSprintMutation = useMutation({
    mutationFn: async ({ sprintId, taskId }: { sprintId: string; taskId: string }) => {
      await apiRequest("DELETE", `/api/sprints/${sprintId}/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sprints/${managedSprintId}/tasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/backlog`] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove task.", variant: "destructive" });
    },
  });

  const getTaskStatusDot = (status: string) => {
    const colors: Record<string, string> = {
      wishlist: "bg-purple-400", todo: "bg-slate-400", in_progress: "bg-amber-400",
      review: "bg-cyan-400", done: "bg-emerald-400",
    };
    return colors[status] || "bg-gray-400";
  };

  // Sort: active first, then planning, then completed, then cancelled
  const sortedSprints = [...sprints].sort((a, b) => {
    const order: Record<string, number> = { active: 0, planning: 1, completed: 2, cancelled: 3 };
    return (order[a.status] ?? 9) - (order[b.status] ?? 9);
  });

  const managedSprint = sprints.find(s => s.id === managedSprintId);

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Timer className="h-5 w-5 text-purple-600" />
          <h2 className="text-lg font-bold text-gray-900">Sprints</h2>
          <Badge variant="outline" className="text-[10px]">{sprints.length}</Badge>
        </div>
        <Button
          size="sm"
          onClick={() => setShowCreateSprint(true)}
          className="bg-primary-blue text-white hover:bg-blue-600 h-8 text-xs px-3 gap-1"
        >
          <Plus className="h-3.5 w-3.5" /> New Sprint
        </Button>
      </div>

      {/* Sprint Cards */}
      {sortedSprints.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <Timer className="h-10 w-10 text-gray-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-gray-500 mb-1">No sprints yet</p>
            <p className="text-xs text-gray-400 mb-4">Create your first sprint to start organizing tasks</p>
            <Button size="sm" variant="outline" onClick={() => setShowCreateSprint(true)} className="gap-1">
              <Plus className="h-3.5 w-3.5" /> Create Sprint
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {sortedSprints.map((sprint) => (
            <SprintCard
              key={sprint.id}
              sprint={sprint}
              projectId={projectId}
              onManageTasks={setShowManageTasks}
            />
          ))}
        </div>
      )}

      {/* Create Sprint Dialog */}
      <Dialog open={showCreateSprint} onOpenChange={setShowCreateSprint}>
        <DialogContent className="w-full max-w-md mx-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-blue-600" /> Create New Sprint
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Sprint Name</label>
              <Input value={sprintName} onChange={(e) => setSprintName(e.target.value)} placeholder="e.g. Sprint 1" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Goal (optional)</label>
              <Textarea value={sprintGoal} onChange={(e) => setSprintGoal(e.target.value)} placeholder="What should be accomplished?" rows={2} className="resize-none" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setShowCreateSprint(false)}>Cancel</Button>
              <Button
                className="bg-primary-blue text-white hover:bg-blue-600"
                onClick={() => createSprintMutation.mutate()}
                disabled={!sprintName || !startDate || !endDate || createSprintMutation.isPending}
              >
                {createSprintMutation.isPending ? "Creating..." : "Create Sprint"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manage Sprint Tasks Dialog */}
      <Dialog open={!!showManageTasks} onOpenChange={(open) => { if (!open) setShowManageTasks(null); }}>
        <DialogContent className="w-full max-w-3xl mx-4 max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ListChecks className="h-5 w-5 text-blue-600" />
              {managedSprint ? `${managedSprint.name} — Tasks` : "Manage Tasks"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-gray-400"></span>
                Backlog ({backlogTasks.length})
              </h4>
              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {backlogTasks.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">No tasks in backlog</p>
                ) : (
                  backlogTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-2 rounded-lg border bg-white hover:bg-gray-50 transition-colors">
                      <div className="flex-1 min-w-0 mr-2">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <div className="flex items-center gap-1 mt-1">
                          <div className={`w-2 h-2 rounded-full ${getTaskStatusDot(task.status)}`} />
                          <span className="text-[10px] text-gray-500 capitalize">{task.status.replace("_", " ")}</span>
                        </div>
                      </div>
                      <Button size="sm" variant="ghost" className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 flex-shrink-0"
                        onClick={() => managedSprintId && addTaskToSprintMutation.mutate({ sprintId: managedSprintId, taskId: task.id })}>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                Sprint Tasks ({sprintTasks.length})
              </h4>
              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {sprintTasks.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">No tasks assigned</p>
                ) : (
                  sprintTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-2 rounded-lg border bg-blue-50/50 hover:bg-blue-50 transition-colors">
                      <Button size="sm" variant="ghost" className="text-gray-500 hover:text-gray-700 flex-shrink-0"
                        onClick={() => managedSprintId && removeTaskFromSprintMutation.mutate({ sprintId: managedSprintId, taskId: task.id })}>
                        <ArrowLeft className="h-4 w-4" />
                      </Button>
                      <div className="flex-1 min-w-0 ml-2">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <div className="flex items-center gap-1 mt-1">
                          <div className={`w-2 h-2 rounded-full ${getTaskStatusDot(task.status)}`} />
                          <span className="text-[10px] text-gray-500 capitalize">{task.status.replace("_", " ")}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
