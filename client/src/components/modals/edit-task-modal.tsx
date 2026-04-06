import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, Bug, Wrench, ListTree, Plus, X, Save, Trash2, Link2, Paperclip, Timer,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Task, Project } from "@shared/schema";

type UiStatus = "wishlist" | "todo" | "in-process" | "review" | "finished";

function toUiStatus(s: string | undefined | null): UiStatus {
  if (!s) return "todo";
  const v = String(s).toLowerCase();
  if (v === "in_progress" || v === "in-progress" || v === "in process") return "in-process";
  if (v === "review") return "review";
  if (v === "done" || v === "finished" || v === "complete" || v === "completed") return "finished";
  if (v === "wishlist") return "wishlist";
  return "todo";
}

function uiToDbStatus(s: string): "wishlist" | "todo" | "in_progress" | "review" | "done" {
  const v = String(s).toLowerCase();
  if (v === "in-process" || v === "in_progress") return "in_progress";
  if (v === "review") return "review";
  if (v === "finished" || v === "done") return "done";
  if (v === "wishlist") return "wishlist";
  return "todo";
}

const statusOptions: { value: UiStatus; label: string; dot: string }[] = [
  { value: "wishlist", label: "Wishlist", dot: "bg-purple-500" },
  { value: "todo", label: "To-Do", dot: "bg-slate-500" },
  { value: "in-process", label: "In Process", dot: "bg-amber-500" },
  { value: "review", label: "Review", dot: "bg-cyan-500" },
  { value: "finished", label: "Finished", dot: "bg-emerald-500" },
];

const difficultyOptions: { value: string; label: string; dot: string }[] = [
  { value: "easy", label: "Easy", dot: "bg-green-400" },
  { value: "medium", label: "Medium", dot: "bg-amber-400" },
  { value: "hard", label: "Hard", dot: "bg-orange-500" },
  { value: "expert", label: "Expert", dot: "bg-red-500" },
];

interface EditTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task;
  project?: Project;
}

