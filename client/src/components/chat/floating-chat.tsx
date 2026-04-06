import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, X, Minimize2, Users, UserCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import DirectMessagesChat from "./direct-messages-chat";
import ProjectChat from "./project-chat";
import type { Project } from "@shared/schema";

interface User {
  id: string;
  username: string;
  full_name: string;
}

interface Conversation {
  userId: string;
  username: string;
  full_name: string;
  lastMessage: string;
  lastMessageAt: Date;
  unreadCount: number;
}

export default function FloatingChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeChat, setActiveChat] = useState<{ type: "dm" | "project"; id: string } | null>(null);
  const [showUserList, setShowUserList] = useState(false);

  // Get current user
  const { data: session } = useQuery<{ user: { id: string; username: string; email: string; full_name: string; role: string } }>({
    queryKey: ["/api/session"],
  });

  // Fetch user's projects
  const { data: projects = [] } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Fetch conversations
  const { data: conversations = [] } = useQuery<Conversation[]>({
    queryKey: ["/api/chat/conversations"],
    refetchInterval: 10000, // Poll every 10 seconds
  });

  // Fetch all users (for starting new conversations)
  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/chat/users"],
    enabled: showUserList,
  });

  const selectedProject = activeChat?.type === "project" ? projects.find(p => p.id === activeChat.id) : null;
  const selectedUser = activeChat?.type === "dm" ? conversations.find(c => c.userId === activeChat.id) || allUsers.find(u => u.id === activeChat.id) : null;

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(true)}
          size="lg"
          className="rounded-full h-14 w-14 shadow-2xl bg-blue-600 hover:bg-blue-700 transition-all duration-300 hover:scale-110"
        >
          <MessageSquare className="h-6 w-6" />
        </Button>
      </div>
    );
  }

  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <Card className="w-80 shadow-2xl">
          <div className="flex items-center justify-between p-3 bg-blue-600 text-white rounded-t-lg cursor-pointer" onClick={() => setIsMinimized(false)}>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              <span className="font-medium text-sm">
                {activeChat?.type === "dm" ? selectedUser?.full_name || selectedUser?.username || "Chat" : selectedProject?.name || "Chats"}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-white hover:bg-blue-700"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
                setIsMinimized(false);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 w-96 h-[600px] shadow-2xl rounded-lg overflow-hidden animate-fade-in-up">
      <Card className="h-full flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-3 bg-blue-600 text-white border-b">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            <span className="font-medium text-sm">Chats</span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-white hover:bg-blue-700"
              onClick={() => setIsMinimized(true)}
            >
              <Minimize2 className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-white hover:bg-blue-700"
              onClick={() => setIsOpen(false)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Chat Selector */}
        <div className="border-b bg-gray-50 p-2 space-y-1 max-h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-300">
          {/* New Message Button */}
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start text-xs mb-2"
            onClick={() => setShowUserList(!showUserList)}
          >
            <MessageSquare className="h-3 w-3 mr-2" />
            {showUserList ? "Ver Conversaciones" : "Nuevo Mensaje"}
          </Button>

          {showUserList ? (
            /* User List */
            <div className="space-y-1">
              <p className="text-xs text-gray-500 px-2 py-1">Selecciona un usuario:</p>
              {allUsers.map((user) => (
                <Button
                  key={user.id}
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-xs"
                  onClick={() => {
                    setActiveChat({ type: "dm", id: user.id });
                    setShowUserList(false);
                  }}
                >
                  <UserCircle className="h-3 w-3 mr-2" />
                  <span className="truncate">{user.full_name || user.username}</span>
                </Button>
              ))}
            </div>
          ) : (
            /* Conversations & Projects */
            <>
              {conversations.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-gray-500 px-2 py-1">Mensajes Directos:</p>
                  {conversations.map((conv) => (
                    <Button
                      key={conv.userId}
                      variant={activeChat?.type === "dm" && activeChat.id === conv.userId ? "default" : "ghost"}
                      size="sm"
                      className="w-full justify-start text-xs relative"
                      onClick={() => setActiveChat({ type: "dm", id: conv.userId })}
                    >
                      <UserCircle className="h-3 w-3 mr-2" />
                      <div className="flex-1 truncate text-left">
                        <div className="font-medium">{conv.full_name || conv.username}</div>
                        <div className="text-[10px] text-gray-500 truncate">{conv.lastMessage}</div>
                      </div>
                      {conv.unreadCount > 0 && (
                        <span className="ml-2 bg-red-500 text-white text-[10px] rounded-full px-1.5 py-0.5">
                          {conv.unreadCount}
                        </span>
                      )}
                    </Button>
                  ))}
                </div>
              )}
              {projects.length > 0 && (
                <div className="space-y-1 mt-2">
                  <p className="text-xs text-gray-500 px-2 py-1">Proyectos:</p>
                  {projects.slice(0, 5).map((project) => (
                    <Button
                      key={project.id}
                      variant={activeChat?.type === "project" && activeChat.id === project.id ? "default" : "ghost"}
                      size="sm"
                      className="w-full justify-start text-xs"
                      onClick={() => setActiveChat({ type: "project", id: project.id })}
                    >
                      <Users className="h-3 w-3 mr-2" />
                      <span className="truncate">{project.name}</span>
                    </Button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Chat Content */}
        <div className="flex-1 overflow-hidden">
          {!activeChat ? (
            <div className="flex items-center justify-center h-full text-gray-500 text-sm">
              <div className="text-center">
                <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>Selecciona una conversación</p>
                <p className="text-xs">o inicia un nuevo mensaje</p>
              </div>
            </div>
          ) : activeChat.type === "dm" ? (
            <DirectMessagesChat
              otherUserId={activeChat.id}
              otherUserName={selectedUser?.full_name || selectedUser?.username || "Usuario"}
              currentUserId={session?.user?.id || ""}
            />
          ) : (
            <ProjectChat
              projectId={activeChat.id}
              projectName={selectedProject?.name}
              currentUserId={session?.user?.id}
            />
          )}
        </div>
      </Card>
    </div>
  );
}
