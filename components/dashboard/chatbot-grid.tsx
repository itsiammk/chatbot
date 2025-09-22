"use client"

import { useState } from "react"
import { Bot, MoreVertical, Power, Settings, Eye, Copy, ExternalLink } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

interface Chatbot {
  _id: string
  chatbotId: string
  name: string
  description: string
  isActive: boolean
  branding: {
    color: string
    avatarUrl?: string
    botName: string
  }
  stats?: {
    conversations: number
    messages: number
    lastActive: string
  }
}

interface ChatbotGridProps {
  chatbots: Chatbot[]
  onToggleStatus: (chatbotId: string, currentStatus: boolean) => void
  onCreateNew: () => void
}

export function ChatbotGrid({ chatbots, onToggleStatus, onCreateNew }: ChatbotGridProps) {
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({})

  const handleToggleStatus = async (chatbotId: string, currentStatus: boolean) => {
    setLoadingStates(prev => ({ ...prev, [chatbotId]: true }))
    await onToggleStatus(chatbotId, currentStatus)
    setLoadingStates(prev => ({ ...prev, [chatbotId]: false }))
  }

  if (chatbots.length === 0) {
    return (
      <Card className="gradient-card border-border/50 text-center py-12">
        <CardContent className="space-y-4">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <Bot className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-2">
            <CardTitle className="text-xl">No chatbots yet</CardTitle>
            <CardDescription className="max-w-sm mx-auto">
              Get started by creating your first AI-powered chatbot. It only takes a few minutes!
            </CardDescription>
          </div>
          <Button onClick={onCreateNew} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue">
            <Bot className="mr-2 h-4 w-4" />
            Create Your First Chatbot
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold gradient-text">Your Chatbots</h2>
          <p className="text-muted-foreground">Manage and monitor your AI assistants</p>
        </div>
        <Button onClick={onCreateNew} className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg neon-blue">
          <Bot className="mr-2 h-4 w-4" />
          Create New
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {chatbots.map((chatbot) => (
          <Card 
            key={chatbot._id} 
            className="gradient-card border-border/50 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 group relative overflow-hidden"
          >
            {/* Status indicator */}
            <div className={`absolute top-0 left-0 w-full h-1 ${
              chatbot.isActive ? 'bg-gradient-to-r from-green-500 to-emerald-500' : 'bg-gray-300 dark:bg-gray-600'
            }`} />
            
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={chatbot.branding.avatarUrl} />
                    <AvatarFallback 
                      className="text-white font-semibold"
                      style={{ backgroundColor: chatbot.branding.color }}
                    >
                      {chatbot.branding.botName?.[0] || chatbot.name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-lg font-semibold truncate">
                      {chatbot.name}
                    </CardTitle>
                    <CardDescription className="text-xs text-muted-foreground">
                      ID: {chatbot.chatbotId}
                    </CardDescription>
                  </div>
                </div>
                
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="glass border-white/20 backdrop-blur-xl">
                    <DropdownMenuItem>
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Settings className="mr-2 h-4 w-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <Copy className="mr-2 h-4 w-4" />
                      Copy Embed Code
                    </DropdownMenuItem>
                    <DropdownMenuItem>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Test Widget
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-red-600">
                      <Power className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground line-clamp-2">
                {chatbot.description}
              </p>

              {/* Stats */}
              {chatbot.stats && (
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div className="space-y-1">
                    <div className="text-lg font-semibold">{chatbot.stats.conversations}</div>
                    <div className="text-xs text-muted-foreground">Conversations</div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-lg font-semibold">{chatbot.stats.messages}</div>
                    <div className="text-xs text-muted-foreground">Messages</div>
                  </div>
                </div>
              )}

              {/* Status and Toggle */}
              <div className="flex items-center justify-between pt-2 border-t border-border/50">
                <div className="flex items-center space-x-2">
                  <Badge 
                    variant={chatbot.isActive ? "default" : "secondary"}
                    className={chatbot.isActive 
                      ? "bg-green-500/10 text-green-600 border-green-500/20" 
                      : "bg-gray-500/10 text-gray-600 border-gray-500/20"
                    }
                  >
                    {chatbot.isActive ? 'Live' : 'Offline'}
                  </Badge>
                  {chatbot.stats?.lastActive && (
                    <span className="text-xs text-muted-foreground">
                      {chatbot.stats.lastActive}
                    </span>
                  )}
                </div>
                
                <div className="flex items-center space-x-2">
                  <Switch
                    checked={chatbot.isActive}
                    onCheckedChange={() => handleToggleStatus(chatbot.chatbotId, chatbot.isActive)}
                    disabled={loadingStates[chatbot.chatbotId]}
                    className="data-[state=checked]:bg-green-500"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}