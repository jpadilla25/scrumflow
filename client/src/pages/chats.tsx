import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Users, UserCircle, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import ProjectChat from "@/components/chat/project-chat";
import DirectMessagesChat from "@/components/chat/direct-messages-chat";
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

export default function ChatsPage() {
  const [activeChat, setActiveChat] = useState<{ type: "dm" | "project"; id: string } | null>(null);
  const [showUserList, setShowUserList] = useState(false);

  // Get current user
  const { data: session } = useQuery<{ user: { id: string; username: string; email: string; full_name: string; role: string } }>({
    queryKey: ["/api/session"],
  });

  // Fetch user's projects
  const { data: projects = [], isLoading: loadingProjects } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  // Fetch conversations
  const { data: conversations = [], isLoading: loadingConversations } = useQuery<Conversation[]>({
    queryKey: ["/api/chat/conversations"],
    refetchInterval: 10000,
  });

  // Fetch all users (for starting new conversations)
  const { data: allUsers = [] } = useQuery<User[]>({
    queryKey: ["/api/chat/users"],
  });

  const selectedProject = activeChat?.type === "project" ? projects.find(p => p.id === activeChat.id) : null;
  const selectedUser = activeChat?.type === "dm" ? conversations.find(c => c.userId === activeChat.id) || allUsers.find(u => u.id === activeChat.id) : null;

  return (
    <div className="container mx-auto p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">💬 Chats</h1>
        <p className="text-gray-600">Mensajes directos y chats de proyectos</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sidebar - Project List */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Conversations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {/* New Message Button */}
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={() => setShowUserList(!showUserList)}
            >
              <Plus className="h-4 w-4 mr-2" />
              {showUserList ? "Ver Conversaciones" : "Nuevo Mensaje"}
            </Button>

            {showUserList ? (
              /* User List for New Conversations */
              <div className="space-y-1 max-h-96 overflow-y-auto">
                <p className="text-xs text-gray-500 mb-2 px-2">SELECCIONA UN USUARIO</p>
                {allUsers.map((user) => (
                  <Button
                    key={user.id}
                    variant="ghost"
                    className="w-full justify-start mb-1"
                    onClick={() => {
                      setActiveChat({ type: "dm", id: user.id });
                      setShowUserList(false);
                    }}
                  >
                    <UserCircle className="h-4 w-4 mr-2" />
                    <span className="truncate">{user.full_name || user.username}</span>
                  </Button>
                ))}
              </div>
            ) : (
              /* Conversations & Projects */
              <>
                {/* Direct Messages */}
                <div className="border-t pt-2 mt-2">
                  <p className="text-xs text-gray-500 mb-2 px-2">MENSAJES DIRECTOS</p>
                  {loadingConversations ? (
                    <div className="text-center py-4 text-gray-500">
                      <div className="animate-pulse">Cargando...</div>
                    </div>
                  ) : conversations.length === 0 ? (
                    <div className="text-center py-4 text-gray-500 text-sm">
                      No hay conversaciones
                    </div>
                  ) : (
                    conversations.map((conv) => (
                      <Button
                        key={conv.userId}
                        variant={activeChat?.type === "dm" && activeChat.id === conv.userId ? "default" : "ghost"}
                        className="w-full justify-start mb-1 h-auto py-2"
                        onClick={() => setActiveChat({ type: "dm", id: conv.userId })}
                      >
                        <UserCircle className="h-4 w-4 mr-2 flex-shrink-0" />
                        <div className="flex-1 text-left overflow-hidden">
                          <div className="font-medium truncate">{conv.full_name || conv.username}</div>
                          <div className="text-xs text-gray-500 truncate">{conv.lastMessage}</div>
                        </div>
                        {conv.unreadCount > 0 && (
                          <span className="ml-2 bg-red-500 text-white text-xs rounded-full px-2 py-0.5 flex-shrink-0">
                            {conv.unreadCount}
                          </span>
                        )}
                      </Button>
                    ))
                  )}
                </div>

                {/* Project Chats */}
                <div className="border-t pt-2 mt-2">
                  <p className="text-xs text-gray-500 mb-2 px-2">CHATS DE PROYECTOS</p>
                  {loadingProjects ? (
                    <div className="text-center py-4 text-gray-500">
                      <div className="animate-pulse">Cargando proyectos...</div>
                    </div>
                  ) : projects.length === 0 ? (
                    <div className="text-center py-4 text-gray-500 text-sm">
                      No hay proyectos
                    </div>
                  ) : (
                    projects.map((project) => (
                      <Button
                        key={project.id}
                        variant={activeChat?.type === "project" && activeChat.id === project.id ? "default" : "ghost"}
                        className="w-full justify-start mb-1"
                        onClick={() => setActiveChat({ type: "project", id: project.id })}
                      >
                        <Users className="h-4 w-4 mr-2" />
                        <span className="truncate">{project.name}</span>
                      </Button>
                    ))
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Chat Area */}
        <div className="lg:col-span-2 h-[calc(100vh-200px)]">
          {!activeChat ? (
            <Card className="h-full flex items-center justify-center">
              <CardContent className="text-center text-gray-500">
                <MessageSquare className="h-16 w-16 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-medium mb-2">Selecciona una conversación</p>
                <p className="text-sm">Elige un chat de proyecto o inicia un mensaje directo</p>
              </CardContent>
            </Card>
          ) : activeChat.type === "dm" ? (
            <Card className="h-full flex flex-col">
              <DirectMessagesChat
                otherUserId={activeChat.id}
                otherUserName={selectedUser?.full_name || selectedUser?.username || "Usuario"}
                currentUserId={session?.user?.id || ""}
              />
            </Card>
          ) : (
            <Card className="h-full flex flex-col">
              <ProjectChat
                projectId={activeChat.id}
                projectName={selectedProject?.name}
                currentUserId={session?.user?.id}
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
