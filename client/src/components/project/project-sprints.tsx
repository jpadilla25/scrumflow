import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Play, CheckCircle2, XCircle, Calendar, Trash2, ArrowRight, ArrowLeft, Timer } from "lucide-react";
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
    queryKey: [`/api/projects/${projectId}/backlog`],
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

  const updateSprintStatusMutation = useMutation({
    mutationFn: async ({ sprintId, status }: { sprintId: string; status: string }) => {
      const res = await apiRequest("PUT", `/api/sprints/${sprintId}`, { status });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/backlog`] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update sprint.", variant: "destructive" });
    },
  });

  const deleteSprintMutation = useMutation({
    mutationFn: async (sprintId: string) => {
      await apiRequest("DELETE", `/api/sprints/${sprintId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/sprints`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${projectId}/backlog`] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete sprint.", variant: "destructive" });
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
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove task.", variant: "destructive" });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "planning":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px]">Planning</Badge>;
      case "active":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-[10px]">Active</Badge>;
      case "completed":
        return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-[10px]">Completed</Badge>;
      case "cancelled":
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[10px]">Cancelled</Badge>;
      default:
        return <Badge variant="outline" className="text-[10px]">{status}</Badge>;
    }
  };

  const getTaskStatusDot = (status: string) => {
    const colors: Record<string, string> = {
      wishlist: "bg-purple-400", todo: "bg-slate-400", in_progress: "bg-amber-400",
      review: "bg-cyan-400", done: "bg-emerald-400",
    };
    return colors[status] || "bg-gray-400";
  };

  return (
    <>
      <Card className="group transition-all duration-300 hover:shadow-2xl hover:shadow-blue-500/10 hover:-translate-y-1 animate-fade-in-up">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold flex items-center gap-2">
              <Timer className="h-5 w-5 text-blue-600" />
              Sprints
            </CardTitle>
            <Button
              size="sm"
              onClick={() => setShowCreateSprint(true)}
              className="bg-primary-blue text-white hover:bg-blue-600 h-7 text-xs px-2"
            >
              <Plus className="h-3 w-3 mr-1" /> New Sprint
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {sprints.length === 0 ? (
            <p className="text-xs text-gray-400 text-center py-4">No sprints yet</p>
          ) : (
            <div className="space-y-3">
              {sprints.map((sprint) => (
                <div key={sprint.id} className="border rounded-lg p-3 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{sprint.name}</span>
                      {getStatusBadge(sprint.status)}
                    </div>
                    <div className="flex items-center gap-1">
                      {sprint.status === "planning" && (
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-green-600 hover:text-green-700"
                          onClick={() => updateSprintStatusMutation.mutate({ sprintId: sprint.id, status: "active" })}>
                          <Play className="h-3 w-3" />
                        </Button>
                      )}
                      {sprint.status === "active" && (
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-purple-600 hover:text-purple-700"
                          onClick={() => updateSprintStatusMutation.mutate({ sprintId: sprint.id, status: "completed" })}>
                          <CheckCircle2 className="h-3 w-3" />
                        </Button>
                      )}
                      {(sprint.status === "planning" || sprint.status === "active") && (
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-red-500 hover:text-red-600"
                          onClick={() => updateSprintStatusMutation.mutate({ sprintId: sprint.id, status: "cancelled" })}>
                          <XCircle className="h-3 w-3" />
                        </Button>
                      )}
                      <Button size="sm" variant="outline" className="h-6 text-[10px] px-2"
                        onClick={() => setShowManageTasks(sprint.id)}>
                        Tasks
                      </Button>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 text-red-400 hover:text-red-600"
                        onClick={() => deleteSprintMutation.mutate(sprint.id)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                  {sprint.goal && <p className="text-xs text-gray-500 mb-1">{sprint.goal}</p>}
                  <div className="flex items-center gap-2 text-[10px] text-gray-400">
                    <Calendar className="h-3 w-3" />
                    {new Date(sprint.startDate).toLocaleDateString()} - {new Date(sprint.endDate).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Sprint Dialog */}
      <Dialog open={showCreateSprint} onOpenChange={setShowCreateSprint}>
        <DialogContent className="w-full max-w-md mx-4">
          <DialogHeader>
            <DialogTitle>Create New Sprint</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Sprint Name</label>
              <Input value={sprintName} onChange={(e) => setSprintName(e.target.value)} placeholder="e.g. Sprint 1" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Goal (optional)</label>
              <Textarea value={sprintGoal} onChange={(e) => setSprintGoal(e.target.value)} placeholder="What should be accomplished?" rows={2} className="resize-none" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Start Date</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">End Date</label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>
            </div>
            <div className="flex justify-end gap-3">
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
            <DialogTitle>Manage Sprint Tasks</DialogTitle>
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
