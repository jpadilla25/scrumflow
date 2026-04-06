import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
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
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Flame, Plus, X, ListTree, BookOpen, Bug, Wrench, Zap, ChevronDown, Timer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAdminNotifications } from "@/hooks/use-admin-notifications";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertTaskSchema } from "@shared/schema";
import type { Project } from "@shared/schema";

type UiStatus = "wishlist" | "todo" | "in-process" | "review" | "finished";

const formSchema = z.object({
  title: z.string().min(1, "Title is required").max(25, "Title must be 25 characters or less"),
  description: z.string().min(1, "Description is required").max(500, "Description must be 500 characters or less"),
  projectId: z.string().min(1, "Project is required"),
  status: z.enum(["wishlist", "todo", "in-process", "review", "finished"]),
  type: z.enum(["story", "task", "bug"]).optional(),
  storyPoints: z.number().min(0).max(100).optional(),
  assignedTo: z.string().optional(),
  focusToday: z.boolean().optional(),
  difficulty: z.enum(["easy", "medium", "hard", "expert"]).optional(),
  parentTaskId: z.string().optional(),
});
function uiToDbStatus(s: UiStatus): "wishlist" | "todo" | "in_progress" | "review" | "done" {
  if (s === "wishlist") return "wishlist";
  if (s === "in-process") return "in_progress";
  if (s === "review") return "review";
  if (s === "finished") return "done";
  return "todo";
}

interface CreateTaskModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultProject?: string;
  /** status inicial (UI) a preseleccionar en el modal */
  defaultStatus?: UiStatus;
  /** sprint preseleccionado (si estamos dentro de un sprint) */
  defaultSprintId?: string;
}