export default function EditTaskModal({ open, onOpenChange, task, project }: EditTaskModalProps) {
  const { toast } = useToast();

  // Form state
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [status, setStatus] = useState<UiStatus>(toUiStatus(task.status));
  const [difficulty, setDifficulty] = useState<string>((task as any).difficulty || "medium");
  const [assignedTo, setAssignedTo] = useState<string>(task.assignedTo ?? "");
  const [newSubTaskTitle, setNewSubTaskTitle] = useState("");
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [selectedSprintId, setSelectedSprintId] = useState<string>("none");

  // Sync when task changes
  useEffect(() => {
    if (open) {
      setTitle(task.title);
      setDescription(task.description ?? "");
      setStatus(toUiStatus(task.status));
      setDifficulty((task as any).difficulty || "medium");
      setAssignedTo(task.assignedTo ?? "");
      setIsConfirmingDelete(false);
    }
  }, [open, task.id]);

  // Queries
  const { data: users = [] } = useQuery<Array<{ id: string; username: string; full_name: string }>>({
    queryKey: ["/api/users"],
  });

  const { data: projectMembers = [] } = useQuery<Array<{ userId: string }>>({
    queryKey: [`/api/projects/${project?.id}/members`],
    enabled: !!project?.id,
  });

  const isCollaborative = (projectMembers?.length ?? 0) > 0;
  const availableUsers = isCollaborative
    ? users.filter(u => u.id !== project?.userId && projectMembers.some(m => m.userId === u.id))
    : [];

  // Sprint queries
  const { data: taskSprintData } = useQuery<{ sprintId: string | null }>({
    queryKey: [`/api/tasks/${task.id}/sprint`],
    enabled: open,
  });

  const { data: projectSprints = [] } = useQuery<Array<{ id: string; name: string; status: string }>>({
    queryKey: [`/api/projects/${project?.id}/sprints`],
    enabled: open && !!project?.id,
  });

  const activeSprints = projectSprints.filter(s => s.status === "active" || s.status === "planning");

  // Sync sprint state when data loads
  useEffect(() => {
    if (taskSprintData) {
      setSelectedSprintId(taskSprintData.sprintId || "none");
    }
  }, [taskSprintData]);

  const { data: subTasks = [] } = useQuery<any[]>({
    queryKey: [`/api/tasks/${task.id}/subtasks`],
    enabled: open,
  });

  const { data: subTaskCount } = useQuery<{ total: number; completed: number }>({
    queryKey: [`/api/tasks/${task.id}/subtask-count`],
    enabled: open,
  });

  // Parent task
  const parentTaskId = (task as any).parentTaskId;
  const parentTask = parentTaskId
    ? (queryClient.getQueryData<any[]>(["/api/tasks"]) || []).find((t: any) => t.id === parentTaskId)
    : null;

  // Mutations
  const updateTaskMutation = useMutation({
    mutationFn: async () => {
      const body: any = {
        title,
        description,
        status: uiToDbStatus(status),
        difficulty,
      };
      body.assignedTo = assignedTo || null;
      const res = await apiRequest("PUT", `/api/tasks/${task.id}`, body);

      // Handle sprint change
      const currentSprintId = taskSprintData?.sprintId || null;
      const newSprintId = selectedSprintId === "none" ? null : selectedSprintId;

      if (currentSprintId !== newSprintId) {
        // Remove from current sprint
        if (currentSprintId) {
          try {
            await apiRequest("DELETE", `/api/sprints/${currentSprintId}/tasks/${task.id}`);
          } catch { /* ignore if already removed */ }
        }
        // Add to new sprint
        if (newSprintId) {
          try {
            await apiRequest("POST", `/api/sprints/${newSprintId}/tasks`, { taskId: task.id });
          } catch { /* ignore duplicates */ }
        }
      }

      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}/sprint`] });
      // Invalidate sprint task lists
      if (taskSprintData?.sprintId) {
        queryClient.invalidateQueries({ queryKey: [`/api/sprints/${taskSprintData.sprintId}/tasks`] });
      }
      if (selectedSprintId !== "none") {
        queryClient.invalidateQueries({ queryKey: [`/api/sprints/${selectedSprintId}/tasks`] });
      }
      toast({ title: "Saved", description: "Task updated successfully." });
      onOpenChange(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update task.", variant: "destructive" });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/tasks/${task.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Deleted", description: "Task deleted." });
      onOpenChange(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete task.", variant: "destructive" });
    },
  });

  const createSubTaskMutation = useMutation({
    mutationFn: async (subTitle: string) => {
      const res = await apiRequest("POST", "/api/tasks", {
        title: subTitle,
        description: "",
        projectId: task.projectId,
        status: "todo",
        type: "task",
        parentTaskId: task.id,
        difficulty: "medium",
      });
      return res.json();
    },
    onSuccess: () => {
      setNewSubTaskTitle("");
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}/subtasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}/subtask-count`] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create sub-task.", variant: "destructive" });
    },
  });

  const deleteSubTaskMutation = useMutation({
    mutationFn: async (subTaskId: string) => {
      await apiRequest("DELETE", `/api/tasks/${subTaskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}/subtasks`] });
      queryClient.invalidateQueries({ queryKey: [`/api/tasks/${task.id}/subtask-count`] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete sub-task.", variant: "destructive" });
    },
  });

  const hasSubTasks = subTaskCount && subTaskCount.total > 0;
  const typeValue = (task as any).type || "task";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-lg mx-4 p-0 gap-0 overflow-hidden" data-testid="modal-edit-task">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b bg-gradient-to-r from-slate-50 to-white">
          <DialogHeader className="mb-0">
            <div className="flex items-center gap-2">
              <DialogTitle className="text-base font-semibold text-gray-800">Edit Task</DialogTitle>
              {/* Type badge */}
              <Badge variant="outline" className={`text-[10px] px-2 py-0 h-5 font-medium ${
                typeValue === "story" ? "border-blue-300 text-blue-700 bg-blue-50" :
                typeValue === "bug" ? "border-red-300 text-red-700 bg-red-50" :
                "border-gray-200 text-gray-600 bg-gray-50"
              }`}>
                {typeValue === "story" ? <><BookOpen className="h-3 w-3 mr-1" />Story</> :
                 typeValue === "bug" ? <><Bug className="h-3 w-3 mr-1" />Bug</> :
                 <><Wrench className="h-3 w-3 mr-1" />Task</>}
              </Badge>
            </div>
            {/* Parent link */}
            {parentTask && (
              <div className="flex items-center gap-1 mt-1">
                <Link2 className="h-3 w-3 text-indigo-400" />
                <span className="text-xs text-indigo-500 font-medium">{parentTask.title}</span>
              </div>
            )}
          </DialogHeader>
        </div>

        <div className="px-5 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Title */}
          <div className="space-y-1">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 25))}
              maxLength={25}
              placeholder="Task title..."
              className="border-0 border-b border-gray-200 rounded-none px-0 text-lg font-semibold placeholder:text-gray-300 placeholder:font-normal focus-visible:ring-0 focus-visible:border-blue-400 transition-colors"
            />
            <div className="flex justify-end">
              <span className="text-[10px] text-gray-400">{title.length}/25</span>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1">
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 500))}
              rows={3}
              maxLength={500}
              placeholder="Add a description..."
              className="resize-none text-sm border-gray-200 focus-visible:border-blue-400 focus-visible:ring-0 transition-colors"
            />
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-2 gap-3">
            {/* Status */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Status</label>
              <Select value={status} onValueChange={(v) => setStatus(v as UiStatus)}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map(o => (
                    <SelectItem key={o.value} value={o.value}>
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${o.dot}`} />
                        {o.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Difficulty */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Difficulty</label>
              <Select value={difficulty} onValueChange={setDifficulty}>
                <SelectTrigger className="h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {difficultyOptions.map(o => (
                    <SelectItem key={o.value} value={o.value}>
                      <span className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${o.dot}`} />
                        {o.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Sprint */}
            {activeSprints.length > 0 && (
              <div className="space-y-1 col-span-2">
                <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide flex items-center gap-1">
                  <Timer className="h-3 w-3" /> Sprint
                </label>
                <Select value={selectedSprintId} onValueChange={setSelectedSprintId}>
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="No Sprint" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Sprint</SelectItem>
                    {activeSprints.map(s => (
                      <SelectItem key={s.id} value={s.id}>
                        <span className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${s.status === "active" ? "bg-green-500" : "bg-amber-500"}`} />
                          {s.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Assignee */}
            {isCollaborative && availableUsers.length > 0 && (
              <div className="space-y-1 col-span-2">
                <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Assignee</label>
                <Select
                  value={assignedTo || "__owner__"}
                  onValueChange={(v) => setAssignedTo(v === "__owner__" ? "" : v)}
                >
                  <SelectTrigger className="h-8 text-sm">
                    <SelectValue placeholder="Project Owner" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__owner__">Project Owner (default)</SelectItem>
                    {availableUsers.map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.full_name} (@{u.username})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Completion Notes (if finished) */}
          {task.completionNotes && (
            <div className="rounded-lg border border-green-200 bg-green-50/50 p-3">
              <span className="text-[11px] font-semibold text-green-700 uppercase tracking-wide">Solution</span>
              <p className="text-xs text-green-700 mt-1 whitespace-pre-wrap break-words leading-relaxed">
                {task.completionNotes}
              </p>
            </div>
          )}

          {/* Sub-tasks - only for parent tasks */}
          {!parentTaskId && (
          <div className="rounded-lg border border-indigo-100 bg-indigo-50/30 p-3 space-y-2">
            <div className="flex items-center gap-1.5">
              <ListTree className="h-3.5 w-3.5 text-indigo-500" />
              <span className="text-xs font-semibold text-gray-700">Sub-tasks</span>
              {hasSubTasks && (
                <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-indigo-100 text-indigo-600">
                  {subTaskCount!.completed}/{subTaskCount!.total}
                </Badge>
              )}
              {hasSubTasks && (
                <div className="w-16 h-1 bg-gray-200 rounded-full overflow-hidden ml-1">
                  <div
                    className="h-full bg-indigo-500 rounded-full transition-all"
                    style={{ width: `${Math.round((subTaskCount!.completed / subTaskCount!.total) * 100)}%` }}
                  />
                </div>
              )}
            </div>

            {/* Subtask list */}
            {subTasks.map((st: any) => (
              <div key={st.id} className="flex items-center gap-2 ml-4 group">
                <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                  st.status === "done" ? "bg-emerald-400" :
                  st.status === "in_progress" ? "bg-amber-400" :
                  st.status === "review" ? "bg-cyan-400" :
                  st.status === "todo" ? "bg-slate-400" : "bg-gray-300"
                }`} />
                <span className={`text-xs flex-1 truncate ${
                  st.status === "done" ? "line-through text-gray-400" : "text-gray-600"
                }`}>
                  {st.title}
                </span>
                <span className={`text-[9px] px-1.5 rounded-full font-medium ${
                  st.status === "done" ? "bg-emerald-100 text-emerald-700" :
                  st.status === "in_progress" ? "bg-amber-100 text-amber-700" :
                  st.status === "review" ? "bg-cyan-100 text-cyan-700" :
                  "bg-gray-100 text-gray-500"
                }`}>
                  {st.status === "done" ? "Done" : st.status === "in_progress" ? "In Progress" : st.status === "review" ? "Review" : st.status === "todo" ? "To-Do" : "Wishlist"}
                </span>
                <button
                  type="button"
                  onClick={() => deleteSubTaskMutation.mutate(st.id)}
                  disabled={deleteSubTaskMutation.isPending}
                  className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all flex-shrink-0"
                  title="Delete sub-task"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}

            {/* Add subtask */}
            <div className="flex items-center gap-1.5 ml-4">
              <Input
                value={newSubTaskTitle}
                onChange={(e) => setNewSubTaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newSubTaskTitle.trim()) {
                    createSubTaskMutation.mutate(newSubTaskTitle.trim());
                  }
                }}
                placeholder="Add sub-task..."
                className="h-6 text-xs flex-1 border-dashed bg-white/60"
                maxLength={25}
              />
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-6 w-6 p-0 text-indigo-500 hover:text-indigo-700"
                onClick={() => { if (newSubTaskTitle.trim()) createSubTaskMutation.mutate(newSubTaskTitle.trim()); }}
                disabled={!newSubTaskTitle.trim() || createSubTaskMutation.isPending}
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>
          )}

          {/* Delete zone */}
          {!isConfirmingDelete ? (
            <button
              type="button"
              onClick={() => setIsConfirmingDelete(true)}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors"
            >
              <Trash2 className="h-3 w-3" />
              Delete task
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3">
              <span className="text-xs text-red-700">Delete this task? This cannot be undone.</span>
              <div className="flex gap-2">
                <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={() => deleteTaskMutation.mutate()} disabled={deleteTaskMutation.isPending}>
                  Delete
                </Button>
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setIsConfirmingDelete(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3 border-t bg-gray-50/80">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-gray-500"
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className="bg-blue-600 text-white hover:bg-blue-700 px-5 shadow-sm"
            disabled={updateTaskMutation.isPending || !title.trim()}
            onClick={() => updateTaskMutation.mutate()}
          >
            {updateTaskMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
