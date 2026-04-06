import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Play, CheckCircle2, XCircle, Calendar, Target, Trash2, ArrowRight, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Project, Task } from "@shared/schema";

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

export default function Sprints() {
  const { toast } = useToast();
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [showCreateSprint, setShowCreateSprint] = useState(false);
  const [showManageTasks, setShowManageTasks] = useState<string | null>(null);

  // Form state
  const [sprintName, setSprintName] = useState("");
  const [sprintGoal, setSprintGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: projects = [], isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const { data: sprints = [], isLoading: sprintsLoading } = useQuery<Sprint[]>({
    queryKey: [`/api/projects/${selectedProject}/sprints`],
    enabled: !!selectedProject,
  });

  const { data: backlogTasks = [] } = useQuery<Task[]>({
    queryKey: [`/api/projects/${selectedProject}/backlog`],
    enabled: !!selectedProject,
  });

  const managedSprintId = showManageTasks;
  const { data: sprintTasks = [] } = useQuery<Task[]>({
    queryKey: [`/api/sprints/${managedSprintId}/tasks`],
    enabled: !!managedSprintId,
  });

  const createSprintMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${selectedProject}/sprints`, {
        name: sprintName,
        goal: sprintGoal || null,
        startDate,
        endDate,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/sprints`] });
      toast({ title: "Sprint created", description: "Sprint created successfully." });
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
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/sprints`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/backlog`] });
      toast({ title: "Sprint updated" });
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
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/sprints`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/backlog`] });
      toast({ title: "Sprint deleted" });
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
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/backlog`] });
      toast({ title: "Task added to sprint" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add task to sprint.", variant: "destructive" });
    },
  });

  const removeTaskFromSprintMutation = useMutation({
    mutationFn: async ({ sprintId, taskId }: { sprintId: string; taskId: string }) => {
      await apiRequest("DELETE", `/api/sprints/${sprintId}/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/sprints/${managedSprintId}/tasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/projects/${selectedProject}/backlog`] });
      toast({ title: "Task removed from sprint" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove task.", variant: "destructive" });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "planning":
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Planning</Badge>;
      case "active":
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>;
      case "completed":
        return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">Completed</Badge>;
      case "cancelled":
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getTaskStatusBadge = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      wishlist: { label: "Wishlist", className: "bg-purple-50 text-purple-700" },
      todo: { label: "To-Do", className: "bg-slate-100 text-slate-700" },
      in_progress: { label: "In Progress", className: "bg-amber-50 text-amber-700" },
      review: { label: "Review", className: "bg-cyan-50 text-cyan-700" },
      done: { label: "Done", className: "bg-emerald-50 text-emerald-700" },
    };
    const info = map[status] || { label: status, className: "bg-gray-100 text-gray-700" };
    return <Badge variant="outline" className={info.className}>{info.label}</Badge>;
  };

  const getDifficultyBadge = (difficulty: string | null | undefined) => {
    if (!difficulty || difficulty === "medium") return null;
    const map: Record<string, string> = {
      easy: "border-green-300 text-green-700 bg-green-50",
      hard: "border-orange-300 text-orange-700 bg-orange-50",
      expert: "border-red-300 text-red-700 bg-red-50",
    };
    return <Badge variant="outline" className={`text-[10px] ${map[difficulty] || ""}`}>{difficulty}</Badge>;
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
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Sprints</h2>
          <p className="text-gray-600">Manage sprints and assign tasks from the backlog</p>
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
          {selectedProject && (
            <Button onClick={() => setShowCreateSprint(true)} className="bg-primary-blue text-white hover:bg-blue-600">
              <Plus className="mr-2 h-4 w-4" />
              New Sprint
            </Button>
          )}
        </div>
      </div>

      {!selectedProject ? (
        <div className="text-center py-16">
          <Target className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Select a project</h3>
          <p className="text-gray-500">Choose a project to view and manage its sprints</p>
        </div>
      ) : sprintsLoading ? (
        <div className="space-y-4">
          {[1, 2].map(i => <Skeleton key={i} className="h-40 rounded-xl" />)}
        </div>
      ) : sprints.length === 0 ? (
        <div className="text-center py-16">
          <Calendar className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No sprints yet</h3>
          <p className="text-gray-500 mb-4">Create your first sprint to start organizing work</p>
          <Button onClick={() => setShowCreateSprint(true)} className="bg-primary-blue text-white hover:bg-blue-600">
            <Plus className="mr-2 h-4 w-4" />
            Create Sprint
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {sprints.map((sprint) => (
            <Card key={sprint.id} className="hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CardTitle className="text-lg">{sprint.name}</CardTitle>
                    {getStatusBadge(sprint.status)}
                  </div>
                  <div className="flex items-center gap-2">
                    {sprint.status === "planning" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-green-700 border-green-300 hover:bg-green-50"
                        onClick={() => updateSprintStatusMutation.mutate({ sprintId: sprint.id, status: "active" })}
                      >
                        <Play className="h-3 w-3 mr-1" /> Start
                      </Button>
                    )}
                    {sprint.status === "active" && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-purple-700 border-purple-300 hover:bg-purple-50"
                        onClick={() => updateSprintStatusMutation.mutate({ sprintId: sprint.id, status: "completed" })}
                      >
                        <CheckCircle2 className="h-3 w-3 mr-1" /> Complete
                      </Button>
                    )}
                    {(sprint.status === "planning" || sprint.status === "active") && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-700 border-red-300 hover:bg-red-50"
                        onClick={() => updateSprintStatusMutation.mutate({ sprintId: sprint.id, status: "cancelled" })}
                      >
                        <XCircle className="h-3 w-3 mr-1" /> Cancel
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowManageTasks(sprint.id)}
                    >
                      Manage Tasks
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-500 hover:text-red-700"
                      onClick={() => deleteSprintMutation.mutate(sprint.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {sprint.goal && <p className="text-sm text-gray-600 mb-3">{sprint.goal}</p>}
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {new Date(sprint.startDate).toLocaleDateString()} - {new Date(sprint.endDate).toLocaleDateString()}
                  </span>
                  {sprint.created_by_full_name && (
                    <span>Created by {sprint.created_by_full_name}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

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
            {/* Backlog */}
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
                          {getTaskStatusBadge(task.status)}
                          {getDifficultyBadge((task as any).difficulty)}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 flex-shrink-0"
                        onClick={() => managedSprintId && addTaskToSprintMutation.mutate({ sprintId: managedSprintId, taskId: task.id })}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Sprint Tasks */}
            <div>
              <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                Sprint Tasks ({sprintTasks.length})
              </h4>
              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {sprintTasks.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-4">No tasks in this sprint</p>
                ) : (
                  sprintTasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-2 rounded-lg border bg-blue-50/50 hover:bg-blue-50 transition-colors">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-gray-500 hover:text-gray-700 hover:bg-gray-100 flex-shrink-0"
                        onClick={() => managedSprintId && removeTaskFromSprintMutation.mutate({ sprintId: managedSprintId, taskId: task.id })}
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </Button>
                      <div className="flex-1 min-w-0 ml-2">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <div className="flex items-center gap-1 mt-1">
                          {getTaskStatusBadge(task.status)}
                          {getDifficultyBadge((task as any).difficulty)}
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
    </div>
  );
}