export default function CreateTaskModal({
  open,
  onOpenChange,
  defaultProject,
  defaultStatus = "wishlist",
  defaultSprintId,
}: CreateTaskModalProps) {
  const { toast } = useToast();
  const { showAdminCreationNotification } = useAdminNotifications();
  const [subTaskTitles, setSubTaskTitles] = useState<string[]>([]);
  const [newSubTitle, setNewSubTitle] = useState("");
  const [selectedSprintId, setSelectedSprintId] = useState<string>(defaultSprintId || "none");

  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Obtener usuarios para asignación
  const { data: users = [] } = useQuery<Array<{ id: string; username: string; full_name: string }>>({
    queryKey: ["/api/users"],
  });

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      description: "",
      projectId: defaultProject || "",
      status: defaultStatus, // usa el valor recibido
      assignedTo: "",
      focusToday: defaultStatus === "in-process", // Auto-check si es in-process
      type: "task" as const,
      storyPoints: undefined,
      difficulty: "medium" as const,
      parentTaskId: "",
    },
  });

  // Obtener miembros del proyecto seleccionado
  const selectedProjectId = form.watch("projectId");
  const { data: projectMembers = [] } = useQuery<Array<{ userId: string }>>({
    queryKey: [`/api/projects/${selectedProjectId}/members`],
    enabled: !!selectedProjectId,
  });

  // Obtener el proyecto seleccionado para saber si es colaborativo
  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const isCollaborative = projectMembers.length > 0;
  
  // Filtrar usuarios disponibles para asignación
  const availableUsers = isCollaborative 
    ? users.filter(u => u.id === selectedProject?.userId || projectMembers.some(m => m.userId === u.id))
    : users.filter(u => u.id === selectedProject?.userId);

  // Fetch sprints for the selected project
  const { data: projectSprints = [] } = useQuery<Array<{ id: string; name: string; status: string }>>({
    queryKey: [`/api/projects/${selectedProjectId}/sprints`],
    enabled: !!selectedProjectId,
  });
  const activeSprints = projectSprints.filter(s => s.status === "active" || s.status === "planning");

  // Sincroniza status y proyecto cuando cambia la columna o se abre el modal
  useEffect(() => {
    if (open) {
      if (defaultProject) form.setValue("projectId", defaultProject);
      if (defaultStatus) {
        form.setValue("status", defaultStatus);
        form.setValue("focusToday", defaultStatus === "in-process");
      }
      setSelectedSprintId(defaultSprintId || "none");
    }
  }, [open, defaultProject, defaultStatus, defaultSprintId, form]);

  // Auto-marcar focusToday cuando el status cambia a in-process
  const currentStatus = form.watch("status");
  useEffect(() => {
    if (currentStatus === "in-process") {
      form.setValue("focusToday", true);
    }
  }, [currentStatus, form]);

  const createTaskMutation = useMutation({
    mutationFn: async (data: z.infer<typeof formSchema>) => {
      const payload = { 
        ...data, 
        status: uiToDbStatus(data.status as UiStatus),
        focusUserId: data.focusToday ? (data.assignedTo || undefined) : undefined,
        difficulty: data.difficulty || 'medium',
        parentTaskId: data.parentTaskId || undefined,
        type: data.type || 'task',
        storyPoints: data.storyPoints || undefined,
      };
      const response = await apiRequest("POST", "/api/tasks", payload);
      const parentTask = await response.json();

      // Assign to sprint if one is selected
      if (selectedSprintId && selectedSprintId !== "none") {
        try {
          await apiRequest("POST", `/api/sprints/${selectedSprintId}/tasks`, { taskId: parentTask.id });
        } catch { /* ignore if already added */ }
      }

      // Create subtasks if any were defined
      if (subTaskTitles.length > 0) {
        for (const title of subTaskTitles) {
          if (title.trim()) {
            await apiRequest("POST", "/api/tasks", {
              title: title.trim(),
              description: "",
              projectId: data.projectId,
              status: uiToDbStatus(data.status as UiStatus),
              type: "task",
              parentTaskId: parentTask.id,
              difficulty: "medium",
            });
          }
        }
      }

      return parentTask;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      if (selectedSprintId && selectedSprintId !== "none") {
        queryClient.invalidateQueries({ queryKey: [`/api/sprints/${selectedSprintId}/tasks`] });
      }
      
      // Check if it was created by admin and show appropriate notification
      if (data._adminCreated) {
        showAdminCreationNotification(data, "Task");
      } else {
        const subCount = subTaskTitles.filter(t => t.trim()).length;
        toast({ title: "Success", description: `Task created${subCount > 0 ? ` with ${subCount} sub-task${subCount > 1 ? 's' : ''}` : ''}.` });
      }
      form.reset({
        title: "",
        description: "",
        projectId: defaultProject || "",
        status: defaultStatus,
        assignedTo: "",
        focusToday: defaultStatus === "in-process",
        difficulty: "medium",
        parentTaskId: "",
      });
      setSubTaskTitles([]);
      setNewSubTitle("");
      setSelectedSprintId(defaultSprintId || "none");
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create task. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    createTaskMutation.mutate(data);
  };

  const addSubTask = () => {
    if (newSubTitle.trim()) {
      setSubTaskTitles(prev => [...prev, newSubTitle.trim()]);
      setNewSubTitle("");
    }
  };

  const removeSubTask = (index: number) => {
    setSubTaskTitles(prev => prev.filter((_, i) => i !== index));
  };

  const typeValue = form.watch("type") || "task";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-full max-w-lg mx-4 p-0 gap-0 overflow-hidden" data-testid="modal-create-task">
        {/* Header */}
        <div className="px-5 pt-5 pb-3 border-b bg-gradient-to-r from-slate-50 to-white">
          <DialogHeader className="mb-0">
            <DialogTitle className="text-base font-semibold text-gray-800">Create Issue</DialogTitle>
          </DialogHeader>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} data-testid="form-create-task">
            <div className="px-5 py-4 space-y-4 max-h-[70vh] overflow-y-auto">

              {/* Type selector pills */}
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem className="space-y-1.5">
                    <div className="flex gap-2">
                      {([
                        { value: "story", label: "Story", icon: BookOpen, color: "blue" },
                        { value: "task", label: "Task", icon: Wrench, color: "gray" },
                        { value: "bug", label: "Bug", icon: Bug, color: "red" },
                      ] as const).map(({ value, label, icon: Icon, color }) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => field.onChange(value)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                            field.value === value
                              ? color === "blue" ? "bg-blue-50 border-blue-300 text-blue-700 shadow-sm" :
                                color === "red" ? "bg-red-50 border-red-300 text-red-700 shadow-sm" :
                                "bg-gray-100 border-gray-300 text-gray-700 shadow-sm"
                              : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50"
                          }`}
                        >
                          <Icon className="h-3 w-3" />
                          {label}
                        </button>
                      ))}
                    </div>
                  </FormItem>
                )}
              />

              {/* Title - prominent */}
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormControl>
                      <Input
                        placeholder={typeValue === "story" ? "As a user, I want to..." : typeValue === "bug" ? "Bug summary..." : "What needs to be done?"}
                        {...field}
                        maxLength={25}
                        className="border-0 border-b border-gray-200 rounded-none px-0 text-lg font-semibold placeholder:text-gray-300 placeholder:font-normal focus-visible:ring-0 focus-visible:border-blue-400 transition-colors"
                        data-testid="input-task-title"
                      />
                    </FormControl>
                    <div className="flex justify-between">
                      <FormMessage />
                      <span className="text-[10px] text-gray-400 ml-auto">{field.value?.length || 0}/25</span>
                    </div>
                  </FormItem>
                )}
              />

              {/* Description */}
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="space-y-1">
                    <FormControl>
                      <Textarea
                        placeholder="Add a description..."
                        rows={2}
                        {...field}
                        maxLength={500}
                        className="resize-none text-sm border-gray-200 focus-visible:border-blue-400 focus-visible:ring-0 transition-colors"
                        data-testid="textarea-task-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Metadata grid - compact 2-col */}
              <div className="grid grid-cols-2 gap-3">
                {/* Project */}
                <FormField
                  control={form.control}
                  name="projectId"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Project</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-8 text-sm" data-testid="select-task-project">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {projects.map((project) => (
                            <SelectItem key={project.id} value={project.id}>{project.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Status */}
                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-8 text-sm" data-testid="select-task-status">
                            <SelectValue placeholder="Select" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="wishlist">Wishlist</SelectItem>
                          <SelectItem value="todo">To-Do</SelectItem>
                          <SelectItem value="in-process">In Process</SelectItem>
                          <SelectItem value="review">Review</SelectItem>
                          <SelectItem value="finished">Finished</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Difficulty */}
                <FormField
                  control={form.control}
                  name="difficulty"
                  render={({ field }) => (
                    <FormItem className="space-y-1">
                      <FormLabel className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Difficulty</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value || "medium"}>
                        <FormControl>
                          <SelectTrigger className="h-8 text-sm" data-testid="select-task-difficulty">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="easy"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-green-400" />Easy</span></SelectItem>
                          <SelectItem value="medium"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />Medium</span></SelectItem>
                          <SelectItem value="hard"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-500" />Hard</span></SelectItem>
                          <SelectItem value="expert"><span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500" />Expert</span></SelectItem>
                        </SelectContent>
                      </Select>
                    </FormItem>
                  )}
                />

                {/* Assign To - next to difficulty */}
                {isCollaborative && (
                  <FormField
                    control={form.control}
                    name="assignedTo"
                    render={({ field }) => (
                      <FormItem className="space-y-1">
                        <FormLabel className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Assignee</FormLabel>
                        <Select
                          onValueChange={(value) => field.onChange(value === "__owner__" ? "" : value)}
                          value={field.value || "__owner__"}
                        >
                          <FormControl>
                            <SelectTrigger className="h-8 text-sm" data-testid="select-task-assigned">
                              <SelectValue placeholder="Project Owner" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="__owner__">Project Owner (default)</SelectItem>
                            {availableUsers.map((user) => (
                              <SelectItem key={user.id} value={user.id}>
                                {user.full_name} (@{user.username})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                )}
              </div>

              {/* Sprint selector */}
              {activeSprints.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">Sprint</label>
                  <Select value={selectedSprintId} onValueChange={setSelectedSprintId}>
                    <SelectTrigger className="h-8 text-sm">
                      <div className="flex items-center gap-1.5">
                        <Timer className="h-3 w-3 text-green-600" />
                        <SelectValue placeholder="No sprint" />
                      </div>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No sprint</SelectItem>
                      {activeSprints.map(s => (
                        <SelectItem key={s.id} value={s.id}>
                          <span className="flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${s.status === "active" ? "bg-green-500" : "bg-blue-400"}`} />
                            {s.name}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Focus Today - compact inline */}
              <FormField
                control={form.control}
                name="focusToday"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-3 space-y-0 rounded-lg border border-orange-200/60 px-3 py-2.5 bg-gradient-to-r from-orange-50/50 to-amber-50/30">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(checked) => field.onChange(checked)}
                        className="data-[state=checked]:bg-orange-500 data-[state=checked]:border-orange-500"
                      />
                    </FormControl>
                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                      <Flame className="h-3.5 w-3.5 text-orange-500 flex-shrink-0" />
                      <span className="text-xs font-medium text-gray-700">Today's Focus</span>
                    </div>
                  </FormItem>
                )}
              />

              {/* Sub-tasks - compact */}
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5">
                  <ListTree className="h-3.5 w-3.5 text-indigo-500" />
                  <span className="text-xs font-semibold text-gray-700">Sub-tasks</span>
                  {subTaskTitles.length > 0 && (
                    <Badge variant="secondary" className="h-4 px-1.5 text-[10px] bg-indigo-100 text-indigo-600">{subTaskTitles.length}</Badge>
                  )}
                </div>
                {subTaskTitles.map((title, i) => (
                  <div key={i} className="flex items-center gap-2 ml-4 group">
                    <div className="w-1 h-1 rounded-full bg-indigo-400 flex-shrink-0" />
                    <span className="text-xs text-gray-600 flex-1 truncate">{title}</span>
                    <button type="button" onClick={() => removeSubTask(i)} className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                <div className="flex items-center gap-1.5 ml-4">
                  <Input
                    value={newSubTitle}
                    onChange={(e) => setNewSubTitle(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addSubTask(); } }}
                    placeholder="Add sub-task..."
                    className="h-6 text-xs flex-1 border-dashed bg-white/60"
                    maxLength={25}
                  />
                  <Button type="button" size="sm" variant="ghost" className="h-6 w-6 p-0 text-indigo-500 hover:text-indigo-700" onClick={addSubTask} disabled={!newSubTitle.trim()}>
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            </div>

            {/* Footer - sticky */}
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t bg-gray-50/80">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onOpenChange(false)}
                className="text-gray-500"
                data-testid="button-cancel-task"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="bg-blue-600 text-white hover:bg-blue-700 px-5 shadow-sm"
                disabled={createTaskMutation.isPending}
                data-testid="button-create-task"
              >
                {createTaskMutation.isPending ? "Creating..." : "Create"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
